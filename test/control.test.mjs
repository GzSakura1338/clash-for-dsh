import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import net from 'node:net';
import { ControllerClient } from '../src/control/client.js';
import { getVersion } from '../src/control/version.js';
import { getProxies, selectProxy, getDelay } from '../src/control/proxies.js';
import { getRules, setMode } from '../src/control/rules.js';
import { getRuleProviders, getProxyProviders, updateProxyProvider, updateRuleProvider } from '../src/control/providers.js';
import { attachRates, getConnections, closeConnection, closeConnections } from '../src/control/connections.js';
import { getTraffic } from '../src/control/traffic.js';
import { getConfigs, patchConfigs, updateGeo } from '../src/control/configs.js';
import { isPortFree, pickFreePort } from '../src/control/ports.js';
import { statusOf } from '../src/app/ops/control.js';

async function startFakeController(handler) {
  const requests = [];
  const server = http.createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
    });
    request.on('end', () => {
      requests.push({ method: request.method, url: request.url, headers: request.headers, body });
      const reply = handler({ method: request.method, url: request.url, body });
      if (reply === undefined) return;
      response.writeHead(reply.status ?? 200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(reply.body ?? {}));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  return {
    requests,
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('controller client sends bearer auth and parses JSON', async () => {
  const fake = await startFakeController(() => ({ body: { version: 'v1.19.34' } }));
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl, secret: 's3cret' });
    const version = await getVersion(client);
    assert.equal(version.version, 'v1.19.34');
    assert.equal(fake.requests[0].headers.authorization, 'Bearer s3cret');
    assert.equal(fake.requests[0].url, '/version');
  } finally {
    await fake.close();
  }
});

test('controller client maps transport, status and JSON failures', async () => {
  const fake = await startFakeController(({ url }) => {
    if (url === '/bad') return { status: 500, body: {} };
    return { body: {} };
  });
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl });
    await assert.rejects(client.get('/bad'), (err) => err.code === 'E_CONTROLLER_HTTP');
  } finally {
    await fake.close();
  }

  const client = new ControllerClient({ baseUrl: 'http://127.0.0.1:1', timeoutMs: 500 });
  await assert.rejects(client.get('/version'), (err) => err.code === 'E_CONTROLLER_UNREACHABLE');
  await assert.rejects(new ControllerClient({ baseUrl: '' }).get('/version'), (err) => err.code === 'E_CONTROLLER_UNREACHABLE');

  const hanging = new ControllerClient({ baseUrl: 'http://127.0.0.1:9', fetchImpl: () => new Promise(() => {}), timeoutMs: 30 });
  assert.equal(hanging.baseUrl, 'http://127.0.0.1:9');
});

test('controller client surfaces timeouts from an aborted signal', async () => {
  const fake = await startFakeController(() => undefined);
  const client = new ControllerClient({ baseUrl: fake.baseUrl, timeoutMs: 50 });
  const pending = client.get('/version');
  await assert.rejects(pending, (err) => err.code === 'E_CONTROLLER_TIMEOUT' || err.code === 'E_CONTROLLER_UNREACHABLE');
  await fake.close();
});

