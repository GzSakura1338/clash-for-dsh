import { ClashProxyError } from '../../infra/errors.js';
import { redact } from '../../infra/log.js';

export const MAX_BODY_BYTES = 32 * 1024;
export const MAX_ERROR_MESSAGE = 400;

export function writeJson(response, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  response.end(body);
}

export function sendOk(response, data) {
  writeJson(response, 200, { ok: true, data });
}

export function sendError(response, status, code, message, headers = {}) {
  writeJson(response, status, { ok: false, error: { code, message: redact(String(message ?? '')) } }, headers);
}

export function sanitizeData(value) {
  if (value === undefined) return {};
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return { note: 'result is not JSON serializable' };
  }
}
