// Media unlock checks: region and status come from the probed services, the
// fan-out stays bounded, and a dead endpoint degrades to Failed.

import assert from 'node:assert/strict';
import test from 'node:test';
import { checkMediaUnlock, probeNetwork, SITE_NAMES } from '../src/media/unlock.js';

const TRACE = 'https://www.cloudflare.com/cdn-cgi/trace';

function makeFetch(routes, { failHost } = {}) {
  const seen = { inflight: 0, max: 0, calls: 0 };
  const impl = async (url, init) => {
    seen.calls += 1;
    seen.inflight += 1;
    seen.max = Math.max(seen.max, seen.inflight);
    try {
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (failHost && url.includes(failHost)) throw new Error('network down');
      const route = routes[url];
      if (!route) return { status: 404, ok: false, text: async () => '' };
      return { status: route.status ?? 200, ok: (route.status ?? 200) < 400, text: async () => route.body ?? '' };
    } finally {
      seen.inflight -= 1;
    }
  };
  return { impl, seen };
}

test('unlock reports every site with a status', async () => {
  const { impl } = makeFetch({ [TRACE]: { body: 'loc=JP\n' } });
  const items = await checkMediaUnlock({ fetchImpl: impl });
  assert.equal(items.length, SITE_NAMES.length);
  for (const item of items) {
    assert.equal(typeof item.name, 'string');
    assert.ok(['Yes', 'No', 'Limited', 'Originals Only', 'Failed'].includes(item.status), item.status);
  }
});

test('unlock reads the region from the cloudflare trace', async () => {
  const { impl } = makeFetch({
    [TRACE]: { body: 'ip=1.2.3.4\nloc=US\n' },
    'https://chatgpt.com/': { body: 'chatgpt' },
  });
  const items = await checkMediaUnlock({ fetchImpl: impl, only: ['ChatGPT'] });
  assert.equal(items.length, 1);
  assert.equal(items[0].status, 'Yes');
  assert.equal(items[0].region, 'US');
});

test('unlock marks a restricted service as No', async () => {
  const { impl } = makeFetch({
    'https://www.youtube.com/premium?hl=en': { body: 'YouTube Premium is not available in your country' },
  });
  const items = await checkMediaUnlock({ fetchImpl: impl, only: ['YouTube Premium'] });
  assert.equal(items[0].status, 'No');
});

test('unlock distinguishes netflix originals-only from blocked', async () => {
  const originals = makeFetch({
    'https://www.netflix.com/title/81280792': { status: 404 },
    'https://www.netflix.com/title/70143836': { status: 404 },
  });
  const blocked = makeFetch({
    'https://www.netflix.com/title/81280792': { status: 403 },
    'https://www.netflix.com/title/70143836': { status: 200, body: 'x' },
  });
  const open = makeFetch({
    [TRACE]: { body: 'loc=SG\n' },
    'https://www.netflix.com/title/81280792': { status: 200, body: 'x' },
    'https://www.netflix.com/title/70143836': { status: 200, body: 'x' },
  });

  const a = await checkMediaUnlock({ fetchImpl: originals.impl, only: ['Netflix'] });
  const b = await checkMediaUnlock({ fetchImpl: blocked.impl, only: ['Netflix'] });
  const c = await checkMediaUnlock({ fetchImpl: open.impl, only: ['Netflix'] });
  assert.equal(a[0].status, 'Originals Only');
  assert.equal(b[0].status, 'No');
  assert.equal(c[0].status, 'Yes');
  assert.equal(c[0].region, 'SG');
});

test('unlock degrades to Failed when the endpoint is unreachable', async () => {
  const { impl } = makeFetch({}, { failHost: 'claude.ai' });
  const items = await checkMediaUnlock({ fetchImpl: impl, only: ['Claude'] });
  assert.equal(items[0].status, 'Failed');
});

test('unlock keeps the fan-out bounded', async () => {
  const { impl, seen } = makeFetch({ [TRACE]: { body: 'loc=JP\n' } });
  await checkMediaUnlock({ fetchImpl: impl, concurrency: 3 });
  assert.ok(seen.max <= 3, `max inflight was ${seen.max}`);
});

test('network probe reads the exit address from the trace', async () => {
  const { impl } = makeFetch({ [TRACE]: { body: 'ip=203.0.113.9\nloc=HK\ncolo=HKG\nwarp=off\ntls=TLSv1.3\n' } });
  const info = await probeNetwork({ fetchImpl: impl });
  assert.equal(info.ip, '203.0.113.9');
  assert.equal(info.country, 'HK');
  assert.equal(info.colo, 'HKG');
  assert.equal(info.warp, 'off');
});
