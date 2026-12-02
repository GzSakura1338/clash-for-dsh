// End-to-end profile surface test: the real profile store and the real HTTP
// router wired to a stub engine, so the paths the profile library page uses
// (/profiles, /profiles/:uid, /profiles/:uid/file, select, reorder) are
// exercised without a kernel or a controller.

import assert from 'node:assert/strict';
import test from 'node:test';
import { tmpPaths, quietLog, stubEngine } from './helpers.mjs';
import { DEFAULTS } from '../src/infra/config.js';
import { ProfileStore } from '../src/profile/store.js';
import { RuntimeState } from '../src/state/runtime.js';
import { LockTable } from '../src/state/locks.js';
import { TimerRegistry } from '../src/state/timers.js';
import { ClashProxyService } from '../src/app/service.js';
import { handleApiRequest } from '../src/host/routes/register.js';

function makeRequest({ method = 'GET', url = '/', headers = {}, body } = {}) {
  return {
    method,
    url,
    headers,
    [Symbol.asyncIterator]: async function* iterate() {
      if (body !== undefined) yield Buffer.from(body);
    },
  };
}

function makeResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    headersSent: false,
    writableEnded: false,
    writeHead(status, headers) {
      this.statusCode = status;
      this.headers = headers;
      this.headersSent = true;
    },
    end(chunk) {
      this.body = chunk ?? '';
      this.writableEnded = true;
      this.headersSent = true;
    },
  };
}

async function build(service) {
  const ctx = { get: () => undefined, credentials: undefined };
  const call = async (method, path, body) => {
    const response = makeResponse();
    await handleApiRequest(
      makeRequest({ method, url: '/dsh-clash-proxy/api' + path, body: body === undefined ? undefined : JSON.stringify(body) }),
      response,
      { ctx, service },
    );
    return { status: response.statusCode, headers: response.headers, payload: JSON.parse(response.body) };
  };
  return { ctx, call };
}

async function withService(run) {
  const paths = await tmpPaths();
  const log = quietLog();
  const engine = stubEngine();
  const deps = {
    ctx: { get: () => undefined, credentials: undefined },
    settings: { ...DEFAULTS },
    log,
    paths,
    store: new ProfileStore({ paths, log }),
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'secret',
    updater: { refreshSubscription: async () => ({ text: 'proxy-groups: []\n', bytes: 15, fetchedAt: Date.now(), reused: false }) },
    engine,
    labels: {},
  };
  await deps.store.load();
  const service = new ClashProxyService(deps);
  const { call } = await build(service);
  await run({ service, deps, call, engine, paths });
  await service.dispose();
}

test('profiles route lists the seeded library', async () => {
  await withService(async ({ call }) => {
    const listed = await call('GET', '/profiles');
    assert.equal(listed.status, 200);
    assert.equal(listed.payload.ok, true);
    assert.equal(listed.payload.data.current, '');
    assert.equal(Array.isArray(listed.payload.data.items), true);
    assert.deepEqual(listed.payload.data.types, ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups']);
  });
});

test('profiles route creates, renames and edits a remote profile', async () => {
  await withService(async ({ call }) => {
    const created = await call('POST', '/profiles', { type: 'remote', name: 'sub', url: 'https://example.com/p.yaml' });
    assert.equal(created.status, 200);
    const uid = created.payload.data.item.uid;
    assert.match(uid, /^r[0-9a-z]{4,31}$/);
    assert.equal(created.payload.data.item.urlHost, 'example.com');
    assert.equal('url' in created.payload.data.item, false);

    const listed = await call('GET', '/profiles');
    assert.equal(listed.payload.data.items.some((item) => item.uid === uid), true);

    const renamed = await call('PATCH', '/profiles/' + uid, { name: 'renamed' });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.payload.data.item.name, 'renamed');

    const readonly = await call('PUT', '/profiles/' + uid + '/file', { text: 'proxies: []\n' });
    assert.equal(readonly.status, 409);
    assert.equal(readonly.payload.error.code, 'E_PROFILE_READONLY');

    const local = await call('POST', '/profiles', { type: 'local', name: 'editable' });
    const localUid = local.payload.data.item.uid;
    const written = await call('PUT', '/profiles/' + localUid + '/file', { text: 'proxies:\n  - { name: a, type: ss }\n' });
    assert.equal(written.status, 200);

    const read = await call('GET', '/profiles/' + localUid + '/file');
    assert.equal(read.status, 200);
    assert.equal(read.payload.data.text, 'proxies:\n  - { name: a, type: ss }\n');
  });
});

