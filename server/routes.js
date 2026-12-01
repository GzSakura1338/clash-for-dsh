/**
 * Same-origin HTTP API for the DSH Clash proxy panel.
 *
 * Mounted on the host web server as a prefix route:
 *   GET/POST /dsh-clash-proxy/api/<endpoint>
 *
 * Security contract (DESIGN §13.3):
 * - request gate: HostConnectionService.requestRejection(request) on rc.5+
 *   (fallback: connection.admit(admissionFacts(request)) for 0.2.3+),
 * - mutating (POST) requests must be same-origin (Origin/Host + trusted
 *   authorities, Sec-Fetch-Site guard),
 * - JSON bodies are capped at 32 KiB,
 * - every response is cache-control: no-store, no CORS headers,
 * - unified envelope: {ok:true,data} / {ok:false,error:{code,message}},
 * - secrets never leave the host (service returns sanitized data).
 *
 * The route handler owns the full response lifecycle; exceptions are mapped
 * to the envelope instead of letting the web server answer a bare 400.
 */
import { ClashProxyError, errorCode } from '../lib/errors.js';

const API_PREFIX = '/dsh-clash-proxy/api';
const MAX_BODY_BYTES = 32 * 1024;
const MAX_ERROR_MESSAGE = 400;

const ERROR_STATUS = {
  E_AUTH: 401,
  E_UNTRUSTED: 403,
  E_NOT_FOUND: 404,
  E_METHOD: 405,
  E_BODY_TOO_LARGE: 413,
  E_BAD_JSON: 400,
  E_CONFIG_FIELD: 400,
  E_CONFIG_VALUE: 400,
  E_CONFIG: 400,
  E_SUBSCRIPTION_URL: 400,
  E_SUBSCRIPTION_MISSING: 400,
  E_PROFILE_PATH: 400,
  E_MODE: 400,
  E_STATE: 409,
  E_NOT_RUNNING: 409,
  E_CONFIG_EDITOR: 409,
  E_NO_PROFILE: 409,
  E_DISPOSED: 503,
  E_SERVICE_UNAVAILABLE: 503,
  E_TIMEOUT: 504,
  E_CONTROLLER_TIMEOUT: 504,
  E_TEST_FAILED: 502,
  E_CONTROLLER_HTTP: 502,
  E_INTERNAL: 500,
};

function statusForCode(code, fallback = 500) {
  return ERROR_STATUS[code] ?? fallback;
}

