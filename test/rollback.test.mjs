import assert from 'node:assert/strict';
import test from 'node:test';

import { Engine } from '../src/app/startup.js';
import { DEFAULTS } from '../src/infra/config.js';
import { ClashProxyError } from '../src/infra/errors.js';
import { ProfileStore } from '../src/profile/store.js';
import { LockTable } from '../src/state/locks.js';
import { RuntimeState } from '../src/state/runtime.js';
import { TimerRegistry } from '../src/state/timers.js';
import { quietLog, tmpPaths } from './helpers.mjs';

const PROFILE_TEXT = [
  'proxies:',
  '  - name: n',
  '    type: ss',
  '    server: 127.0.0.1',
  '    port: 1080',
  '    cipher: aes-128-gcm',
  '    password: p',
  ''
].join('\n');

async function harness(overrides = {}) {
  const paths = await tmpPaths();
  const log = quietLog();
  const calls = { spawn: 0, stop: 0, install: 0, restore: 0, wait: 0, mode: 0 };
  const deps = {
    ctx: {},
    settings: { ...DEFAULTS, mode: 'mihomo', mixedPort: 0 },
    log,
    paths,
    store: new ProfileStore({ paths, log }),
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'secret',
    updater: {
      async resolveCurrent() {
        return { text: PROFILE_TEXT, name: 'local', uid: 'l0001' };
      },
      async tickAutoUpdate() {}
    },
    startup: {
      resolveBinary: async () => '/bin/true',
      verifyBinary: async () => true,
      waitReady: async () => { calls.wait += 1; return true; },
      installPolicy: async () => { calls.install += 1; return { installed: true }; },
      restorePolicy: async () => { calls.restore += 1; },
      setMode: async () => { calls.mode += 1; },
      supervisorFactory(options) {
        calls.spawn += 1;
        calls.onExit = options?.onExit;
        return {
          pid: 4242,
          child: undefined,
          get running() { return Boolean(this.child); },
          spawn() { this.child = { pid: 4242 }; return { pid: 4242 }; },
          async stop() { calls.stop += 1; this.child = undefined; }
        };
      },
      ...overrides
    }
  };
  await deps.store.load();
  const engine = new Engine(deps);
  await engine.init();
  return { engine, deps, calls };
}

test('the injected seams drive a full start with the kernel marked running', async () => {
  const { engine, deps, calls } = await harness();
  const result = await engine.start();
  assert.equal(result.pid, 4242);
  assert.equal(calls.spawn, 1);
  assert.equal(calls.wait, 1);
  assert.equal(calls.install, 1);
  assert.equal(calls.mode, 1);
  assert.equal(deps.runtime.snapshot().health.kernel, 'running');
  assert.equal(deps.runtime.snapshot().lastError, undefined);
  await engine.stop();
  assert.equal(calls.restore, 1);
  assert.equal(deps.runtime.snapshot().health.kernel, 'stopped');
});

