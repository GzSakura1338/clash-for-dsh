// Media unlock checks, modelled on Clash Verge's media-unlock crate: several
// services are probed through the active egress and reported as Yes / No /
// Failed with the country the service answered from.

const TIMEOUT_MS = 15000;
const CONCURRENCY = 4;
const TRACE_URL = 'https://www.cloudflare.com/cdn-cgi/trace';

export const SITE_NAMES = [
  'Bilibili China',
  'Bilibili HK/MC/TW',
  'ChatGPT',
  'Claude',
  'Gemini',
  'YouTube Premium',
  'Bahamut Anime',
  'Netflix',
  'Disney+',
  'Prime Video',
  'Spotify',
  'TikTok',
];

const RESTRICTED = [
  'not available in your country',
  'not available in your region',
  'isn\'t available in your',
  'unavailable in your region',
];

export async function checkMediaUnlock({ fetchImpl = fetch, only, timeoutMs = TIMEOUT_MS, concurrency = CONCURRENCY } = {}) {
  const wanted = Array.isArray(only) && only.length ? SITE_NAMES.filter((name) => only.includes(name)) : SITE_NAMES;
  const results = [];
  let cursor = 0;

  async function worker() {
    while (cursor < wanted.length) {
      const index = cursor;
      cursor += 1;
      const name = wanted[index];
      results[index] = await checkOne(name, { fetchImpl, timeoutMs });
    }
  }

  const workers = [];
  for (let i = 0; i < Math.min(concurrency, wanted.length); i += 1) workers.push(worker());
  await Promise.all(workers);
  return results.filter(Boolean);
}

async function checkOne(name, options) {
  const check = CHECKS[name];
  if (!check) return item(name, 'Failed');
  try {
    const result = await check(options);
    return { name, status: result.status, region: result.region || '', elapsedMs: 0 };
  } catch {
    return item(name, 'Failed');
  }
}

function item(name, status) {
  return { name, status, region: '', elapsedMs: 0 };
}

async function trace(options) {
  try {
    const response = await textOf(TRACE_URL, options);
    const match = /loc=([A-Za-z0-9]{2})/.exec(response.body || '');
    return match ? match[1].toUpperCase() : '';
  } catch {
    return '';
  }
}

export async function probeNetwork({ fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const response = await textOf(TRACE_URL, { fetchImpl, timeoutMs });
  const fields = {};
  for (const line of String(response.body || '').split('\n')) {
    const at = line.indexOf('=');
    if (at > 0) fields[line.slice(0, at)] = line.slice(at + 1).trim();
  }
  if (!fields.ip) throw new Error('trace response has no ip');
  return {
    ip: fields.ip,
    country: fields.loc || '',
    colo: fields.colo || '',
    warp: fields.warp || '',
    tls: fields.tls || '',
  };
}

async function textOf(url, { fetchImpl, timeoutMs }) {
  const response = await fetchImpl(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; clash-for-dsh/1.0)', 'accept-language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
  });
  const body = await response.text();
  return { status: response.status, body };
}

async function probe(url, accept, options) {
  const response = await textOf(url, options);
  const body = (response.body || '').toLowerCase();
  if (RESTRICTED.some((marker) => body.includes(marker))) return 'No';
  if (response.status >= 200 && response.status < 400 && (!accept || accept(body, response.status))) return 'Yes';
  return response.status >= 400 ? 'Failed' : 'No';
}

const CHECKS = {
  'Bilibili China': async (options) => {
    const status = await probe('https://www.bilibili.com/', (body) => body.includes('bilibili'), options);
    const region = status === 'Yes' ? await trace(options) : '';
    return { status: region && region !== 'CN' ? 'Limited' : status, region };
  },
  'Bilibili HK/MC/TW': async (options) => {
    const status = await probe('https://api.bilibili.com/pgc/player/web/playurl?avid=1&cid=1', null, options);
    const region = await trace(options);
    return { status: ['HK', 'MO', 'TW'].includes(region) ? status : 'No', region };
  },
  ChatGPT: async (options) => {
    const status = await probe('https://chatgpt.com/', (body) => !body.includes('unavailable'), options);
    return { status, region: await trace(options) };
  },
  Claude: async (options) => ({ status: await probe('https://claude.ai/', null, options), region: await trace(options) }),
  Gemini: async (options) => ({ status: await probe('https://gemini.google.com/app', null, options), region: await trace(options) }),
  'YouTube Premium': async (options) => {
    const response = await textOf('https://www.youtube.com/premium?hl=en', options);
    const body = (response.body || '').toLowerCase();
    const region = /"gl":"([a-z]{2})"/.exec(body);
    const restricted = RESTRICTED.some((marker) => body.includes(marker));
    const ok = !restricted && (body.includes('youtube premium') || body.includes('ad-free'));
    return { status: ok ? 'Yes' : restricted ? 'No' : 'Failed', region: region ? region[1].toUpperCase() : '' };
  },
  'Bahamut Anime': async (options) => ({ status: await probe('https://ani.gamer.com.tw/', null, options), region: await trace(options) }),
  Netflix: async (options) => {
    const first = await statusOf('https://www.netflix.com/title/81280792', options);
    const second = await statusOf('https://www.netflix.com/title/70143836', options);
    if (first === 404 && second === 404) return { status: 'Originals Only', region: '' };
    if (first === 403 || second === 403) return { status: 'No', region: '' };
    if (first === 200 || second === 200) return { status: 'Yes', region: await trace(options) };
    return { status: 'Failed', region: '' };
  },
  'Disney+': async (options) => ({ status: await probe('https://www.disneyplus.com/', null, options), region: await trace(options) }),
  'Prime Video': async (options) => ({ status: await probe('https://www.primevideo.com/', null, options), region: await trace(options) }),
  Spotify: async (options) => ({ status: await probe('https://open.spotify.com/', null, options), region: await trace(options) }),
  TikTok: async (options) => ({ status: await probe('https://www.tiktok.com/', null, options), region: await trace(options) }),
};

async function statusOf(url, { fetchImpl, timeoutMs }) {
  try {
    const response = await fetchImpl(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; clash-for-dsh/1.0)' },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'follow',
    });
    return response.status;
  } catch {
    return 0;
  }
}