test('profiles select switches current and restarts the engine', async () => {
  await withService(async ({ call, engine }) => {
    const created = await call('POST', '/profiles', { type: 'local', name: 'onboard', file: 'onboard.yaml' });
    const uid = created.payload.data.item.uid;
    await call('PUT', '/profiles/' + uid + '/file', { text: 'proxies: []\n' });

    const selected = await call('POST', '/profiles/' + uid + '/select', {});
    assert.equal(selected.status, 200);
    const listed = await call('GET', '/profiles');
    assert.equal(listed.payload.data.current, uid);
    assert.deepEqual(engine.calls, ['restart']);
  });
});

test('profiles reorder requires an exact permutation', async () => {
  await withService(async ({ call }) => {
    const first = (await call('POST', '/profiles', { type: 'merge', name: 'm1' })).payload.data.item.uid;
    const second = (await call('POST', '/profiles', { type: 'script', name: 's1' })).payload.data.item.uid;

    const ordered = await call('POST', '/profiles/reorder', { uids: [second, first] });
    assert.equal(ordered.status, 200);
    assert.deepEqual(ordered.payload.data.items.map((item) => item.uid), [second, first]);

    const broken = await call('POST', '/profiles/reorder', { uids: [second, second] });
    assert.equal(broken.status, 400);
    assert.equal(broken.payload.error.code, 'E_PROFILE_REORDER');
  });
});

test('profiles delete refuses the active profile and frees the rest', async () => {
  await withService(async ({ call }) => {
    const first = (await call('POST', '/profiles', { type: 'local', name: 'a' })).payload.data.item.uid;
    const second = (await call('POST', '/profiles', { type: 'local', name: 'b' })).payload.data.item.uid;
    await call('POST', '/profiles/' + first + '/select', {});

    const active = await call('DELETE', '/profiles/' + first);
    assert.equal(active.payload.error.code, 'E_PROFILE_CURRENT');

    const removed = await call('DELETE', '/profiles/' + second);
    assert.equal(removed.status, 200);
    assert.equal(removed.payload.data.uid, second);
  });
});

test('profiles route rejects traversal and unknown uids', async () => {
  await withService(async ({ call }) => {
    const traversal = await call('GET', '/profiles/NoSuchUid/file');
    assert.equal(traversal.status, 400);
    assert.equal(traversal.payload.error.code, 'E_PROFILE_UID');

    const missing = await call('GET', '/profiles/lnope000/file');
    assert.equal(missing.payload.error.code, 'E_PROFILE_NOT_FOUND');
  });
});

test('profiles file writes are visible to the store on the next read', async () => {
  await withService(async ({ call, deps }) => {
    const uid = (await call('POST', '/profiles', { type: 'local', name: 'local-1' })).payload.data.item.uid;
    await call('PUT', '/profiles/' + uid + '/file', { text: 'rules:\n  - DOMAIN,example.com,DIRECT\n' });
    const stored = await deps.store.readFile(uid);
    assert.equal(stored, 'rules:\n  - DOMAIN,example.com,DIRECT\n');
  });
});

test('creating a local profile can import pasted content', async () => {
  await withService(async ({ deps, call }) => {
  const body = 'proxies:\n  - name: imported\n    type: ss\n    server: 127.0.0.1\n    port: 1080\n    cipher: aes-128-gcm\n    password: p\n';
    const created = await call('POST', '/profiles', { type: 'local', name: 'Imported', content: body });
    assert.equal(created.status, 200);
    assert.equal(created.payload.data.imported, true);
    const uid = created.payload.data.item.uid;
    assert.equal(await deps.store.readFile(uid), body);
    const read = await call('GET', `/profiles/${uid}/file`);
    assert.equal(read.payload.data.text, body);
  });
});

test('importing content into a remote profile is refused', async () => {
  await withService(async ({ call }) => {
    const created = await call('POST', '/profiles', { type: 'remote', name: 'Remote', url: 'https://example.com/sub', content: 'x' });
    assert.equal(created.status, 409);
    assert.equal(created.payload.error.code, 'E_PROFILE_READONLY');
  });
});
test('profiles patch options on a remote profile', async () => {
  await withService(async ({ call }) => {
    const uid = (await call('POST', '/profiles', { type: 'remote', name: 'sub', url: 'https://example.com/p.yaml' })).payload.data.item.uid;
    const patched = await call('PATCH', '/profiles/' + uid, {
      option: { userAgent: 'clash-verge/2.0', updateIntervalHours: 6, allowAutoUpdate: true },
    });
    assert.equal(patched.status, 200);
    const option = patched.payload.data.item.option;
    assert.equal(option.updateIntervalHours, 6);
    assert.equal(option.allowAutoUpdate, true);
    assert.equal('userAgent' in option, false);
  });
});
