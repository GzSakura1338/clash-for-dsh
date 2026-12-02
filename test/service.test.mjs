import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { normalizeConfig } from '../src/infra/normalize.js';
import { assertHttpUrl } from '../src/infra/credentials.js';
import { createContext } from '../src/app/context.js';
import { readConfig, writeConfig, setSubscription, refreshSubscription, subscriptionSummary } from '../src/app/ops/config.js';
import { createProfile, listProfiles } from '../src/app/ops/profile.js';
import { selectProfile } from '../src/app/ops/profile-edit.js';
import { statusOf } from '../src/app/ops/control.js';
import { modeOf } from '../src/app/ops/control-write.js';
import { diagnose, logsOf } from '../src/app/ops/diagnose.js';
import { LockTable } from '../src/state/locks.js';
import { ClashProxyService } from '../src/app/service.js';
import { Engine } from '../src/app/startup.js';
import { ClashProxyError } from '../src/infra/errors.js';
import { tmpPaths, quietLog } from './helpers.mjs';

function fakeCtx() {
  const records = new Map();
  const service = {
    readRecord: async (key) => records.get(key),
    modifyRecord: async (key, mutate) => {
      const next = await mutate(records.get(key));
      records.set(key, next);
      return next;
    },
    deleteRecord: async (key) => records.delete(key),
  };
  return {
    records,
    get: (name) => (name === 'credentials' ? service : undefined),
  };
}

async function buildDeps(overrides = {}) {
  const paths = await tmpPaths();
  const ctx = fakeCtx();
  const settings = normalizeConfig({});
  const deps = createContext({ ctx, settings, log: quietLog(), paths });
  return Object.assign(deps, overrides);
}

function recordingEngine() {
  const calls = [];
  return {
    calls,
    client: undefined,
    async restart() {
      calls.push('restart');
    },
  };
}

const YAML = 'proxies:\n  - name: node-a\n    type: ss\n    server: 1.1.1.1\n    port: 8388\n    cipher: aes-128-gcm\n    password: pw\n';

test('readConfig exposes editable fields and paths without secrets', async () => {
  const deps = await buildDeps();
  const config = await readConfig(deps);
  assert.equal(config.editableFields.length, 28);
  assert.ok(config.restartFields.includes('mixedPort'));
  assert.equal(config.dataDir, deps.paths.dataDir);
  assert.equal(config.runtimeConfigPath, deps.paths.runtimePath);
  assert.equal(config.clashMode, 'rule');
  assert.equal(config.subscription.configured, false);
  assert.equal(config.subscription.host, '');
  const text = JSON.stringify(config);
  assert.equal(text.includes('secret'), false);
});

test('writeConfig validates patches and restarts only on restart fields', async () => {
  const deps = await buildDeps();
  const engine = recordingEngine();
  deps.engine = engine;

  const applied = await writeConfig(deps, { logLevel: 'debug', healthIntervalMs: 120000 });
  assert.equal(applied.logLevel, 'debug');
  assert.equal(deps.settings.logLevel, 'debug');
  assert.deepEqual(engine.calls, []);

  await writeConfig(deps, { mixedPort: 7890 });
  assert.deepEqual(engine.calls, ['restart']);
  assert.equal(deps.settings.mixedPort, 7890);

  await assert.rejects(writeConfig(deps, { unknownField: 1 }), (err) => err.code === 'E_CONFIG_FIELD');
  await assert.rejects(writeConfig(deps, { mixedPort: 70000 }), (err) => err.code === 'E_CONFIG_VALUE');
  await assert.rejects(writeConfig(deps, { clashMode: 'sideways' }), (err) => err.code === 'E_CONFIG_VALUE');
});

test('subscription url is stored as a credential and never echoed back', async () => {
  const deps = await buildDeps();
  assert.throws(() => assertHttpUrl('ftp://example.com/sub'), (err) => err.code === 'E_SUBSCRIPTION_URL');
  assert.throws(() => assertHttpUrl('https://user:pw@example.com/sub'), (err) => err.code === 'E_SUBSCRIPTION_URL');

  const summary = await setSubscription(deps, 'https://sub.example.com/link?token=abc');
  assert.equal(summary.configured, true);
  assert.equal(summary.host, 'sub.example.com');
  assert.equal(JSON.stringify(summary).includes('token=abc'), false);
  assert.equal(deps.ctx.records.size, 1);

  const cleared = await setSubscription(deps, '');
  assert.equal(cleared.configured, false);
});

