import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import { ProfileStore } from '../src/profile/store.js';
import { publicItem, assertType, assertUid } from '../src/profile/item.js';
import { fetchSubscription } from '../src/profile/fetch.js';
import { composeBase } from '../src/profile/compose.js';
import { readText } from '../src/infra/fs-atomic.js';
import { tmpPaths, quietLog } from './helpers.mjs';

test('profile store seeds an empty index on first load', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  const snapshot = await store.load();
  assert.deepEqual(snapshot, { current: '', items: [] });
  assert.match(await readText(paths.profilesPath), /^# dsh-clash-proxy profiles/);
});

test('profile store creates items with seeded files and hides secrets', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();

  const merge = await store.create({ type: 'merge', name: 'overlay' });
  assert.equal(merge.type, 'merge');
  assert.equal(merge.uid[0], 'm');
  assert.deepEqual(merge.option, {
    updateIntervalHours: 12,
    allowAutoUpdate: false,
    merge: '',
    script: '',
    rules: '',
    proxies: '',
    groups: '',
  });
  assert.match(await readText(`${paths.profilesDir}/${merge.uid}.yaml`), /# merge overlay/);

  const remote = await store.create({ type: 'remote', name: 'airport', url: 'https://sub.example.com/link?token=secret' });
  assert.equal(remote.urlHost, 'sub.example.com');
  assert.equal('url' in remote, false);

  const rules = await store.create({ type: 'rules', name: 'mine' });
  assert.match(await readText(`${paths.profilesDir}/${rules.uid}.yaml`), /prepend: \[\]/);
});

test('profile store guards uid, current and read-only items', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const local = await store.create({ type: 'local', name: 'inline' });
  await store.setCurrent(local.uid);

  assert.throws(() => store.find('../../etc/passwd'), (err) => err.code === 'E_PROFILE_UID');
  assert.throws(() => store.find('r00000000'), (err) => err.code === 'E_PROFILE_NOT_FOUND');
  await assert.rejects(store.remove(local.uid), (err) => err.code === 'E_PROFILE_CURRENT');

  const remote = await store.create({ type: 'remote', name: 'r', url: 'https://a.example.com/x' });
  await assert.rejects(store.writeFile(remote.uid, 'proxies: []\n'), (err) => err.code === 'E_PROFILE_READONLY');

  await assert.rejects(store.writeFile(local.uid, 'proxies: [\n'), (err) => err.code === 'E_PROFILE_YAML');
  await store.writeFile(local.uid, 'proxies: []\n');
  assert.equal(await store.readFile(local.uid), 'proxies: []\n');
});

test('profile store reorder requires an exact permutation', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const a = await store.create({ type: 'merge', name: 'a' });
  const b = await store.create({ type: 'merge', name: 'b' });

  await assert.rejects(store.reorder([a.uid]), (err) => err.code === 'E_PROFILE_REORDER');
  await assert.rejects(store.reorder([a.uid, a.uid]), (err) => err.code === 'E_PROFILE_REORDER');
  const result = await store.reorder([b.uid, a.uid]);
  assert.deepEqual(result.order, [b.uid, a.uid]);
  assert.deepEqual(store.snapshot().items.map((item) => item.uid), [b.uid, a.uid]);
});

test('profile option patch only accepts known keys', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const item = await store.create({ type: 'remote', name: 'x', url: 'https://x.example.com/a' });
  await assert.rejects(store.patch(item.uid, { option: [1] }), (err) => err.code === 'E_PROFILE_TYPE');
  const patched = await store.patch(item.uid, { name: 'renamed', option: { merge: 'm00000000', bogus: 'x' } });
  assert.equal(patched.name, 'renamed');
  assert.equal(patched.option.merge, 'm00000000');
  assert.equal('bogus' in patched.option, false);
  assert.equal('userAgent' in patched.option, false);
});

test('publicItem redacts user agent and url', () => {
  const item = { uid: 'r00000001', type: 'remote', name: 'n', updated: 1, url: 'https://u:p@h.example.com/a', option: { userAgent: 'UA' } };
  assert.equal(publicItem(item).urlHost, 'h.example.com');
  assert.equal('url' in publicItem(item), false);
  assert.equal('userAgent' in publicItem(item).option, false);
  assert.throws(() => assertType('nope'), (err) => err.code === 'E_PROFILE_TYPE');
  assert.throws(() => assertUid('R_1'), (err) => err.code === 'E_PROFILE_UID');
});

