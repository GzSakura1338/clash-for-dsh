import assert from 'node:assert/strict';
import test from 'node:test';
import { expectation, matches, staleError } from '../src/egress/expectation.js';
import { captureDispatcher, restoreDispatcher } from '../src/egress/dispatcher.js';
import { installPolicy, restorePolicy } from '../src/egress/policy.js';

async function proxyAvailable() {
  try {
    const mod = await import('@deepseek-ai/dsh-http-proxy');
    return typeof mod.installProxyFromEnvironment === 'function';
  } catch {
    return false;
  }
}

test('expectation compares mode, generation and ports', () => {
  const expected = expectation({ mode: 'mihomo', generation: 3, ports: { mixed: 7897, controller: 9097 } });
  assert.equal(Object.isFrozen(expected), true);
  assert.equal(matches({ ...expected }, expected), true);
  assert.equal(matches({ ...expected, generation: 4 }, expected), false);
  assert.equal(matches({ ...expected, mixed: 0 }, expected), false);
  assert.equal(matches(null, expected), false);
  const stale = staleError(expected, { ...expected, controller: 1 });
  assert.equal(stale.code, 'E_EGRESS_EXPECTATION');
  assert.match(stale.message, /expected mihomo#3/);
});

test('dispatcher captures and restores the proxy environment', () => {
  const handle = captureDispatcher();
  const before = process.env.http_proxy;
  assert.equal(typeof handle.fetch, 'function');
  process.env.http_proxy = 'http://127.0.0.1:9';
  assert.equal(restoreDispatcher(handle), true);
  if (before === undefined) assert.equal(process.env.http_proxy, undefined);
  else assert.equal(process.env.http_proxy, before);
  assert.equal(restoreDispatcher(null), false);
});

test('installPolicy refuses an empty proxy url', async () => {
  await assert.rejects(() => installPolicy({ proxyUrl: '' }), (err) => err.code === 'E_POLICY_INSTALL');
});

test('installPolicy installs and restores a loopback policy', async (context) => {
  if (!(await proxyAvailable())) {
    context.skip('dsh-http-proxy is not installed in this profile');
    return;
  }
  const before = captureDispatcher();
  const handle = await installPolicy({ proxyUrl: 'http://127.0.0.1:1/', noProxyExtra: ['example.test'] });
  try {
    assert.equal(handle.proxyUrl, 'http://127.0.0.1:1');
    assert.equal(handle.previous.env.http_proxy, before.env.http_proxy);
    assert.equal(typeof handle.dispose, 'function');
  } finally {
    await restorePolicy(handle);
  }
  assert.equal(process.env.http_proxy, before.env.http_proxy);
  assert.equal(await restorePolicy(null), false);
});
