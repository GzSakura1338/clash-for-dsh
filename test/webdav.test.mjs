import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeConfig } from '../src/infra/normalize.js';
import { ProfileStore } from '../src/profile/store.js';
import { webdavDownload, webdavUpload } from '../src/app/ops/webdav.js';
import { tmpPaths, quietLog } from './helpers.mjs';

function memoryCredentials() {
  const records = new Map();
  return {
    records,
    async readRecord(key) { return records.get(key); },
    async modifyRecord(key, fn) { const next = await fn(records.get(key)); records.set(key, next); return next; },
    async deleteRecord(key) { records.delete(key); },
  };
}

async function buildDeps(credentials) {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const item = await store.create({ type: 'local', name: 'wd', file: 'wd.yaml' });
  await store.writeFile(item.uid, 'proxies: []\n');
  await store.setCurrent(item.uid);
  return {
    ctx: { get: (name) => (name === 'credentials' ? credentials : undefined) },
    settings: normalizeConfig({ webdavUrl: 'https://dav.example.com/remote.php/dav/files/u', webdavDir: 'clash' }),
    log: quietLog(),
    paths,
    store,
    engine: { calls: [], async restart() { this.calls.push('restart'); } },
  };
}

test('webdav upload puts the bundle with basic auth', async () => {
  const credentials = memoryCredentials();
  credentials.records.set('dsh-clash-proxy/webdav-username', { kind: 'grant', payload: { value: 'u' } });
  credentials.records.set('dsh-clash-proxy/webdav-password', { kind: 'grant', payload: { value: 'p' } });
  const deps = await buildDeps(credentials);
  const seen = [];
  const fetchImpl = async (url, options) => {
    seen.push({ url, method: options.method, headers: options.headers });
    return new Response(null, { status: 201 });
  };
  const result = await webdavUpload(deps, { fetchImpl });
  assert.match(result.name, /^clash-for-dsh-backup-/);
  assert.equal(seen[0].method, 'PUT');
  assert.equal(seen[0].url, 'https://dav.example.com/remote.php/dav/files/u/clash/' + encodeURIComponent(result.name));
  assert.match(seen[0].headers.authorization, /^Basic /);
});

test('webdav upload needs a server url', async () => {
  const deps = await buildDeps(memoryCredentials());
  deps.settings = normalizeConfig({});
  await assert.rejects(() => webdavUpload(deps, { fetchImpl: async () => new Response(null, { status: 201 }) }), (error) => error.code === 'E_WEBDAV_URL');
});

test('webdav download restores the remote bundle', async () => {
  const credentials = memoryCredentials();
  const deps = await buildDeps(credentials);
  const exported = {
    format: 'dsh-clash-proxy.backup',
    version: 1,
    generatedAt: '2026-01-01T00:00:00.000Z',
    settings: { clashMode: 'rule' },
    profiles: { current: '', items: [{ uid: 'l0000001', type: 'local', name: 'remote', file: 'remote.yaml' }], files: { l0000001: 'proxies: []\n' } },
  };
  const fetchImpl = async () => new Response(JSON.stringify(exported), { status: 200, headers: { 'content-type': 'application/json' } });
  const result = await webdavDownload(deps, { fetchImpl, name: 'backup.json' });
  assert.equal(result.name, 'backup.json');
  const items = (await deps.store.snapshot()).items;
  assert.equal(items.some((entry) => entry.name === 'remote'), true);
});

test('webdav download rejects a bad payload', async () => {
  const deps = await buildDeps(memoryCredentials());
  await assert.rejects(() => webdavDownload(deps, { fetchImpl: async () => new Response('<html>', { status: 200 }), name: 'x.json' }), (error) => error.code === 'E_BACKUP_FORMAT');
  await assert.rejects(() => webdavDownload(deps, { fetchImpl: async () => new Response('', { status: 401 }), name: 'x.json' }), (error) => error.code === 'E_WEBDAV_HTTP');
});

test('webdav credentials go through the credentials service', async () => {
  const credentials = memoryCredentials();
  const deps = await buildDeps(credentials);
  const { setWebdavAuth, getWebdavAuth } = await import('../src/infra/webdav-credentials.js');
  const saved = await setWebdavAuth(deps.ctx, { username: 'u', password: 'p' });
  assert.equal(saved.username, 'u');
  assert.equal(saved.hasPassword, true);
  assert.equal((await getWebdavAuth(deps.ctx)).password, 'p');
  await assert.rejects(() => setWebdavAuth(deps.ctx, { username: '', password: 'x' }), (error) => error.code === 'E_CREDENTIAL_INVALID');
  await setWebdavAuth(deps.ctx, { username: 'u', password: '' });
  assert.equal((await getWebdavAuth(deps.ctx)).password, '');
});

test('webdav listing returns the remote backup names', async () => {
  const credentials = memoryCredentials();
  const deps = await buildDeps(credentials);
  const { webdavList } = await import('../src/app/ops/webdav.js');
  const xml = `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:">
  <d:response><d:href>/u/clash/</d:href><d:propstat><d:prop><d:displayname>clash</d:displayname></d:prop></d:propstat></d:response>
  <d:response><d:href>/u/clash/clash-for-dsh-backup-2026-01-02.json</d:href><d:propstat><d:prop><d:displayname>clash-for-dsh-backup-2026-01-02.json</d:displayname></d:prop></d:propstat></d:response>
  <d:response><d:href>/u/clash/clash-for-dsh-backup-2026-01-01.json</d:href><d:propstat><d:prop><d:displayname>clash-for-dsh-backup-2026-01-01.json</d:displayname></d:prop></d:propstat></d:response>
</d:multistatus>`;
  const seen = [];
  const result = await webdavList(deps, {
    fetchImpl: async (url, options) => {
      seen.push({ url, method: options.method, depth: options.headers.depth });
      return new Response(xml, { status: 207 });
    },
  });
  assert.equal(seen[0].method, 'PROPFIND');
  assert.equal(seen[0].depth, '1');
  assert.equal(result.count, 2);
  assert.deepEqual(result.names, ['clash-for-dsh-backup-2026-01-02.json', 'clash-for-dsh-backup-2026-01-01.json']);
});