test('fetchSubscription honours cache, size and status', async () => {
  const paths = await tmpPaths();
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return { ok: true, status: 200, headers: new Map([['etag', 'x']]), text: async () => 'proxies: []\n' };
  };
  const first = await fetchSubscription({ url: 'https://s.example.com/a', cachePath: paths.subscriptionPath, metaPath: paths.subscriptionMetaPath, fetchImpl });
  assert.equal(first.reused, false);
  const second = await fetchSubscription({ url: 'https://s.example.com/a', cachePath: paths.subscriptionPath, metaPath: paths.subscriptionMetaPath, fetchImpl });
  assert.equal(second.reused, true);
  assert.equal(calls.length, 1);

  await assert.rejects(
    fetchSubscription({ url: 'https://s.example.com/a', fetchImpl: async () => ({ ok: false, status: 502, headers: new Map() }) }),
    (err) => err.code === 'E_SUBSCRIPTION_FETCH',
  );
  await assert.rejects(
    fetchSubscription({ url: 'https://s.example.com/a', maxBytes: 5, fetchImpl: async () => ({ ok: true, status: 200, headers: new Map(), text: async () => 'proxies: []\n' }) }),
    (err) => err.code === 'E_SUBSCRIPTION_FETCH',
  );
  await assert.rejects(
    fetchSubscription({ url: 'https://s.example.com/a', fetchImpl: async () => { throw new Error('ECONNRESET'); } }),
    (err) => err.code === 'E_SUBSCRIPTION_FETCH' && !err.message.includes('token'),
  );
});

test('composeBase strips listener surface and requires proxies', () => {
  const source = 'mixed-port: 7890\nexternal-controller: 0.0.0.0:9090\nsecret: abc\nallow-lan: true\nproxies:\n  - name: p\n    type: ss\nproxy-groups: []\n';
  const base = composeBase({ settings: { clashMode: 'rule' }, profileText: source });
  assert.equal('mixed-port' in base, false);
  assert.equal('external-controller' in base, false);
  assert.equal('secret' in base, false);
  assert.equal(base['allow-lan'], false);
  assert.equal(base['mixed-port'], undefined);
  assert.equal(base.port, 0);
  assert.equal(base['bind-address'], '127.0.0.1');
  assert.equal(Array.isArray(base.proxies), true);

  assert.throws(() => composeBase({ profileText: 'rules: []\n' }), (err) => err.code === 'E_SUBSCRIPTION_EMPTY');
  assert.throws(() => composeBase({ profileText: '' }), (err) => err.code === 'E_SUBSCRIPTION_EMPTY');
  assert.throws(() => composeBase({ profileText: 'a: [1\n' }), (err) => err.code === 'E_PROFILE_YAML');
  const withProviders = composeBase({ profileText: 'proxy-providers:\n  x: {}\n' });
  assert.ok(withProviders['proxy-providers']);
});

test('subscription helpers keep secrets out of disk state', async () => {
  const paths = await tmpPaths();
  await fs.writeFile(paths.statePath, '{"version":2}');
  await fetchSubscription({
    url: 'https://s.example.com/a',
    cachePath: paths.subscriptionPath,
    metaPath: paths.subscriptionMetaPath,
    fetchImpl: async () => ({ ok: true, status: 200, headers: new Map(), text: async () => 'proxies: []\n' }),
  });
  const meta = JSON.parse(await readText(paths.subscriptionMetaPath));
  assert.equal('url' in meta, false);
  assert.equal(typeof meta.fetchTime, 'number');
});

test('subscription usage headers land on the profile item', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const item = await store.create({ type: 'remote', name: 'sub', url: 'https://example.com/sub.yaml' });
  await store.setCurrent(item.uid);

  const result = await fetchSubscription({
    url: 'https://example.com/sub.yaml',
    fetchImpl: async () => ({
      ok: true,
      headers: new Headers({ 'subscription-userinfo': 'upload=1024; download=4096; total=10240; expire=1700000000' }),
      text: async () => 'proxies: []\n',
    }),
  });
  assert.deepEqual(result.userInfo, { upload: 1024, download: 4096, total: 10240, expire: 1700000000 });

  await store.patch(item.uid, { extra: result.userInfo });
  const stored = store.snapshot().items.find((entry) => entry.uid === item.uid);
  assert.deepEqual(stored.extra, { upload: 1024, download: 4096, total: 10240, expire: 1700000000 });
  assert.deepEqual(publicItem(stored).extra, stored.extra);
  assert.equal('url' in publicItem(stored), false);
});
