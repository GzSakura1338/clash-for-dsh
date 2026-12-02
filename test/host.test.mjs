import assert from 'node:assert/strict';
import test from 'node:test';
import { loopbackAuthority, parseAuthority, authorityMatches } from '../src/host/routes/gate.js';
import { sameOrigin, requestRejection, gateCode } from '../src/host/routes/admission.js';
import { sanitizeData, MAX_BODY_BYTES } from '../src/host/routes/http.js';
import { readJsonBody, parseLines, requireString, withTimeout } from '../src/host/routes/body.js';
import { ERROR_STATUS, statusForCode } from '../src/host/routes/codes.js';
import { ERROR_CODES } from '../src/infra/errors.js';
import { API_PREFIX, handleApiRequest, registerRoutes, relativePath } from '../src/host/routes/register.js';
import { ROUTES } from '../src/host/routes/table.js';
import { ClashProxyError } from '../src/infra/errors.js';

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

async function call(service, request, ctx = { get: () => undefined }) {
  const response = makeResponse();
  await handleApiRequest(request, response, { ctx, service });
  return { status: response.statusCode, headers: response.headers, payload: JSON.parse(response.body) };
}

test('gate helpers classify loopback authorities', () => {
  assert.equal(loopbackAuthority('127.0.0.1:3080'), true);
  assert.equal(loopbackAuthority('localhost:3080'), true);
  assert.equal(loopbackAuthority('example.com'), false);
  assert.equal(parseAuthority('http://127.0.0.1:3080'), undefined);
  assert.equal(parseAuthority('user:pass@127.0.0.1:3080'), undefined);
  assert.deepEqual(parseAuthority('127.0.0.1:3080'), { hostname: '127.0.0.1', port: '3080', host: '127.0.0.1:3080' });
  assert.equal(authorityMatches('127.0.0.1:3080', '127.0.0.1'), true);
  assert.equal(authorityMatches('127.0.0.1:3080', '127.0.0.1:3081'), false);
});

test('sameOrigin rejects foreign hosts and cross-site fetches', () => {
  assert.equal(sameOrigin({ headers: { host: '127.0.0.1:3080' } }), true);
  assert.equal(sameOrigin({ headers: { host: 'evil.example.com' } }), false);
  assert.equal(sameOrigin({ headers: { host: 'evil.example.com' } }, ['evil.example.com']), true);
  assert.equal(sameOrigin({ headers: { host: '127.0.0.1:3080', 'sec-fetch-site': 'cross-site' } }), false);
  assert.equal(sameOrigin({ headers: { host: '127.0.0.1:3080', origin: 'http://127.0.0.1:3080' } }), true);
  assert.equal(sameOrigin({ headers: { host: '127.0.0.1:3080', origin: 'http://evil.example.com' } }), false);
  assert.equal(sameOrigin({ headers: { host: '127.0.0.1:3080', origin: 'garbage' } }), false);
});

test('host admission rejection is normalised', async () => {
  assert.equal(await requestRejection(undefined, {}), undefined);
  assert.equal(await requestRejection({ requestRejection: async () => undefined }, {}), undefined);
  assert.equal(await requestRejection({ requestRejection: async () => 401 }, {}), 401);
  assert.equal(await requestRejection({ requestRejection: async () => ({ rejection: 403 }) }, {}), 403);
  assert.equal(await requestRejection({ requestRejection: async () => { throw new Error('x'); } }, {}), 403);
  assert.equal(await requestRejection({ admit: async () => false }, {}), 403);
  assert.equal(gateCode(401), 'E_AUTH');
  assert.equal(gateCode(503), 'E_SERVICE_UNAVAILABLE');
  assert.equal(gateCode(403), 'E_UNTRUSTED');
});

