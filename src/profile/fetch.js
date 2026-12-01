import fs from 'node:fs/promises';
import { ClashProxyError } from '../infra/errors.js';
import { readJson, writeAtomic, writeJson } from '../infra/fs-atomic.js';
import { redactUrl } from '../infra/log.js';

export async function fetchSubscription({
  url,
  userAgent = '',
  timeoutMs = 15000,
  maxBytes = 16 * 1024 * 1024,
  cachePath,
  metaPath,
  reuseMs = 300000,
  fetchImpl = fetch,
} = {}) {
  const cached = await readCache(cachePath, metaPath);
  if (cached && reuseMs > 0 && Date.now() - cached.fetchTime < reuseMs) {
    const text = await fs.readFile(cachePath, 'utf8');
    return { text, bytes: text.length, fetchedAt: cached.fetchTime, reused: true, userInfo: cached.userInfo };
  }

  const headers = { 'accept': 'text/yaml, application/yaml, text/plain, */*' };
  // Clash Verge reads the same header; it feeds the profile usage card.

  if (userAgent) headers['user-agent'] = userAgent;

  let response;
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    response = await fetchImpl(url, { headers, signal, redirect: 'follow' });
  } catch (err) {
    throw new ClashProxyError('E_SUBSCRIPTION_FETCH', `subscription request failed: ${redactUrl(url)}`, err);
  }
  if (!response.ok) {
    throw new ClashProxyError('E_SUBSCRIPTION_FETCH', `subscription responded ${response.status}: ${redactUrl(url)}`);
  }
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > maxBytes) {
    throw new ClashProxyError('E_SUBSCRIPTION_FETCH', `subscription exceeds ${maxBytes} bytes`);
  }
  const text = await response.text();
  if (text.length > maxBytes) {
    throw new ClashProxyError('E_SUBSCRIPTION_FETCH', `subscription exceeds ${maxBytes} bytes`);
  }
  const userInfo = parseUserInfo(response.headers.get('subscription-userinfo'));
  const fetchTime = Date.now();
  if (cachePath) {
    await writeAtomic(cachePath, text);
    if (metaPath) await writeJson(metaPath, { fetchTime, bytes: text.length, etag: response.headers.get('etag') || '', userInfo });
  }
  return { text, bytes: text.length, fetchedAt: fetchTime, reused: false, userInfo };
}

function parseUserInfo(value) {
  if (!value) return undefined;
  const out = {};
  for (const part of String(value).split(';')) {
    const at = part.indexOf('=');
    if (at < 0) continue;
    const key = part.slice(0, at).trim();
    const raw = part.slice(at + 1).trim();
    const num = Number(raw);
    if (!key || !isFinite(num)) continue;
    out[key] = num;
  }
  return Object.keys(out).length ? out : undefined;
}

async function readCache(cachePath, metaPath) {
  if (!cachePath || !metaPath) return undefined;
  try {
    const meta = await readJson(metaPath);
    if (!meta || typeof meta.fetchTime !== 'number') return undefined;
    await fs.access(cachePath);
    return meta;
  } catch {
    return undefined;
  }
}