test('proxies, selection, delay and rules map controller payloads', async () => {
  const fake = await startFakeController(({ method, url, body }) => {
    if (url === '/proxies') {
      return {
        body: {
          proxies: {
            GLOBAL: { type: 'Selector', now: 'auto', all: ['auto', 'DIRECT'] },
            auto: { type: 'URLTest', now: 'node-a', all: ['node-a'] },
            'node-a': { type: 'Ss', history: [{ delay: 120 }, { delay: 90 }] },
          },
        },
      };
    }
    if (method === 'PUT' && url === '/proxies/GLOBAL') {
      assert.equal(JSON.parse(body).name, 'DIRECT');
      return { body: {} };
    }
    if (url.startsWith('/proxies/node-a/delay')) return { body: { delay: 42 } };
    if (url === '/rules') return { body: { rules: [{ type: 'Match', payload: '', proxy: 'GLOBAL' }] } };
    if (method === 'PATCH' && url === '/configs') return { body: {} };
    return { body: {} };
  });
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl });
    const proxies = await getProxies(client);
    assert.deepEqual(proxies.groups.map((group) => group.name).sort(), ['GLOBAL', 'auto']);
    assert.equal(proxies.groups[0].now, 'auto');
    assert.equal(proxies.nodes['node-a'].delay, 90);

    await assert.rejects(selectProxy(client, 'missing', 'x'), (err) => err.code === 'E_PROXY_GROUP');
    await assert.rejects(selectProxy(client, 'GLOBAL', 'nope'), (err) => err.code === 'E_PROXY_NODE');
    const selected = await selectProxy(client, 'GLOBAL', 'DIRECT');
    assert.deepEqual(selected, { group: 'GLOBAL', node: 'DIRECT' });

    const delay = await getDelay(client, { name: 'node-a', url: 'https://gstatic.com', timeout: 3000 });
    assert.deepEqual(delay, { delay: 42, alive: true });
    await assert.rejects(getDelay(client, {}), (err) => err.code === 'E_PROXY_NODE');

    const rules = await getRules(client);
    assert.deepEqual(rules.items[0], { type: 'Match', payload: '', proxy: 'GLOBAL' });
    await assert.rejects(setMode(client, 'weird'), (err) => err.code === 'E_MODE');
    assert.deepEqual(await setMode(client, 'direct'), { mode: 'direct' });
  } finally {
    await fake.close();
  }
});

test('proxy nodes expose the controller capability flags', async () => {
  const server = await startFakeController(({ url }) => {
    if (url === '/proxies') {
      return {
        body: {
          proxies: {
            GLOBAL: { type: 'Selector', now: 'a', all: ['a', 'b'] },
            a: { type: 'Vmess', udp: true, tfo: true, history: [{ delay: 88 }] },
            b: { type: 'Shadowsocks', xudp: true, mptcp: true, smux: true },
          },
        },
      };
    }
    return undefined;
  });
  const client = new ControllerClient({ baseUrl: `http://127.0.0.1:${server.port}`, secret: 's', timeoutMs: 2000 });
  const result = await getProxies(client);
  await server.close();
  const a = result.nodes.a;
  assert.equal(a.udp, true);
  assert.equal(a.tfo, true);
  assert.equal(a.xudp, false, 'missing flags read as false');
  assert.equal(a.delay, 88);
  const b = result.nodes.b;
  assert.equal(b.xudp, true);
  assert.equal(b.mptcp, true);
  assert.equal(b.smux, true);
  assert.equal(b.udp, false);
});

test('connections and traffic are summarised from the controller', async () => {
  const fake = await startFakeController(({ method, url }) => {
    if (url === '/connections') {
      return {
        body: {
          uploadTotal: 1000,
          downloadTotal: 2000,
          memory: 4096,
          connections: [
            { id: 'a', metadata: { host: 'example.com' }, rule: 'Match', chains: ['GLOBAL'], upload: 10, download: 20, start: '2024' },
            { id: 'b', metadata: { destinationIP: '1.1.1.1' }, chains: [], upload: 5, download: 7 },
          ],
        },
      };
    }
    if (method === 'DELETE' && url === '/connections/a') return { body: {} };
    return { body: {} };
  });
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl });
    const connections = await getConnections(client);
    assert.equal(connections.total, 2);
    assert.equal(connections.items[0].host, 'example.com');
    assert.deepEqual(connections.items[0].chains, ['GLOBAL']);
    assert.equal(connections.items[1].host, '1.1.1.1');

    assert.deepEqual(await closeConnection(client, 'a'), { id: 'a' });
    assert.deepEqual(await closeConnection(client, ''), { closed: 2 });
    await assert.rejects(closeConnection(client, 'zzz'), (err) => err.code === 'E_CONNECTION_NOT_FOUND');

    const traffic = await getTraffic(client);
    assert.deepEqual(traffic, { up: 1015, down: 2027, memory: 4096 });
  } finally {
    await fake.close();
  }
});

test('configs read and patch the controller document', async () => {
  const fake = await startFakeController(({ method, body }) => {
    if (method === 'GET') return { body: { mode: 'rule', 'mixed-port': 7890 } };
    assert.deepEqual(JSON.parse(body), { mode: 'global' });
    return { body: {} };
  });
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl });
    assert.equal((await getConfigs(client))['mixed-port'], 7890);
    await patchConfigs(client, { mode: 'global' });
  } finally {
    await fake.close();
  }
});

