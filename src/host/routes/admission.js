import { loopbackAuthority, parseAuthority, authorityMatches } from './gate.js';

export function sameOrigin(request, trustedHosts = []) {
  const host = request.headers?.host;
  if (host !== undefined && host !== '' && !loopbackAuthority(host) && !trustedHosts.some((entry) => authorityMatches(host, entry))) {
    return false;
  }
  if (request.headers?.['sec-fetch-site'] === 'cross-site') return false;
  const origin = request.headers?.origin;
  if (origin === undefined) return true;
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  if (originUrl.host === host) return true;
  if (originUrl.port === '' && host !== undefined && loopbackAuthority(host)) {
    const parsed = parseAuthority(host);
    if (parsed && parsed.hostname === originUrl.hostname) return true;
  }
  return false;
}

export function admissionFacts(request) {
  const scheme = request.socket?.encrypted === true ? 'https' : 'http';
  const host = request.headers?.host ?? 'localhost';
  let url;
  try {
    url = new URL(request.url ?? '/', `${scheme}://${host}`).href;
  } catch {
    url = `${scheme}://${host}/`;
  }
  return {
    method: request.method ?? 'GET',
    headers: request.headers ?? {},
    socket: request.socket,
    url,
  };
}

export function normalizeRejection(value) {
  if (value === undefined || value === null) return undefined;
  if (value === false) return 403;
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'object') {
    if (typeof value.rejection === 'number') return value.rejection;
    return undefined;
  }
  return 403;
}

export async function requestRejection(connection, request) {
  if (!connection) return undefined;
  if (typeof connection.requestRejection === 'function') {
    try {
      return normalizeRejection(await connection.requestRejection(request));
    } catch {
      return 403;
    }
  }
  if (typeof connection.admit === 'function') {
    try {
      return normalizeRejection(await connection.admit(admissionFacts(request)));
    } catch {
      return 403;
    }
  }
  return undefined;
}

export function gateCode(status) {
  if (status === 401) return 'E_AUTH';
  if (status === 503) return 'E_SERVICE_UNAVAILABLE';
  return 'E_UNTRUSTED';
}