test('refreshSubscription rewrites the current profile and restarts the kernel', async () => {
  const payload = YAML;
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/yaml' });
    response.end(payload);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/sub`;
  try {
    const deps = await buildDeps();
    const engine = recordingEngine();
    deps.engine = engine;
    await deps.store.load();
    const { item } = await createProfile(deps, { type: 'remote', name: 'demo', url: 'https://sub.example.com/x' });
    await deps.store.setCurrent(item.uid);
    await setSubscription(deps, url);

    const result = await refreshSubscription(deps);
    assert.equal(result.text, undefined);
    assert.ok(result.bytes > 0);
    assert.equal(await deps.store.readFile(item.uid), payload);
    assert.deepEqual(engine.calls, ['restart']);
    const meta = JSON.parse(await (await import('node:fs/promises')).readFile(deps.paths.subscriptionMetaPath, 'utf8'));
    assert.equal(typeof meta.fetchTime, 'number');
    assert.equal(JSON.stringify(meta).includes(url), false);
    assert.equal(JSON.stringify(meta).includes('token'), false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('subscription refresh without a url fails with E_SUBSCRIPTION_URL', async () => {
  const deps = await buildDeps();
  deps.engine = recordingEngine();
  await deps.store.load();
  await assert.rejects(refreshSubscription(deps), (err) => err.code === 'E_SUBSCRIPTION_URL');
});

test('profile selection updates the index and restarts once', async () => {
  const deps = await buildDeps();
  const engine = recordingEngine();
  await deps.store.load();
  const first = await createProfile(deps, { type: 'merge', name: 'merge me' });
  const second = await createProfile(deps, { type: 'script', name: 'script me' });

  const listed = listProfiles(deps);
  const uids = listed.items.map((item) => item.uid);
  assert.ok(uids.includes(first.item.uid) && uids.includes(second.item.uid), 'both created profiles are indexed');
  assert.deepEqual(listed.types, ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups']);

  const selected = await selectProfile({ ...deps, engine }, first.item.uid);
  assert.equal(selected.current, first.item.uid);
  assert.deepEqual(engine.calls, ['restart']);

  await assert.rejects(selectProfile({ ...deps, engine }, second.item.uid.slice(0, 3)), (err) => err.code === 'E_PROFILE_UID');
  await assert.rejects(selectProfile({ ...deps, engine }, 'rzzzzzzzz'), (err) => err.code === 'E_PROFILE_NOT_FOUND');
});

test('status merges runtime state with label fields', async () => {
  const deps = await buildDeps();
  deps.labels = { profile: 'demo' };
  const engine = recordingEngine();
  const status = await statusOf(deps, engine);
  assert.equal(status.running, false);
  assert.equal(status.labels.profile, 'demo');
  assert.equal(status.mixedPort, 0);
  assert.equal(status.health.controller, 'unknown');
});

test('control operations require a live controller client', async () => {
  const engine = recordingEngine();
  await assert.rejects(modeOf(engine, 'global'), (err) => err.code === 'E_CONTROLLER_UNREACHABLE' || err instanceof TypeError);
});

test('service facade refuses controller operations before start', async () => {
  const deps = await buildDeps();
  const service = new ClashProxyService(deps);
  const status = await service.status();
  assert.equal(status.running, false);
  await assert.rejects(service.getProxies(), (err) => err.code === 'E_SERVICE_UNAVAILABLE');
  await assert.rejects(service.setMode('global'), (err) => err.code === 'E_SERVICE_UNAVAILABLE');
  const logs = service.getLogs({ limit: 5 });
  assert.equal(Array.isArray(logs.lines), true);
  await service.dispose();
});

test('logsOf keeps the structured scope and filters by level', async () => {
  const deps = await buildDeps();
  deps.log.setLevel('debug');
  deps.log.info('kernel', 'spawned');
  deps.log.warn('egress', 'policy drift');
  const report = logsOf(deps, { limit: 20 });
  const scopes = report.entries.map((entry) => entry.scope);
  assert.equal(scopes.includes('kernel'), true);
  assert.equal(scopes.includes('egress'), true);
  assert.equal(report.scopes.includes('egress'), true);
  const warned = logsOf(deps, { level: 'warn', limit: 20 });
  assert.equal(warned.count >= 1, true);
  assert.equal(warned.entries.every((entry) => entry.level === 'warn'), true);
});

test('diagnose reports every check id', async () => {
  const deps = await buildDeps();
  const engine = recordingEngine();
  const report = await diagnose(deps, engine);
  assert.deepEqual(report.checks.map((check) => check.name), ['binary', 'ports', 'secret', 'profiles', 'controller', 'egress', 'enhance', 'backup']);
  assert.deepEqual(Object.keys(report).sort(), ['backups', 'binaryRecord', 'checks', 'generatedAt', 'lastError', 'logEntries', 'logPath', 'logs', 'mode', 'state'].sort());
  assert.equal(report.backups.writable, true);
  assert.equal(report.backups.count, 0);
  assert.equal(report.checks[0].detail.includes('recorded='), true);
  assert.deepEqual(report.binaryRecord, { versions: [], updatedAt: null });
  assert.equal(report.logPath, deps.paths.logPath);
  assert.equal(report.checks.find((check) => check.name === 'controller').ok, false);
  const egress = report.checks.find((check) => check.name === 'egress');
  assert.equal(egress.ok, true, 'nothing to drift when no policy is installed');
  assert.equal(egress.detail, 'inactive (kernel stopped)');
  const installed = recordingEngine();
  installed.policyHandle = { marker: true };
  const alive = await diagnose(deps, { ...installed, policyHandle: { marker: true } });
  assert.equal(alive.checks.find((check) => check.name === 'egress').detail, 'aligned');
});

test('logsOf filters by level suffix and caps the ring', async () => {
  const deps = await buildDeps();
  deps.log.setLevel('debug');
  deps.log.info('svc', 'a info line');
  deps.log.warn('svc', 'a warn line');
  const all = logsOf(deps, { limit: 10 });
  assert.equal(all.lines.length, 2);
  const warns = logsOf(deps, { level: 'warn', limit: 10 });
  assert.equal(warns.lines.length, 1);
  assert.match(warns.lines[0], /WARN/);
});

test('the engine reinstalls the egress policy when the runtime drifts', async () => {
  const deps = await buildDeps();
  const engine = new Engine(deps);
  deps.runtime.set({ mode: 'external' });
  deps.runtime.setPorts({ mixed: 7890, controller: 7891 });
  assert.equal(await engine.verifyEgress(), true, 'a matching runtime is clean');
  deps.runtime.setPorts({ mixed: 7892, controller: 7891 });
  assert.equal(await engine.verifyEgress(), false, 'drift is reported');
  assert.match(engine.egressDetail, /expected external#0 mixed=7890 ctrl=7891/);
  assert.match(engine.egressDetail, /current external#0 mixed=7892 ctrl=7891/);
  const drifted = await diagnose(deps, engine);
  assert.match(drifted.checks.find((check) => check.name === 'egress').detail, /^drifted: egress expectation drifted/);
  assert.equal(deps.runtime.snapshot().ports.mixed, 7892, 'the drift check keeps the live ports');
  await engine.stop();
  assert.equal(await engine.verifyEgress(), true, 'a stop drops the baseline so the next start can adopt new ports');
  assert.equal(engine.egressDrift, false, 'the drift flag resets with the baseline');
  deps.runtime.setPorts({ mixed: 7893, controller: 7891 });
  assert.equal(await engine.verifyEgress(), false, 'the rebuilt baseline still tracks later drift');
});

test('lock table rejects inverted acquisitions and serialises work', async () => {
  const locks = new LockTable({ log: quietLog() });
  const order = [];
  const outer = locks.run(['profile', 'config'], async () => {
    order.push('outer-start');
    await new Promise((resolve) => setTimeout(resolve, 10));
    order.push('outer-end');
  });
  const inner = locks.run(['config'], () => {
    order.push('inner');
  });
  await Promise.all([outer, inner]);
  assert.deepEqual(order, ['outer-start', 'outer-end', 'inner']);
  assert.equal(locks.busy.length, 0);

  const blocked = locks.run(['config'], () => {}).then(() => 'done');
  await blocked;
  await assert.rejects(locks.run(['config', 'profile'], () => {}), (err) => err.code === 'E_PROFILE_LOCKED');
  await assert.rejects(locks.run(['nope'], () => {}), (err) => err.code === 'E_STATE');

  const serial = [];
  await Promise.all([
    locks.run(['profile'], async () => {
      serial.push('a');
      await new Promise((resolve) => setTimeout(resolve, 5));
    }),
    locks.run(['profile'], async () => {
      serial.push('b');
    }),
  ]);
  assert.deepEqual(serial, ['a', 'b']);
  assert.equal(locks.busy.length, 0);
  assert.ok(locks.stats().grants >= 4);
});

test('unknown service errors stay typed', async () => {
  const err = new ClashProxyError('E_PROFILE_UID', 'bad uid');
  assert.equal(err.code, 'E_PROFILE_UID');
  assert.equal(String(err.message), 'bad uid');
});

test('ipv6 and unified-delay toggle through config and restart', async () => {
  await (async ({ service, engine }) => {
    const before = await service.getConfig();
    assert.equal(before.ipv6, false);
    assert.equal(before.unifiedDelay, false);
    const after = await service.updateConfig({ ipv6: true, unifiedDelay: true });
    assert.equal(after.ipv6 ?? true, true);
    assert.deepEqual(engine.calls, ['restart']);
    await assert.rejects(() => service.updateConfig({ ipv6: 'yes' }), (err) => err.code === 'E_CONFIG_VALUE');
  })(await buildService());
});


async function buildService() {
  const deps = await buildDeps();
  const calls = [];
  const engine = { calls, restart: async () => { calls.push('restart'); }, start: async () => { calls.push('start'); }, stop: async () => { calls.push('stop'); } };
  return { service: new ClashProxyService({ ...deps, engine }), engine };
}

test('scriptTimeoutMs is bounded and survives a roundtrip', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const before = await service.getConfig();
  assert.equal(before.scriptTimeoutMs, 2000);
  const after = await service.updateConfig({ scriptTimeoutMs: 5000 });
  assert.equal(after.scriptTimeoutMs, 5000);
  assert.equal(engine.calls.includes('restart'), false);
  await assert.rejects(() => service.updateConfig({ scriptTimeoutMs: 20000 }), (error) => error.code === 'E_CONFIG_VALUE');
  await assert.rejects(() => service.updateConfig({ scriptTimeoutMs: 'soon' }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('theme and language accept the documented enums only', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const before = await service.getConfig();
  assert.equal(before.theme, 'auto');
  assert.equal(before.language, 'auto');

  const after = await service.updateConfig({ theme: 'dark', language: 'zh' });
  assert.equal(after.theme, 'dark');
  assert.equal(after.language, 'zh');
  assert.deepEqual(engine.calls, [], 'appearance fields do not restart the kernel');

  await assert.rejects(() => service.updateConfig({ theme: 'blue' }), (err) => err.code === 'E_CONFIG_VALUE');
  await assert.rejects(() => service.updateConfig({ connectionsLayout: 'grid' }), (err) => err.code === 'E_CONFIG_VALUE');
  const layout = await service.updateConfig({ connectionsLayout: 'list' });
  assert.equal(layout.connectionsLayout, 'list');
  await assert.rejects(() => service.updateConfig({ language: 'ja' }), (err) => err.code === 'E_CONFIG_VALUE');
});

test('a bare /test probes the current node of the GLOBAL group', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const calls = [];
  engine.client = {
    async get(path) {
      calls.push(path);
      if (path.includes('/delay')) return { delay: 120, meanDelay: 120 };
      if (path.startsWith('/proxies')) {
        return { proxies: { GLOBAL: { type: 'Selector', now: 'HK-01', all: ['HK-01'] } } };
      }
      return { delay: 120, meanDelay: 120 };
    }
  };
  deps.runtime.setHealth({ kernel: 'running', controller: 'ready' });
  const result = await service.testProxy({ url: 'https://www.apple.com' });
  assert.equal(result.name, 'HK-01');
  assert.equal(result.url, 'https://www.apple.com');
  assert.equal(result.delay, 120);
  assert.ok(calls.some((path) => path.includes('/proxies/HK-01/delay')));
  assert.ok(calls.some((path) => path.includes('url=https%3A%2F%2Fwww.apple.com')));
});

test('testSites are editable and validated', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const before = await service.getConfig();
  assert.equal(before.testSites.length, 4);
  assert.deepEqual(before.testSites[0], { name: 'Apple', url: 'https://www.apple.com' });

  const after = await service.updateConfig({ testSites: [{ name: 'Baidu', url: 'https://www.baidu.com' }] });
  assert.deepEqual(after.testSites, [{ name: 'Baidu', url: 'https://www.baidu.com' }]);
  assert.deepEqual(engine.calls, []);

  await assert.rejects(() => service.updateConfig({ testSites: [{ name: 'x', url: 'ftp://x' }] }), (error) => error.code === 'E_CONFIG_VALUE');
  await assert.rejects(() => service.updateConfig({ testSites: [] }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('startPage is a known panel page', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const before = await service.getConfig();
  assert.equal(before.startPage, 'home');
  const after = await service.updateConfig({ startPage: 'proxies' });
  assert.equal(after.startPage, 'proxies');
  await assert.rejects(() => service.updateConfig({ startPage: 'nope' }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('startupScript round-trips and is trimmed', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const after = await service.updateConfig({ startupScript: '  /usr/local/bin/warm.sh  ' });
  assert.equal(after.startupScript, '/usr/local/bin/warm.sh');
  assert.equal(after.startPage, 'home');
});

test('accentColor keeps only hex colours', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const after = await service.updateConfig({ accentColor: ' #FF9500 ' });
  assert.equal(after.accentColor, '#ff9500');
  await assert.rejects(() => service.updateConfig({ accentColor: 'red' }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('railCollapsed is a boolean setting', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const after = await service.updateConfig({ railCollapsed: true });
  assert.equal(after.railCollapsed, true);
  await assert.rejects(() => service.updateConfig({ railCollapsed: 'yes' }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('autoBackupHours is bounded and integer', async () => {
  const engine = recordingEngine();
  const deps = await buildDeps({ engine });
  const service = new ClashProxyService(deps);
  const after = await service.updateConfig({ autoBackupHours: 6 });
  assert.equal(after.autoBackupHours, 6);
  await assert.rejects(() => service.updateConfig({ autoBackupHours: -1 }), (error) => error.code === 'E_CONFIG_VALUE');
});

test('logs reject an out of range line count', async () => {
  const deps = await buildDeps();
  for (const limit of [0, -1, 500, 1.5]) {
    assert.throws(() => logsOf(deps, { limit }), (error) => error.code === 'E_LINES_RANGE');
  }
  assert.ok(Array.isArray(logsOf(deps, { limit: 40 }).lines));
});

test('a disposed service rejects writes before touching the store', async () => {
  const deps = await buildDeps();
  const service = new ClashProxyService(deps);
  await service.init();
  await service.dispose();
  const before = deps.store.snapshot().items.length;
  await assert.rejects(async () => service.createProfile({ type: 'local', name: 'x' }), (error) => error.code === 'E_DISPOSED');
  await assert.rejects(async () => service.start(), (error) => error.code === 'E_DISPOSED');
  assert.equal(deps.store.snapshot().items.length, before);
});

test('status refreshes the egress baseline when the engine is running', async () => {
  const deps = await buildDeps();
  let refreshed = 0;
  const engine = {
    client: undefined,
    running: true,
    policyHandle: { installed: true },
    egressDrift: false,
    get expectation() { return null; },
    async refreshEgress() { refreshed += 1; return true; }
  };
  const status = await statusOf(deps, engine);
  assert.equal(refreshed, 1);
  assert.equal(status.policyInstalled, true);
  const idle = await statusOf(deps, { client: undefined, running: false });
  assert.equal(idle.policyInstalled, false);
});

test('the subscription summary reads the credential record once per window', async () => {
  const deps = await buildDeps();
  let snapshots = 0;
  const originalSnapshot = deps.store.snapshot.bind(deps.store);
  deps.store.snapshot = () => { snapshots += 1; return originalSnapshot(); };
  let reads = 0;
  let record = { kind: 'grant', payload: { type: 'subscription-url', url: 'https://example.test/sub?token=abc' } };
  deps.ctx = { get: (name) => (name === 'credentials' ? {
    readRecord: async () => { reads += 1; return record; },
    modifyRecord: async (key, updater) => { record = await updater(record); return record; }
  } : undefined) };
  const first = await subscriptionSummary(deps);
  const second = await subscriptionSummary(deps);
  assert.equal(reads, 1, 'the second read is served from the memo');
  assert.equal(first.configured, true);
  assert.equal(first.host, 'example.test');
  assert.equal(second.host, first.host);
  assert.equal(snapshots, 2, 'one snapshot per summary, not two');
  await setSubscription(deps, 'https://other.test/x');
  const third = await subscriptionSummary(deps);
  assert.equal(reads, 2, 'a write invalidates the memo, so the next read refetches');
  assert.equal(third.host, 'other.test');
});

test('checkEgress reports the drift detail instead of a bare boolean', async () => {
  const deps = await buildDeps();
  const engine = {
    egressDrift: false,
    egressDetail: '',
    async init() {},
    async start() { return {}; },
    async stop() {},
    async dispose() {},
    async refreshEgress() { return true; }
  };
  const service = new ClashProxyService({ ...deps, engine });
  await service.init();
  const aligned = await service.checkEgress();
  assert.deepEqual(aligned, { aligned: true, drift: false, detail: '', changes: [] });
  engine.egressDetail = 'egress expectation drifted (expected x, current y)';
  engine.egressChanges = [{ field: 'mixed', from: 7890, to: 7892 }];
  engine.refreshEgress = async () => { engine.egressDrift = true; return false; };
  const drifted = await service.checkEgress();
  assert.equal(drifted.aligned, false);
  assert.equal(drifted.drift, true);
  assert.match(drifted.detail, /expected x, current y/);
  assert.deepEqual(drifted.changes, [{ field: 'mixed', from: 7890, to: 7892 }]);
});