function redactText(value) {
  let text = String(value ?? '');
  text = text.replace(/Bearer\s+[^\s,;"']+/gi, 'Bearer <redacted>');
  text = text.replace(/(secret|password|token)(\s*[:=]\s*["']?)[^\s,;"'}]+/gi, '$1$2<redacted>');
  if (text.length > MAX_ERROR_MESSAGE) text = `${text.slice(0, MAX_ERROR_MESSAGE)}…`;
  return text;
}

function writeJson(response, status, payload, extraHeaders = {}) {
  if (response.writableEnded || response.headersSent) {
    if (!response.writableEnded) {
      try {
        response.end();
      } catch {
        /* ignore */
      }
    }
    return;
  }
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

function sendOk(response, data, status = 200) {
  writeJson(response, status, { ok: true, data });
}

function sendError(response, status, code, message, extraHeaders = {}) {
  writeJson(response, status, { ok: false, error: { code, message: redactText(message ?? code) } }, extraHeaders);
}

/* ------------------------------------------------------------------------- */
/* request body helpers                                                       */
/* ------------------------------------------------------------------------- */

async function readRawBody(request, maxBytes) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      throw new ClashProxyError('E_BODY_TOO_LARGE', `request body exceeds ${maxBytes} bytes`);
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const raw = await readRawBody(request, maxBytes);
  const text = raw.toString('utf8').trim();
  if (text === '') return {};
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ClashProxyError('E_BAD_JSON', 'request body is not valid JSON');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ClashProxyError('E_BAD_JSON', 'request body must be a JSON object');
  }
  return parsed;
}

/* ------------------------------------------------------------------------- */
/* origin / authority helpers (mirrors the host policy of dshmarket http.js)   */
/* ------------------------------------------------------------------------- */

function hostnamePart(authority) {
  const value = String(authority ?? '').toLowerCase();
  if (value.startsWith('[')) {
    const end = value.indexOf(']');
    return end > 0 ? value.slice(0, end + 1) : value;
  }
  return value.split(':')[0];
}

function loopbackAuthority(authority) {
  const hostname = hostnamePart(authority);
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
}

function parseAuthority(value) {
  if (typeof value !== 'string' || value === '') return null;
  let url;
  try {
    url = new URL(`http://${value}`);
  } catch {
    return null;
  }
  // Canonical form check: reject userinfo, paths, queries and uppercase hosts.
  if (urlusernameSafe(url) === false) return null;
  const hostname = url.hostname.toLowerCase();
  const canonical = url.port === '' ? hostname : `${hostname}:${url.port}`;
  if (canonical !== value.toLowerCase()) return null;
  return { hostname, port: url.port, host: canonical };
}

function urlusernameSafe(url) {
  return url.username === '' && url.password === '' && url.pathname === '/' && url.search === '';
}

function authorityMatches(host, entry) {
  const parsed = parseAuthority(host);
  const known = parseAuthority(entry);
  if (!parsed || !known) return false;
  if (known.port === '') return parsed.hostname === known.hostname;
  return parsed.host === known.host;
}

/** Canonicalize an authority for comparison (bracket bare IPv6 literals). */
function normalizeAuthority(value) {
  const text = String(value ?? '').toLowerCase();
  if (text === '' || text.startsWith('[')) return text;
  // A bare IPv6 literal ("::1") is not parseable by URL; the host header and
  // trusted-host entries use the bracketed form.
  if (text.includes(':') && text.includes('.') === false && text.split(':').length > 2) {
    return `[${text}]`;
  }
  return text;
}

function allowedAuthorities(webServer, connection) {
  const list = [];
  const trustedHosts = connection?.trustedHosts;
  if (Array.isArray(trustedHosts)) {
    for (const entry of trustedHosts) {
      if (typeof entry === 'string' && entry !== '') list.push(normalizeAuthority(entry));
    }
  }
  const bindHost = typeof webServer?.host === 'string' ? normalizeAuthority(webServer.host) : '';
  if (bindHost !== '' && bindHost !== '0.0.0.0' && bindHost !== '::' && bindHost !== '[::]' && bindHost !== '*') {
    list.push(bindHost);
  }
  return list;
}

function sameOrigin(request, trustedHosts) {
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

/* ------------------------------------------------------------------------- */
/* connection admission                                                       */
/* ------------------------------------------------------------------------- */

function admissionFacts(request) {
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

function normalizeRejection(value) {
  if (value === undefined || value === null) return undefined;
  if (value === false) return 403;
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'object') {
    if (typeof value.rejection === 'number') return value.rejection;
    // rc.5 admit() answers {peer} on success; any non-rejection object admits.
    return undefined;
  }
  return 403;
}

async function requestRejection(connection, request) {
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

function gateCode(status) {
  if (status === 401) return 'E_AUTH';
  if (status === 503) return 'E_SERVICE_UNAVAILABLE';
  return 'E_UNTRUSTED';
}

/* ------------------------------------------------------------------------- */
/* route handlers                                                             */
/* ------------------------------------------------------------------------- */

function parseLines(url, fallback = 200) {
  const raw = url.searchParams.get('lines');
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

function requireString(value, field, code = 'E_CONFIG_VALUE') {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ClashProxyError(code, `"${field}" is required`);
  }
  return value.trim();
}

const ROUTES = [
  // status & lifecycle
  { method: 'GET', path: 'status', timeoutMs: 15000, handler: ({ service }) => service.status() },
  {
    method: 'POST',
    path: 'start',
    write: true,
    timeoutMs: 180000,
    handler: ({ service }) => service.start(),
  },
  { method: 'POST', path: 'stop', write: true, timeoutMs: 30000, handler: ({ service }) => service.stop() },
  {
    method: 'POST',
    path: 'restart',
    write: true,
    timeoutMs: 180000,
    handler: ({ service }) => service.restart(),
  },

  // configuration
  { method: 'GET', path: 'config', timeoutMs: 15000, handler: ({ service }) => service.getConfig() },
  {
    method: 'POST',
    path: 'config',
    write: true,
    timeoutMs: 30000,
    handler: ({ service, body }) => service.updateConfig(body),
  },

  // subscription
  {
    method: 'GET',
    path: 'subscription',
    timeoutMs: 15000,
    handler: ({ service }) => service.getSubscriptionSummary(),
  },
  {
    method: 'POST',
    path: 'subscription',
    write: true,
    timeoutMs: 15000,
    handler: ({ service, body }) => service.setSubscription(requireString(body.url, 'url', 'E_SUBSCRIPTION_URL')),
  },
  {
    method: 'POST',
    path: 'subscription/refresh',
    write: true,
    timeoutMs: 120000,
    handler: ({ service }) => service.refreshSubscription(),
  },

  // proxies / nodes
  { method: 'GET', path: 'proxies', timeoutMs: 30000, handler: ({ service }) => service.getProxies() },
  {
    method: 'POST',
    path: 'proxies/select',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => {
      const group = requireString(body.group, 'group');
      const node = requireString(body.node, 'node');
      return service.selectNode(group, node);
    },
  },
  {
    method: 'POST',
    path: 'proxies/delay',
    write: true,
    timeoutMs: 30000,
    handler: ({ service, body }) => {
      let nodes = body.nodes;
      if (nodes === undefined || nodes === null) nodes = [];
      else if (typeof nodes === 'string') nodes = [nodes];
      else if (!Array.isArray(nodes) || nodes.some((node) => typeof node !== 'string')) {
        throw new ClashProxyError('E_CONFIG_VALUE', '"nodes" must be an array of node names');
      }
      const group = typeof body.group === 'string' && body.group.trim() !== '' ? body.group.trim() : undefined;
      return service.delayNodes(nodes, group);
    },
  },

  // traffic / connections
  { method: 'GET', path: 'traffic', timeoutMs: 15000, handler: ({ service }) => service.getTraffic() },
  { method: 'GET', path: 'connections', timeoutMs: 20000, handler: ({ service }) => service.getConnections() },
  {
    method: 'POST',
    path: 'connections/close',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => {
      const id = body === undefined || body === null ? undefined : body.id;
      if (id !== undefined && id !== null && typeof id !== 'string') {
        throw new ClashProxyError('E_CONFIG_VALUE', '"id" must be a string when present');
      }
      return service.closeConnections(typeof id === 'string' && id.trim() !== '' ? id.trim() : undefined);
    },
  },

  // rules / mode
  { method: 'GET', path: 'rules', timeoutMs: 30000, handler: ({ service }) => service.getRules() },
  {
    method: 'POST',
    path: 'rules/mode',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => service.setMode(requireString(body.mode, 'mode', 'E_MODE')),
  },

  // diagnostics
  {
    method: 'GET',
    path: 'logs',
    timeoutMs: 10000,
    handler: ({ service, url }) => service.getLogs(parseLines(url)),
  },
  {
    method: 'POST',
    path: 'test',
    write: true,
    timeoutMs: 40000,
    handler: async ({ service, body }) => {
      if (typeof body.group === 'string' && body.group.trim() !== '' && typeof body.node === 'string' && body.node.trim() !== '') {
        await service.selectNode(body.group.trim(), body.node.trim());
      }
      return service.testProxy();
    },
  },
  {
    method: 'GET',
    path: 'diagnose',
    timeoutMs: 30000,
    handler: ({ service, url }) => service.diagnose(parseLines(url, 200)),
  },
];

const ROUTES_BY_PATH = new Map();
for (const route of ROUTES) {
  const list = ROUTES_BY_PATH.get(route.path) ?? [];
  list.push(route);
  ROUTES_BY_PATH.set(route.path, list);
}

/* ------------------------------------------------------------------------- */
/* dispatch                                                                   */
/* ------------------------------------------------------------------------- */

function relativePath(pathname) {
  if (pathname === API_PREFIX) return '';
  if (pathname.startsWith(`${API_PREFIX}/`)) return pathname.slice(API_PREFIX.length + 1).replace(/\/+$/, '');
  return null;
}

function withTimeout(factory, timeoutMs) {
  if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return Promise.resolve().then(factory);
  }
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ClashProxyError('E_TIMEOUT', `request timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });
  return Promise.race([Promise.resolve().then(factory), timeout]).finally(() => clearTimeout(timer));
}

async function dispatchRoute(route, request, service, url) {
  let body;
  if (route.write === true || (request.method ?? 'GET').toUpperCase() !== 'GET') {
    body = await readJsonBody(request, MAX_BODY_BYTES);
  }
  return withTimeout(() => route.handler({ service, body, url, request }), route.timeoutMs);
}

async function handleApiRequest(request, response, state) {
  try {
    const service = state.service;
    const ctx = state.ctx;
    let connection;
    try {
      connection = typeof ctx?.get === 'function' ? ctx.get('connection') : undefined;
    } catch {
      connection = undefined;
    }
    let webServer;
    try {
      webServer = typeof ctx?.get === 'function' ? ctx.get('webServer') : undefined;
    } catch {
      webServer = undefined;
    }
    webServer = webServer ?? ctx?.webServer;

    const rejection = await requestRejection(connection, request);
    if (rejection !== undefined) {
      sendError(response, rejection, gateCode(rejection), rejection === 401 ? 'authentication required' : 'request rejected by host policy');
      return;
    }

    const target = new URL(request.url ?? '/', 'http://localhost');
    const relative = relativePath(target.pathname);
    if (relative === null || relative === '') {
      sendError(response, 404, 'E_NOT_FOUND', 'Unknown API endpoint');
      return;
    }

    const method = (request.method ?? 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      sendError(response, 405, 'E_METHOD', 'OPTIONS requests are not supported');
      return;
    }

    const candidates = ROUTES_BY_PATH.get(relative);
    if (candidates === undefined) {
      sendError(response, 404, 'E_NOT_FOUND', `Unknown API endpoint: /${relative}`);
      return;
    }
    const route = candidates.find((candidate) => candidate.method === method);
    if (route === undefined) {
      sendError(response, 405, 'E_METHOD', `Method ${method} is not allowed for /${relative}`, {
        allow: candidates.map((candidate) => candidate.method).join(', '),
      });
      return;
    }

    if (route.write === true) {
      const trustedHosts = allowedAuthorities(webServer, connection);
      if (!sameOrigin(request, trustedHosts)) {
        sendError(response, 403, 'E_UNTRUSTED', 'cross-origin writes are not allowed');
        return;
      }
    }

    const data = await dispatchRoute(route, request, service, target);
    sendOk(response, sanitizeData(data));
  } catch (error) {
    if (!response.writableEnded && !response.headersSent) {
      const code = errorCode(error);
      sendError(response, statusForCode(code), code, error?.message ?? String(error));
    }
  }
}

/** Deep-copy the payload one level into plain JSON-safe data (Dates -> ISO). */
function sanitizeData(value) {
  if (value === undefined) return {};
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return { note: 'result is not JSON serializable' };
  }
}

/**
 * Register the API prefix route on the host web server.
 *
 * @param {import('cordis').Context} ctx web-profile context with webServer/connection
 * @param {{service: import('../lib/service.js').ClashProxyService}} options
 * @returns {() => void} exact disposer produced by webServer.register
 */
export function registerRoutes(ctx, options = {}) {
  // Resolve the seam through ctx.get() as a fallback so a partially built
  // context degrades to "no API" instead of aborting plugin activation.
  const webServer = ctx?.webServer ?? (typeof ctx?.get === 'function' ? ctx.get('webServer') : undefined);
  if (!webServer || typeof webServer.register !== 'function') {
    return () => {};
  }
  const service = options.service;
  if (service === undefined || service === null) {
    return () => {};
  }
  const handler = (request, response) => handleApiRequest(request, response, { ctx, service });
  const disposer = webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler,
  });
  return typeof disposer === 'function' ? disposer : () => {};
}

export const __testing = {
  API_PREFIX,
  MAX_BODY_BYTES,
  ROUTES,
  relativePath,
  sameOrigin,
  loopbackAuthority,
  parseAuthority,
  authorityMatches,
  allowedAuthorities,
  readJsonBody,
  admissionFacts,
  sanitizeData,
};
