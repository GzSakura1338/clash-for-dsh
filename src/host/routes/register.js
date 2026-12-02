import { errorCode } from '../../infra/errors.js';
import { ROUTES } from './table.js';
import { pathMatcher } from './handlers/shared.js';
import { statusForCode } from './codes.js';
import { sendOk, sendError, sanitizeData, MAX_BODY_BYTES } from './http.js';
import { readJsonBody, withTimeout } from './body.js';
import { allowedAuthorities } from './gate.js';
import { sameOrigin, requestRejection, gateCode } from './admission.js';

export const API_PREFIX = '/dsh-clash-proxy/api';

const ENTRIES = ROUTES.map((route) => ({ ...route, matcher: pathMatcher(route.path) }));

export function relativePath(pathname) {
  if (pathname === API_PREFIX) return '';
  if (pathname.startsWith(`${API_PREFIX}/`)) return pathname.slice(API_PREFIX.length + 1).replace(/\/+$/, '');
  return null;
}

function matchRoute(relative, method) {
  const candidates = [];
  for (const entry of ENTRIES) {
    const found = entry.matcher.regex.exec(relative);
    if (!found) continue;
    const params = {};
    for (const name of entry.matcher.names) params[name] = decodeURIComponent(found.groups[name]);
    candidates.push({ entry, params });
  }
  const matched = candidates.find(({ entry }) => entry.method === method);
  return { matched, candidates };
}

function hostSeams(ctx) {
  const get = (key) => {
    try {
      return typeof ctx?.get === 'function' ? ctx.get(key) : undefined;
    } catch {
      return undefined;
    }
  };
  return { connection: get('connection'), webServer: get('webServer') ?? ctx?.webServer };
}

export async function handleApiRequest(request, response, state) {
  try {
    const { service } = state;
    const { connection, webServer } = hostSeams(state.ctx);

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

    const { matched, candidates } = matchRoute(relative, method);
    if (candidates.length === 0) {
      sendError(response, 404, 'E_NOT_FOUND', `Unknown API endpoint: /${relative}`);
      return;
    }
    if (!matched) {
      sendError(response, 405, 'E_METHOD', `Method ${method} is not allowed for /${relative}`, {
        allow: candidates.map(({ entry }) => entry.method).join(', '),
      });
      return;
    }

    const { entry, params } = matched;
    if (entry.write === true && !sameOrigin(request, allowedAuthorities(webServer, connection))) {
      sendError(response, 403, 'E_SAME_ORIGIN', 'cross-origin writes are not allowed');
      return;
    }

    let body;
    if (entry.write === true || method !== 'GET') body = await readJsonBody(request, MAX_BODY_BYTES);
    const data = await withTimeout(() => entry.handler({ service, body, params, url: target, request }), entry.timeoutMs);
    sendOk(response, sanitizeData(data));
  } catch (error) {
    if (!response.writableEnded && !response.headersSent) {
      const code = errorCode(error);
      sendError(response, statusForCode(code), code, error?.message ?? String(error));
    }
  }
}

export function registerRoutes(ctx, options = {}) {
  const webServer = ctx?.webServer ?? (typeof ctx?.get === 'function' ? ctx.get('webServer') : undefined);
  const service = options.service;
  if (!webServer || typeof webServer.register !== 'function' || !service) return () => {};
  const disposer = webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler: (request, response) => handleApiRequest(request, response, { ctx, service }),
  });
  return typeof disposer === 'function' ? disposer : () => {};
}
