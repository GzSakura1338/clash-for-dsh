import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { buildArgs } from '../src/kernel/args.js';
import { Supervisor } from '../src/kernel/supervisor.js';
import { waitReady } from '../src/kernel/readiness.js';
import { HealthMonitor } from '../src/kernel/health.js';
import { resolveBinary, binaryName } from '../src/kernel/binary/resolve.js';
import { binaryRecordSummary, recordedBinary, writeBinaryRecord } from '../src/kernel/binary/record.js';
import { verifyBinary } from '../src/kernel/binary/verify.js';
import { tmpPaths, quietLog } from './helpers.mjs';

function fakeClock() {
  let seq = 0;
  const tasks = new Map();
  const api = {
    now: () => Date.now(),
    setTimeout(fn) {
      seq += 1;
      tasks.set(seq, fn);
      return { id: seq, unref() {} };
    },
    clearTimeout(handle) {
      if (handle && tasks.has(handle.id)) tasks.delete(handle.id);
    },
    async advance(times = 1) {
      for (let step = 0; step < times; step += 1) {
        const pending = [...tasks.values()];
        tasks.clear();
        for (const fn of pending) await fn();
        await new Promise((resolve) => setImmediate(resolve));
      }
      return tasks.size;
    },
    get size() {
      return tasks.size;
    },
  };
  return api;
}

test('buildArgs emits mihomo flags', () => {
  assert.deepEqual(buildArgs({ runtimePath: '/r/config.yaml', dataDir: '/r', controllerPort: 9090, logLevel: 'debug' }), [
    '-f',
    '/r/config.yaml',
    '-d',
    '/r',
    '-ext-ctl',
    '127.0.0.1:9090',
    '-l',
    'debug',
  ]);
  assert.deepEqual(buildArgs({}), []);
  assert.deepEqual(buildArgs({ extra: ['--dns-port', '1053'] }), ['--dns-port', '1053']);
});

test('waitReady polls until the probe succeeds', async () => {
  let attempts = 0;
  const ok = await waitReady({
    probe: async () => {
      attempts += 1;
      return attempts >= 3;
    },
    intervalMs: 1,
    timeoutMs: 2000,
  });
  assert.equal(ok, true);
  assert.equal(attempts, 3);
});

test('waitReady times out with E_KERNEL_TIMEOUT', async () => {
  let clock = 0;
  await assert.rejects(
    waitReady({
      probe: async () => false,
      timeoutMs: 50,
      intervalMs: 10,
      now: () => (clock += 20),
    }),
    (err) => err.code === 'E_KERNEL_TIMEOUT',
  );
});

test('health monitor restarts with backoff and gives up', async () => {
  const clock = fakeClock();
  const events = [];
  const monitor = new HealthMonitor({
    probe: async () => false,
    intervalMs: 10,
    failures: 1,
    restarts: [1, 2],
    onRestart: async () => events.push('restart'),
    onGiveUp: async () => events.push('give-up'),
    clock,
  });
  monitor.start();
  await clock.advance(1);
  assert.deepEqual(events, ['restart']);
  await clock.advance(1);
  assert.deepEqual(events, ['restart', 'restart']);
  await clock.advance(1);
  assert.deepEqual(events, ['restart', 'restart', 'give-up']);
  assert.equal(monitor.stops, true);
  monitor.stop();
});

test('health monitor resets counters after a successful probe', async () => {
  const clock = fakeClock();
  let healthy = false;
  const restarts = [];
  const monitor = new HealthMonitor({
    probe: async () => healthy,
    intervalMs: 10,
    failures: 2,
    restarts: [1],
    onRestart: () => restarts.push('r'),
    clock,
  });
  monitor.start();
  await clock.advance(1);
  healthy = true;
  await clock.advance(1);
  healthy = false;
  await clock.advance(2);
  assert.deepEqual(restarts, ['r']);
  assert.equal(monitor.stops, false);
  monitor.stop();
});

test('supervisor spawns and stops a real child process', async () => {
  const paths = await tmpPaths();
  const log = quietLog();
  const exits = [];
  const supervisor = new Supervisor({
    binaryPath: process.execPath,
    args: ['-e', 'setInterval(() => {}, 1000)'],
    runDir: paths.dataDir,
    log,
    onExit: (event) => exits.push(event),
  });
  const { pid } = supervisor.spawn();
  assert.equal(supervisor.running, true);
  assert.equal(supervisor.pid, pid);
  assert.throws(() => supervisor.spawn(), (err) => err.code === 'E_STATE');
  await supervisor.stop({ graceMs: 500 });
  assert.equal(supervisor.running, false);
  assert.equal(exits.length, 0);
});

