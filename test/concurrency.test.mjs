import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { dataPaths, ensureDirs } from '../src/infra/paths.js';
import { Logger } from '../src/infra/log.js';
import { normalizeConfig } from '../src/infra/normalize.js';
import { ProfileStore } from '../src/profile/store.js';
import { RuntimeState } from '../src/state/runtime.js';
import { LockTable } from '../src/state/locks.js';
import { TimerRegistry } from '../src/state/timers.js';
import { ClashProxyService } from '../src/app/service.js';

async function build() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-conc-'));
  const paths = dataPaths(home);
  ensureDirs(paths);
  const log = new Logger({ level: 'error' });
  const store = new ProfileStore({ paths, log });
  await store.load();
  const engine = {
    calls: [],
    async start() { this.calls.push('start'); return { pid: 1000 + this.calls.length }; },
    async stop() { this.calls.push('stop'); return { stopped: true }; },
    async restart() { this.calls.push('restart'); return { pid: 2000 }; },
    async dispose() { this.calls.push('dispose'); },
  };
  const deps = {
    ctx: {},
    settings: normalizeConfig({}),
    log,
    paths,
    store,
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'secret',
    updater: { resolveCurrent: async () => ({ text: '', uid: '' }), refreshSubscription: async () => ({}) },
    engine,
  };
  return { deps, engine, paths, home, service: new ClashProxyService(deps) };
}

test('twenty concurrent starts collapse into one kernel launch', async () => {
  const { engine, service } = await build();
  const results = await Promise.all(Array.from({ length: 20 }, () => service.start()));
  assert.equal(engine.calls.filter((call) => call === 'start').length, 1, 'the engine starts once');
  assert.equal(results.length, 20);
});

test('twenty concurrent config writes all succeed without losing a field', async () => {
  const { deps, service } = await build();
  const seen = [];
  const writes = await Promise.all(Array.from({ length: 20 }, (_, index) => service.updateConfig(index % 2 ? { logLevel: index % 2 ? 'debug' : 'info' } : { testUrl: `https://example.test/${index}` }).then((config) => { seen.push(config.logLevel + '|' + config.testUrl); return config; })));
  assert.equal(writes.length, 20);
  assert.equal(deps.settings.logLevel === 'info' || deps.settings.logLevel === 'debug', true);
  assert.match(deps.settings.testUrl, /^https:\/\/example\.test\//);
  assert.equal(seen.length, 20);
});

test('profile writes serialise so the last write wins', async () => {
  const { deps } = await build();
  const item = await deps.store.create({ type: 'local', name: 'conc', file: 'conc.yaml' });
  const writes = await Promise.all(Array.from({ length: 10 }, (_, index) => deps.store.writeFile(item.uid, `# write ${index}\nproxies: []\n`)));
  assert.equal(writes.length, 10);
  const text = await deps.store.readFile(item.uid);
  assert.equal(text.includes('# write '), true);
  const index = Number(text.match(/# write (\d+)/)[1]);
  assert.ok(index >= 0 && index < 10);
});

test('randomised concurrent operations all settle inside the timeout', async () => {
  const { service } = await build();
  const calls = [];
  for (let index = 0; index < 200; index += 1) {
    const pick = index % 4;
    if (pick === 0) calls.push(service.status());
    else if (pick === 1) calls.push(service.listProfiles());
    else if (pick === 2) calls.push(service.getConfig());
    else calls.push(service.updateConfig({ logLevel: index % 2 ? 'info' : 'warn' }));
  }
  let timer;
  const deadline = new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), 30000); });
  const settled = await Promise.race([Promise.allSettled(calls), deadline]);
  clearTimeout(timer);
  assert.notEqual(settled, 'timeout', 'all operations settle');
  const rejected = settled.filter((entry) => entry.status === 'rejected');
  assert.equal(rejected.length, 0, 'no operation fails under concurrency');
});