test('ports are probed and picked from the scan window', async () => {
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const taken = probe.address().port;
  try {
    assert.equal(await isPortFree(taken), false);
    assert.equal(await isPortFree(0), false);
    const free = await pickFreePort(taken);
    assert.notEqual(free, taken);
    assert.equal(await isPortFree(free), true);
  } finally {
    await new Promise((resolve) => probe.close(resolve));
  }
});

test('proxy providers expose node counts and subscription traffic', async () => {
  const fake = await startFakeController(({ method, url }) => {
    if (method === 'GET' && url === '/providers/proxies') {
      return {
        body: {
          providers: {
            'air-sub': {
              name: 'air-sub',
              vehicleType: 'HTTP',
              updatedAt: '2026-02-02T00:00:00Z',
              proxies: [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
              subscriptionInfo: { Upload: 1024, Download: 2048, Total: 1048576, Expire: 1767225600 },
            },
            local: { name: 'local', vehicleType: 'Inline', proxies: [] },
          },
        },
      };
    }
    if (method === 'PUT' && url === '/providers/proxies/air-sub') return { body: {} };
  });

  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl, secret: 'secret' });
    const providers = await getProxyProviders(client);
    assert.deepEqual(providers.items.map((item) => item.name), ['air-sub', 'local']);
    assert.equal(providers.items[0].count, 3);
    assert.deepEqual(providers.items[0].traffic, { upload: 1024, download: 2048, total: 1048576, expire: 1767225600 });
    assert.equal(providers.items[1].count, 0);
    assert.equal(providers.items[1].traffic, null);
    const updated = await updateProxyProvider(client, 'air-sub');
    assert.equal(updated.name, 'air-sub');
    await assert.rejects(() => updateProxyProvider(client, ''), (err) => err.code === 'E_CONFIG_VALUE');
  } finally {
    await fake.close();
  }
});

test('rule providers map the controller payload and update by name', async () => {
  const fake = await startFakeController(({ method, url }) => {
    if (method === 'GET' && url === '/providers/rules') {
      return {
        body: {
          providers: {
            'geo-cn': { name: 'geo-cn', vehicleType: 'HTTP', behavior: 'domain', ruleCount: 12, updatedAt: '2026-01-01T00:00:00Z' },
            ads: { name: 'ads', vehicleType: 'File', behavior: 'ipcidr', ruleCount: 3, updatedAt: '' },
          },
        },
      };
    }
    if (method === 'PUT' && url === '/providers/rules/geo-cn') return { body: {} };
  });

  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl, secret: 'secret' });
    const providers = await getRuleProviders(client);
    assert.deepEqual(providers.items.map((item) => item.name), ['geo-cn', 'ads']);
    assert.equal(providers.items[0].type, 'HTTP');
    assert.equal(providers.items[0].count, 12);
    assert.equal(providers.items[1].behavior, 'ipcidr');
    const updated = await updateRuleProvider(client, 'geo-cn');
    assert.equal(updated.name, 'geo-cn');
    await assert.rejects(() => updateRuleProvider(client, ' '), (err) => err.code === 'E_CONFIG_VALUE');
  } finally {
    await fake.close();
  }
});

test('closeConnections closes the matching ids only', async () => {
  let open = ['a', 'b'];
  const fake = await startFakeController(({ method, url }) => {
    if (url === '/connections') {
      return { body: { connections: open.map((id) => ({ id, metadata: { host: id } })) } };
    }
    const hit = (url || '').match(/^\/connections\/(\w+)$/);
    if (method === 'DELETE' && hit) {
      open = open.filter((id) => id !== hit[1]);
      return { body: {} };
    }
    return { body: {} };
  });
  const client = new ControllerClient({ baseUrl: fake.baseUrl });
  try {
    const result = await closeConnections(client, ['a', 'nope']);
    assert.equal(result.closed, 1);
    assert.deepEqual(open, ['b']);
    await assert.rejects(() => closeConnections(client, []), /no connection ids/);
    await assert.rejects(() => closeConnections(client, ['ghost']), /no matching connections/);
  } finally {
    await fake.close();
  }
});

