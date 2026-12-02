import assert from 'node:assert/strict';
import test from 'node:test';
import { handleApiRequest, API_PREFIX } from '../src/host/routes/register.js';
import { ROUTES } from '../src/host/routes/table.js';
import { ClashProxyService } from '../src/app/service.js';
import { createContext } from '../src/app/context.js';
import { normalizeConfig } from '../src/infra/normalize.js';
import { ProfileStore } from '../src/profile/store.js';
import { RuntimeState } from '../src/state/runtime.js';
import { LockTable } from '../src/state/locks.js';
import { TimerRegistry } from '../src/state/timers.js';
import { tmpPaths, quietLog, stubEngine } from './helpers.mjs';

function makeRequest({ method = 'GET', path = '/', body } = {}) {
  return {
    method,
    url: API_PREFIX + path,
    headers: { host: '127.0.0.1:3080' },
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
    writeHead(status, headers) {
      this.statusCode = status;
      this.headers = headers;
    },
    end(chunk) {
      this.body = chunk ?? '';
    },
  };
}

async function call(service, request) {
  const response = makeResponse();
  await handleApiRequest(request, response, { ctx: { get: () => undefined }, service });
  return { status: response.statusCode, payload: JSON.parse(response.body) };
}

async function buildService() {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const deps = createContext({ ctx: { get: () => undefined, credentials: undefined }, settings: normalizeConfig({}), log: quietLog(), paths });
  Object.assign(deps, {
    store,
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log: quietLog() }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'secret',
    engine: stubEngine(),
  });
  return new ClashProxyService(deps);
}

test('every route declares a method and a handler', () => {
  for (const route of ROUTES) {
    assert.ok(route.method, 'route method');
    assert.equal(typeof route.handler, 'function', `${route.method} ${route.path} handler`);
    assert.ok(route.path.length > 0 && !route.path.startsWith('/'), 'route path is relative to the API prefix');
  }
});

test('read endpoints answer without a kernel and never 500', async () => {
  const service = await buildService();
  const reads = ['/status', '/config', '/subscription', '/diagnose', '/logs?lines=10', '/backup', '/profiles'];
  for (const path of reads) {
    const { status, payload } = await call(service, makeRequest({ path }));
    assert.ok(status < 500, `${path} responded ${status}`);
    assert.equal(typeof payload.ok, 'boolean', `${path} envelope`);
  }
});

test('kernel-backed endpoints report a typed service error while stopped', async () => {
  const service = await buildService();
  for (const path of ['/proxies', '/traffic', '/connections', '/rules']) {
    const { status, payload } = await call(service, makeRequest({ path }));
    assert.ok(status === 409 || status === 503, `${path} responded ${status}`);
    assert.equal(payload.ok, false);
    assert.ok(String(payload.error.code).startsWith('E_'), `${path} error code ${payload.error && payload.error.code}`);
  }
});

test('mutations validate the body before touching the kernel', async () => {
  const service = await buildService();
  const bad = await call(service, makeRequest({ method: 'POST', path: '/config', body: '{"mixedPort":"x"}' }));
  assert.equal(bad.status, 400);
  assert.equal(bad.payload.error.code, 'E_CONFIG_VALUE');

  const ok = await call(service, makeRequest({ method: 'POST', path: '/config', body: '{"logLevel":"debug"}' }));
  assert.equal(ok.status, 200);
  assert.equal(ok.payload.data.logLevel, 'debug');

  const missing = await call(service, makeRequest({ method: 'POST', path: '/subscription', body: '{"url":""}' }));
  assert.equal(missing.status, 400);
  assert.equal(missing.payload.error.code, 'E_SUBSCRIPTION_URL');
});

test('the route table covers every documented surface', async () => {
  const { ROUTES } = await import('../src/host/routes/table.js');
  const keys = new Set(ROUTES.map((route) => `${route.method} ${route.path}`));
  for (const expected of ['GET system', 'GET network/ip', 'POST media/unlock', 'GET backup', 'POST backup/restore', 'POST core/update', 'GET rules/providers', 'PUT rules/providers/:name']) {
    assert.ok(keys.has(expected), `missing route ${expected}`);
  }
  assert.equal(ROUTES.length, 48, 'the documented route count stays in sync');
});