test('supervisor rejects a missing binary', async () => {
  const supervisor = new Supervisor({ binaryPath: '/nonexistent/mihomo', args: [], runDir: '/tmp' });
  assert.throws(() => supervisor.spawn(), (err) => err.code === 'E_BINARY_RESOLVE');
});

test('binary resolve and verify honour cache layout, override and sha256', async () => {
  const paths = await tmpPaths();
  assert.equal(binaryName('win32'), 'mihomo.exe');
  await assert.rejects(
    resolveBinary({ version: 'v1.19.34', cacheDir: paths.cacheDir }),
    (err) => err.code === 'E_BINARY_RESOLVE',
  );
  await assert.rejects(resolveBinary({ cacheDir: paths.cacheDir }), (err) => err.code === 'E_BINARY_RESOLVE');

  const binDir = path.join(paths.cacheDir, 'mihomo', 'v1.19.34');
  await fs.mkdir(binDir, { recursive: true });
  const binary = path.join(binDir, binaryName('linux'));
  await fs.writeFile(binary, '#!/bin/sh\nexit 0\n', { mode: 0o700 });
  assert.equal(await resolveBinary({ version: 'v1.19.34', cacheDir: paths.cacheDir }), binary);
  assert.equal(await resolveBinary({ overridePath: binary, cacheDir: paths.cacheDir }), binary);
  await assert.rejects(resolveBinary({ overridePath: '/nope/mihomo', cacheDir: paths.cacheDir }), (err) => err.code === 'E_BINARY_RESOLVE');

  const record = await writeBinaryRecord(paths.dataDir, { version: 'v1.19.34', path: binary, sha256: 'x', executable: true });
  assert.equal(record, true);
  assert.deepEqual((await binaryRecordSummary(paths.dataDir)).versions, ['v1.19.34']);
  assert.equal(await recordedBinary(paths.dataDir, 'v1.19.34'), binary);
  assert.equal(await recordedBinary(paths.dataDir, 'v1.19.35'), undefined);
  const elsewhere = await fs.mkdtemp(path.join(paths.cacheDir, 'else-'));
  assert.equal(await resolveBinary({ version: 'v1.19.34', cacheDir: elsewhere, dataDir: paths.dataDir }), binary);

  // /tmp is mounted noexec in this container, so the X_OK branch is exercised separately below.
  assert.equal(await verifyBinary(binary, { checkExecutable: false }), true);
  await assert.rejects(verifyBinary(binary, { expectedSha256: 'deadbeef' }), (err) => err.code === 'E_BINARY_VERIFY');
  await assert.rejects(verifyBinary('/nope/mihomo'), (err) => err.code === 'E_BINARY_VERIFY');
  const notExecutable = path.join(paths.dataDir, 'plain.txt');
  await fs.writeFile(notExecutable, 'x');
  await assert.rejects(verifyBinary(notExecutable), (err) => err.code === 'E_BINARY_VERIFY');
});

test('a failing restart keeps the monitor probing', async () => {
  const clock = fakeClock();
  let probes = 0;
  const monitor = new HealthMonitor({
    probe: async () => { probes += 1; return false; },
    intervalMs: 10,
    failures: 1,
    restarts: [1, 1, 1, 1],
    onRestart: async () => { throw new Error('restart broke'); },
    clock,
  });
  monitor.start();
  await clock.advance(6);
  assert.equal(probes >= 3, true, `expected the monitor to keep probing, saw ${probes}`);
  monitor.stop();
});

test('a second start does not double the probe cadence', async () => {
  const clock = fakeClock();
  let probes = 0;
  const monitor = new HealthMonitor({ probe: async () => { probes += 1; return true; }, intervalMs: 10, clock });
  monitor.start();
  monitor.start();
  await clock.advance(3);
  assert.equal(probes, 3);
  monitor.stop();
});

test('a give up monitor starts over when started again', async () => {
  const clock = fakeClock();
  let probes = 0;
  const given = [];
  const monitor = new HealthMonitor({
    probe: async () => { probes += 1; return false; },
    intervalMs: 10,
    failures: 1,
    restarts: [1],
    onGiveUp: () => given.push(probes),
    clock,
  });
  monitor.start();
  await clock.advance(3);
  assert.equal(monitor.stops, true);
  assert.equal(given.length, 1);
  const before = probes;
  monitor.start();
  await clock.advance(3);
  assert.equal(monitor.stops, true);
  assert.equal(probes > before, true);
  assert.equal(given.length, 2);
  monitor.stop();
});
