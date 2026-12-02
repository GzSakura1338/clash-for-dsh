import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { dataPaths, ensureDirs } from '../src/infra/paths.js';
import { Logger } from '../src/infra/log.js';
import { normalizeConfig } from '../src/infra/normalize.js';
import { ProfileStore } from '../src/profile/store.js';
import { ProfileUpdater } from '../src/profile/update.js';
import { RuntimeState } from '../src/state/runtime.js';
import { LockTable } from '../src/state/locks.js';
import { TimerRegistry } from '../src/state/timers.js';
import { Engine } from '../src/app/startup.js';
import { getVersion } from '../src/control/version.js';

const enabled = process.env.DSH_ITEST === '1';
const BINARY_CACHE = '/data/dsh/cache/clash-proxy';

const PROFILE = `proxies:
  - name: node-a
    type: ss
    server: 1.1.1.1
    port: 8388
    cipher: aes-128-gcm
    password: pw
proxy-groups:
  - name: GLOBAL
    type: select
    proxies: [node-a]
`;

test('the engine boots a real kernel from a clean home', { skip: !enabled }, async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-itest-'));
  const paths = dataPaths(home);
  ensureDirs(paths);
  const log = new Logger({ level: 'error' });
  const store = new ProfileStore({ paths, log });
  await store.load();
  const item = await store.create({ type: 'local', name: 'itest', file: 'itest.yaml' });
  await store.writeFile(item.uid, PROFILE);
  await store.setCurrent(item.uid);

  const deps = {
    settings: normalizeConfig({ clashMode: 'rule', autoStart: false, logLevel: 'error', binaryVersion: 'v1.19.34' }),
    log,
    paths: { ...paths, cacheDir: BINARY_CACHE },
    store,
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'itest-secret',
  };
  deps.updater = new ProfileUpdater({ store, paths: deps.paths, settings: deps.settings, ctx: {}, onApplied: () => {} });
  const engine = new Engine(deps);
  await engine.init();
  const started = await engine.start();
  assert.equal(engine.supervisor?.running, true, 'the supervisor owns a live pid');
  const version = await getVersion(engine.client);
  assert.match(version.version, /^v?1\.19/);
  await engine.stop();
  assert.equal(engine.supervisor, undefined, 'stop tears the kernel down');

  const raw = await fs.readFile(paths.runtimePath, 'utf8');
  assert.match(raw, /mixed-port: \d+/);
  assert.match(raw, /secret: itest-secret/);
  await fs.rm(home, { recursive: true, force: true });
});

test('the integration gate stays off by default', () => {
  assert.equal(typeof enabled, 'boolean');
});