test('http helpers enforce json and body limits', async () => {
  assert.deepEqual(await readJsonBody(makeRequest({ body: '' })), {});
  assert.deepEqual(await readJsonBody(makeRequest({ body: '{"a":1}' })), { a: 1 });
  await assert.rejects(readJsonBody(makeRequest({ body: '{bad' })), (err) => err.code === 'E_BAD_JSON');
  await assert.rejects(readJsonBody(makeRequest({ body: '[1,2]' })), (err) => err.code === 'E_BAD_JSON');
  await assert.rejects(readJsonBody(makeRequest({ body: 'x'.repeat(MAX_BODY_BYTES + 1) })), (err) => err.code === 'E_BODY_TOO_LARGE');

  assert.equal(parseLines({ searchParams: { get: () => '25' } }), 25);
  assert.equal(parseLines({ searchParams: { get: () => null } }, 7), 7);
  assert.equal(requireString('  x  ', 'x'), 'x');
  assert.throws(() => requireString('   ', 'x'), (err) => err.code === 'E_CONFIG_VALUE');
  assert.throws(() => requireString(undefined, 'x', 'E_PROFILE_UID'), (err) => err.code === 'E_PROFILE_UID');

  await assert.rejects(withTimeout(() => new Promise(() => {}), 20), (err) => err.code === 'E_TIMEOUT');
  assert.equal(await withTimeout(() => 5, 0), 5);
  assert.deepEqual(sanitizeData(undefined), {});
  const cyclic = {};
  cyclic.self = cyclic;
  assert.deepEqual(sanitizeData(cyclic), { note: 'result is not JSON serializable' });
});

test('error codes and status table stay aligned', () => {
  const known = new Set(ERROR_CODES);
  const missing = Object.keys(ERROR_STATUS).filter((code) => !known.has(code));
  const unmapped = ERROR_CODES.filter((code) => !(code in ERROR_STATUS));
  assert.deepEqual(missing, []);
  assert.deepEqual(unmapped, []);
  assert.equal(statusForCode('E_UNKNOWN_CODE'), 500);
});

test('route table exposes profiles, proxies and lifecycle endpoints', () => {
  const keys = ROUTES.map((route) => `${route.method} ${route.path}`);
  for (const key of ['GET status', 'POST start', 'GET config', 'POST config', 'GET profiles', 'PATCH profiles/:uid', 'POST profiles/:uid/select', 'GET profiles/:uid/file', 'PUT profiles/:uid/file', 'GET proxies', 'POST proxies/select', 'GET connections', 'POST rules/mode', 'POST test']) {
    assert.ok(keys.includes(key), `missing route ${key}`);
  }
  assert.equal(relativePath(API_PREFIX), '');
  assert.equal(relativePath(`${API_PREFIX}/status`), 'status');
  assert.equal(relativePath('/other'), null);
});

test('register returns a no-op disposer without a web server', () => {
  const disposer = registerRoutes({ get: () => undefined }, { service: {} });
  assert.equal(typeof disposer, 'function');
  assert.equal(disposer(), undefined);
});

test('unknown endpoints return 404 with an error envelope', async () => {
  const result = await call({}, makeRequest({ url: `${API_PREFIX}/nope` }));
  assert.equal(result.status, 404);
  assert.deepEqual(result.payload, { ok: false, error: { code: 'E_NOT_FOUND', message: 'Unknown API endpoint: /nope' } });
  const root = await call({}, makeRequest({ url: API_PREFIX }));
  assert.equal(root.status, 404);
});

test('wrong methods return 405 with an allow header', async () => {
  const result = await call({}, makeRequest({ method: 'DELETE', url: `${API_PREFIX}/status` }));
  assert.equal(result.status, 405);
  assert.equal(result.headers.allow, 'GET');
  assert.equal(result.payload.error.code, 'E_METHOD');
  const options = await call({}, makeRequest({ method: 'OPTIONS', url: `${API_PREFIX}/status` }));
  assert.equal(options.status, 405);
});

test('writes require same-origin requests', async () => {
  const service = { updateConfig: async () => ({ ok: true }) };
  const result = await call(service, makeRequest({ method: 'POST', url: `${API_PREFIX}/config`, headers: { host: '127.0.0.1:3080', 'sec-fetch-site': 'cross-site' }, body: '{}' }));
  assert.equal(result.status, 403);
  assert.equal(result.payload.error.code, 'E_SAME_ORIGIN');
});

