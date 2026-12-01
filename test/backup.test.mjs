import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULTS } from '../src/infra/config.js';
import { exportBundle, restoreBundle } from '../src/app/ops/backup.js';
import { ProfileStore } from '../src/profile/store.js';
import { tmpPaths, quietLog, stubEngine } from './helpers.mjs';

async function withStore(run) {
  const paths = await tmpPaths();
  const log = quietLog();
  const store = new ProfileStore({ paths, log });
  await store.load();
  const settings = { ...DEFAULTS };
  const engine = stubEngine();
  try {
    await run({ paths, store, settings, engine, deps: { store, settings, engine, log, paths } });
  } finally {
    await store.dispose?.();
  }
}

test('export bundle carries settings, items and file bodies', async () => {
  await withStore(async ({ store, settings, engine, deps }) => {
    const local = await store.create({ type: 'local', name: 'local-one' });
    await store.writeFile(local.uid, 'proxies: []\nrules:\n  - MATCH,DIRECT\n');
    settings.clashMode = 'global';
    const bundle = await exportBundle(deps);
    assert.equal(bundle.format, 'dsh-clash-proxy.backup');
    assert.equal(bundle.version, 1);
    assert.equal(bundle.settings.clashMode, 'global');
    assert.equal(bundle.profiles.items.length, 1);
    assert.equal(bundle.profiles.items[0].uid, local.uid);
    assert.match(bundle.profiles.files[local.uid], /MATCH,DIRECT/);
    assert.equal(engine.calls.length, 0);
  });
});

test('restore recreates profiles and restarts the kernel', async () => {
  await withStore(async ({ store, settings, engine, deps }) => {
    const source = await store.create({ type: 'local', name: 'source', file: 'source.yaml' });
    await store.writeFile(source.uid, 'proxies: []\n');
    const bundle = await exportBundle(deps);
    await store.remove(source.uid).catch(() => {});

    const restored = await restoreBundle(deps, bundle);
    assert.equal(restored.restored, 1);
    const snapshot = await store.snapshot();
    assert.equal(snapshot.items.length, 1);
    assert.equal(snapshot.items[0].name, 'source');
    const text = await store.readFile(snapshot.items[0].uid);
    assert.match(text, /proxies: \[\]/);
    assert.deepEqual(engine.calls, ['restart']);
    assert.equal(settings.clashMode, bundle.settings.clashMode);
  });
});

test('restore rejects foreign bundles', async () => {
  await withStore(async ({ deps }) => {
    await assert.rejects(() => restoreBundle(deps, { format: 'other', version: 1 }), (err) => err.code === 'E_BACKUP_FORMAT');
    await assert.rejects(() => restoreBundle(deps, { format: 'dsh-clash-proxy.backup', version: 2 }), (err) => err.code === 'E_BACKUP_VERSION');
    await assert.rejects(() => restoreBundle(deps, { format: 'dsh-clash-proxy.backup', version: 1, profiles: { items: [] } }), (err) => err.code === 'E_BACKUP_EMPTY');
  });
});
