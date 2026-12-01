import { ClashProxyError } from '../../infra/errors.js';
import { MAX_BODY_BYTES } from './http.js';

export function parseLines(url, fallback = 200) {
  const raw = url?.searchParams?.get('lines');
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function requireString(value, field, code = 'E_CONFIG_VALUE', { trim = true } = {}) {
  if (typeof value !== 'string' || value.trim() === '') throw new ClashProxyError(code, `"${field}" is required`);
  return trim ? value.trim() : value;
}

export async function readRawBody(request, limit = MAX_BODY_BYTES) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > limit) throw new ClashProxyError('E_BODY_TOO_LARGE', `request body exceeds ${limit} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function readJsonBody(request, limit = MAX_BODY_BYTES) {
  const text = await readRawBody(request, limit);
  if (!text.trim()) return {};
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ClashProxyError('E_BAD_JSON', 'request body is not valid JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ClashProxyError('E_BAD_JSON', 'request body must be a JSON object');
  }
  return parsed;
}

export function withTimeout(factory, timeoutMs) {
  if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return Promise.resolve().then(factory);
  }
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new ClashProxyError('E_TIMEOUT', `request timed out after ${timeoutMs} ms`)), timeoutMs);
    timer.unref?.();
  });
  return Promise.race([Promise.resolve().then(factory), timeout]).finally(() => clearTimeout(timer));
}