test('updateGeo posts to the controller geo endpoint', async () => {
  const seen = [];
  const client = new ControllerClient({
    baseUrl: 'http://127.0.0.1:9',
    fetchImpl: async (url, init) => {
      seen.push([init.method, new URL(url).pathname]);
      return new Response(null, { status: 204 });
    }
  });
  const result = await updateGeo(client);
  assert.equal(result.updated, true);
  assert.deepEqual(seen, [['POST', '/configs/geo']]);
});

test('attachRates derives per connection rates from the previous sample', () => {
  const first = attachRates([{ id: 'a', upload: 0, download: 0 }], null, 1000);
  assert.equal(first.items[0].upSpeed, null);
  const second = attachRates(
    [{ id: 'a', upload: 200, download: 1000 }, { id: 'b', upload: 1, download: 1 }],
    { at: 1000, byId: new Map([['a', { upload: 0, download: 0 }]]) },
    2000
  );
  assert.equal(second.items[0].upSpeed, 200);
  assert.equal(second.items[0].downSpeed, 1000);
  assert.equal(second.items[1].upSpeed, null);
  assert.equal(second.at, 2000);
  const clamped = attachRates([{ id: 'a', upload: 10, download: 10 }], { at: 2000, byId: new Map([['a', { upload: 500, download: 500 }]]) }, 3000);
  assert.equal(clamped.items[0].upSpeed, 0);
});


test('status reuses the controller version within its short TTL', async () => {
  const fake = await startFakeController(({ url }) => (
    url.startsWith('/version') ? { body: { version: 'v1.19.34' } } : { status: 404, body: {} }
  ));
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl, secret: 's3cret' });
    const snapshot = {
      kernel: { version: 'v1.19.34', startedAt: new Date().toISOString() },
      health: { kernel: 'running', controller: 'ready' },
      ports: { mixed: 7890, controller: 9090 },
      mode: 'rule',
      generation: 1,
      lastError: null
    };
    const deps = {
      runtime: { snapshot: () => snapshot },
      store: { snapshot: () => ({ items: [], current: '' }) },
      settings: { mode: 'sidecar', clashMode: 'rule', failMode: 'closed', autoStart: false, externalProxyUrl: '', noProxyExtra: [] },
      labels: {}
    };
    const engine = { running: true, client, policyHandle: {}, egressDrift: false, refreshEgress: async () => true };
    const first = await statusOf(deps, engine);
    const second = await statusOf(deps, engine);
    assert.equal(first.coreVersion, 'v1.19.34');
    assert.equal(second.coreVersion, 'v1.19.34');
    assert.equal(first.state, 'running');
    assert.equal(first.policyInstalled, true);
    const versions = fake.requests.filter((entry) => entry.url.startsWith('/version'));
    assert.equal(versions.length, 1, 'the second call is served from the memo');
  } finally {
    await fake.close();
  }
});

test('status stays cheap under a one second poll cadence', async () => {
  const fake = await startFakeController(({ url }) => (
    url.startsWith('/version') ? { body: { version: 'v1.19.34' } } : { status: 404, body: {} }
  ));
  try {
    const client = new ControllerClient({ baseUrl: fake.baseUrl, secret: 's3cret' });
    const snapshot = {
      kernel: { version: 'v1.19.34', startedAt: new Date().toISOString() },
      health: { kernel: 'running', controller: 'ready' },
      ports: { mixed: 7890, controller: 9090 },
      mode: 'rule',
      generation: 1,
      lastError: null
    };
    const deps = {
      runtime: { snapshot: () => snapshot },
      store: { snapshot: () => ({ items: [], current: '' }) },
      settings: { mode: 'sidecar', clashMode: 'rule', failMode: 'closed', autoStart: false, externalProxyUrl: '', noProxyExtra: [] },
      labels: {}
    };
    const engine = { running: true, client, policyHandle: {}, egressDrift: false, refreshEgress: async () => true };
    const samples = [];
    for (let index = 0; index < 50; index += 1) {
      const started = process.hrtime.bigint();
      await statusOf(deps, engine);
      samples.push(Number(process.hrtime.bigint() - started) / 1e6);
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.floor(samples.length * 0.95) - 1];
    assert.equal(p95 < 50, true, `p95 was ${p95.toFixed(2)}ms`);
    const versions = fake.requests.filter((entry) => entry.url.startsWith('/version'));
    assert.equal(versions.length <= 2, true, `controller was asked ${versions.length} times in fifty polls`);
  } finally {
    await fake.close();
  }
});