test('a failing spawn rolls back and keeps the specific error code', async () => {
  const { engine, deps, calls } = await harness({
    supervisorFactory() {
      calls.spawn += 1;
      return {
        pid: 0,
        running: false,
        spawn() { throw new ClashProxyError('E_KERNEL_SPAWN', 'boom'); },
        async stop() { calls.stop += 1; }
      };
    }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_KERNEL_SPAWN');
  assert.equal(calls.spawn, 1);
  assert.equal(calls.install, 0, 'no policy is installed before the kernel is ready');
  assert.equal(deps.runtime.snapshot().health.kernel, 'failed');
  assert.equal(deps.runtime.snapshot().health.controller, 'down');
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_KERNEL_SPAWN');
  assert.equal(deps.runtime.snapshot().kernel.pid, undefined);
});

test('a failure after the policy is installed restores it and stops the kernel', async () => {
  const { engine, deps, calls } = await harness({
    setMode: async () => { throw new ClashProxyError('E_CONTROLLER_HTTP', 'mode rejected'); }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_CONTROLLER_HTTP');
  assert.equal(calls.install, 1);
  assert.ok(calls.restore >= 1, 'the installed policy must be restored');
  assert.equal(calls.stop, 1, 'the kernel must be stopped');
  assert.equal(engine.policyHandle, undefined);
  assert.equal(deps.runtime.snapshot().health.kernel, 'failed');
  assert.equal(deps.runtime.snapshot().lastError.message, 'mode rejected');
});

test('a failing policy restore still stops the kernel and is recorded', async () => {
  const { engine, deps } = await harness({
    restorePolicy: async () => { throw new ClashProxyError('E_POLICY_RESTORE', 'restore failed'); }
  });
  await engine.start();
  const result = await engine.stop();
  assert.equal(result.stopped, true);
  assert.equal(deps.runtime.snapshot().health.kernel, 'stopped');
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_POLICY_RESTORE');
});

test('a readiness timeout stops the spawned kernel and keeps E_KERNEL_TIMEOUT', async () => {
  const { engine, deps, calls } = await harness({
    waitReady: async () => { calls.wait += 1; throw new ClashProxyError('E_KERNEL_TIMEOUT', 'probe timed out'); }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_KERNEL_TIMEOUT');
  assert.equal(calls.spawn, 1);
  assert.equal(calls.install, 0);
  assert.equal(calls.stop, 1, 'the half-started kernel must be stopped');
  assert.equal(deps.runtime.snapshot().health.kernel, 'failed');
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_KERNEL_TIMEOUT');
});

test('a missing binary fails before any process is created', async () => {
  const { engine, deps, calls } = await harness({
    resolveBinary: async () => { throw new ClashProxyError('E_BINARY_RESOLVE', 'no binary'); }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_BINARY_RESOLVE');
  assert.equal(calls.spawn, 0, 'nothing to roll back when the binary is missing');
  assert.equal(calls.stop, 0);
  assert.equal(calls.restore, 0, 'nothing was installed, so nothing is restored');
  assert.equal(deps.runtime.snapshot().health.kernel, 'failed');
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_BINARY_RESOLVE');
});

test('a corrupt binary fails verification before spawn', async () => {
  const { engine, deps, calls } = await harness({
    verifyBinary: async () => { throw new ClashProxyError('E_BINARY_VERIFY', 'checksum mismatch'); }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_BINARY_VERIFY');
  assert.equal(calls.spawn, 0);
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_BINARY_VERIFY');
});

test('an engine refuses to start once it has been disposed', async () => {
  const { engine } = await harness();
  await engine.dispose();
  await assert.rejects(async () => engine.start(), (error) => error.code === 'E_DISPOSED');
  await assert.rejects(async () => engine.stop(), (error) => error.code === 'E_DISPOSED');
});

test('a stop leaves the timer registry usable so a restart re-registers its monitors', async () => {
  const { engine, deps } = await harness();
  await engine.start();
  assert.equal(deps.timers.size >= 1, true);
  await engine.stop();
  assert.equal(deps.timers.size, 0);
  await engine.start();
  assert.equal(deps.timers.size >= 1, true);
  await engine.stop();
  await engine.dispose();
});

test('the engine records spawn failures and runtime exits with different codes', async () => {
  const { engine, deps, calls } = await harness();
  await engine.start();
  assert.equal(typeof calls.onExit, 'function');
  calls.onExit({ code: null, signal: null, pid: undefined, error: 'ENOENT' });
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_KERNEL_SPAWN');
  assert.equal(deps.runtime.snapshot().health.kernel, 'failed');
  calls.onExit({ code: 2, signal: null, pid: 4242 });
  assert.equal(deps.runtime.snapshot().lastError.code, 'E_KERNEL_EXITED');
  assert.equal(deps.runtime.snapshot().health.kernel, 'exited');
  await engine.stop();
  await engine.dispose();
});

test('a start after an unexpected exit spawns a fresh kernel', async () => {
  const { engine, deps, calls } = await harness();
  await engine.start();
  assert.equal(calls.spawn, 1);
  deps.runtime.snapshot();
  engine.supervisor.child = undefined;
  calls.onExit({ code: 137, signal: 'SIGKILL', pid: 4242 });
  assert.equal(deps.runtime.snapshot().health.kernel, 'exited');
  await engine.start();
  assert.equal(calls.spawn, 2);
  assert.equal(deps.runtime.snapshot().health.kernel, 'running');
  await engine.stop();
  await engine.dispose();
});

test('an unexpected exit drops the egress policy so nothing points at a dead port', async () => {
  const { engine, deps, calls } = await harness();
  await engine.start();
  assert.equal(calls.install, 1);
  assert.equal(calls.restore, 0);
  engine.supervisor.child = undefined;
  calls.onExit({ code: 1, signal: null, pid: 4242 });
  await Promise.resolve();
  assert.equal(calls.restore, 1);
  assert.equal(engine.policyHandle, undefined);
  await engine.stop();
  assert.equal(calls.restore, 1);
  await engine.dispose();
});

test('a rollback forgets the egress baseline so a later start begins fresh', async () => {
  const { engine, deps, calls } = await harness({
    setMode: async () => { throw new ClashProxyError('E_CONTROLLER_HTTP', 'mode failed'); }
  });
  await assert.rejects(engine.start(), (error) => error.code === 'E_CONTROLLER_HTTP');
  assert.equal(calls.install, 1);
  assert.equal(calls.restore >= 1, true);
  assert.equal(calls.stop, 1);
  assert.equal(engine.policyHandle, undefined);
  assert.equal(engine.egressDrift, false);
  await engine.dispose();
});

test('the external mode never spawns a kernel or starts the health probe', async () => {
  const paths = await tmpPaths();
  const log = quietLog();
  const calls = { spawn: 0, install: 0, wait: 0, mode: 0, probes: 0 };
  const timers = new TimerRegistry();
  const deps = {
    ctx: {},
    settings: { ...DEFAULTS, mode: 'external', externalProxyUrl: 'http://127.0.0.1:7890', startupScript: '' },
    log,
    paths,
    store: new ProfileStore({ paths, log }),
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers,
    controllerSecret: () => 'secret',
    updater: { async resolveCurrent() { return { text: PROFILE_TEXT, name: 'local', uid: 'l0001' }; }, async tickAutoUpdate() {} },
    startup: {
      resolveBinary: async () => '/bin/true',
      verifyBinary: async () => true,
      waitReady: async () => { calls.wait += 1; return true; },
      installPolicy: async () => { calls.install += 1; return {}; },
      restorePolicy: async () => {},
      setMode: async () => { calls.mode += 1; },
      supervisorFactory() { calls.spawn += 1; return { get running() { return false; }, spawn() { return { pid: 1 }; }, async stop() {} }; }
    }
  };
  await deps.store.load();
  const engine = new Engine(deps);
  await engine.init();
  const started = await engine.start();
  assert.equal(started.mode, 'external');
  assert.equal(calls.spawn, 0, 'external mode must not manage a kernel process');
  assert.equal(calls.install, 0, 'external mode has no egress policy to install');
  assert.equal(calls.mode, 0);
  assert.equal(timers.size, 0, 'no health timer without a kernel');
  assert.equal(deps.runtime.snapshot().health.kernel, 'external');
  await engine.stop();
  await engine.dispose();
});