test('bad json bodies are rejected before dispatch', async () => {
  const result = await call({ updateConfig: async () => ({}) }, makeRequest({ method: 'POST', url: `${API_PREFIX}/config`, headers: { host: '127.0.0.1:3080' }, body: '<xml/>' }));
  assert.equal(result.status, 400);
  assert.equal(result.payload.error.code, 'E_BAD_JSON');
});

test('handlers receive path params and query data', async () => {
  const seen = [];
  const service = {
    readProfileFile: async (uid) => {
      seen.push(uid);
      return { uid, text: 'proxies: []\n' };
    },
    getLogs: async ({ limit }) => ({ lines: [], limit }),
  };
  const file = await call(service, makeRequest({ url: `${API_PREFIX}/profiles/r00000001/file`, headers: { host: '127.0.0.1:3080' } }));
  assert.equal(file.status, 200);
  assert.deepEqual(file.payload, { ok: true, data: { uid: 'r00000001', text: 'proxies: []\n' } });
  const logs = await call(service, makeRequest({ url: `${API_PREFIX}/logs?lines=25`, headers: { host: '127.0.0.1:3080' } }));
  assert.deepEqual(logs.payload.data, { lines: [], limit: 25 });
  assert.deepEqual(seen, ['r00000001']);
});

test('domain errors map to their HTTP status', async () => {
  const service = {
    start: async () => {
      throw new ClashProxyError('E_KERNEL_TIMEOUT', 'kernel did not become ready');
    },
    status: async () => {
      throw new Error('boom');
    },
  };
  const failed = await call(service, makeRequest({ method: 'POST', url: `${API_PREFIX}/start`, headers: { host: '127.0.0.1:3080' } }));
  assert.equal(failed.status, 504);
  assert.equal(failed.payload.error.code, 'E_KERNEL_TIMEOUT');
  const internal = await call(service, makeRequest({ url: `${API_PREFIX}/status`, headers: { host: '127.0.0.1:3080' } }));
  assert.equal(internal.status, 500);
  assert.equal(internal.payload.error.code, 'E_INTERNAL');
});

test('host admission rejection short-circuits dispatch', async () => {
  let called = false;
  const service = { status: async () => { called = true; return {}; } };
  const ctx = {
    get: (key) => (key === 'connection' ? { requestRejection: async () => 401 } : undefined),
  };
  const result = await call(service, makeRequest({ url: `${API_PREFIX}/status`, headers: { host: '127.0.0.1:3080' } }), ctx);
  assert.equal(result.status, 401);
  assert.equal(result.payload.error.code, 'E_AUTH');
  assert.equal(called, false);
});

test('responses carry no-store json headers', async () => {
  const result = await call({ status: async () => ({ running: false }) }, makeRequest({ url: `${API_PREFIX}/status`, headers: { host: '127.0.0.1:3080' } }));
  assert.equal(result.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
});

test('delay probes accept an optional per group url and reject others', async () => {
  const seen = [];
  const service = { delayNodes: async (body) => { seen.push(body); return { 'node-a': { delay: 92 } }; } };
  const ok = await call(service, makeRequest({ method: 'POST', url: `${API_PREFIX}/proxies/delay`, headers: { host: '127.0.0.1:3080' }, body: '{"group":"GLOBAL","url":"https://cp.cloudflare.com/generate_204"}' }));
  assert.equal(ok.status, 200);
  assert.equal(seen[0].url, 'https://cp.cloudflare.com/generate_204');
  const plain = await call(service, makeRequest({ method: 'POST', url: `${API_PREFIX}/proxies/delay`, headers: { host: '127.0.0.1:3080' }, body: '{"group":"GLOBAL"}' }));
  assert.equal(plain.status, 200);
  assert.equal(seen[1].url, undefined);
  const bad = await call(service, makeRequest({ method: 'POST', url: `${API_PREFIX}/proxies/delay`, headers: { host: '127.0.0.1:3080' }, body: '{"group":"GLOBAL","url":"ftp://example.com"}' }));
  assert.equal(bad.status, 400);
  assert.equal(bad.payload.error.code, 'E_CONFIG_VALUE');
  assert.equal(seen.length, 2);
});
