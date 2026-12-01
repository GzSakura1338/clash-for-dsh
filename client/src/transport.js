// transport.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { API_BASE } from './core.js';
import { isObject, nonEmptyString } from './guards.js';
export function failure(code, message, unavailable) {
  return {
    ok: false,
    error: { code: code, message: message },
    unavailable: unavailable === true
  };
}

export function apiRequest(path, options) {
  var init = options || {};
  var requestInit = {
    method: init.method || 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'content-type': 'application/json' }
  };
  if (init.body !== undefined) requestInit.body = JSON.stringify(init.body);
  return fetch(API_BASE + path, requestInit).then(function (response) {
    return response.text().then(function (text) {
      var body = null;
      if (text) {
        try { body = JSON.parse(text); } catch (parseError) { body = null; }
      }
      if (isObject(body) && body.ok === true) return { ok: true, data: body.data };
      if (isObject(body) && body.ok === false) {
        var payload = isObject(body.error) ? body.error : {};
        var unavailable = response.status === 404 || response.status === 405 || response.status === 501;
        return failure(
          nonEmptyString(payload.code) || ('E_HTTP_' + response.status),
          nonEmptyString(payload.message) || nonEmptyString(response.statusText) || ('HTTP ' + response.status),
          unavailable
        );
      }
      if (response.status === 404 || response.status === 405 || response.status === 501) {
        return failure('E_HTTP_' + response.status, nonEmptyString(response.statusText) || ('HTTP ' + response.status), true);
      }
      if (response.ok) return { ok: true, data: body };
      return failure('E_HTTP_' + response.status, nonEmptyString(response.statusText) || ('HTTP ' + response.status), false);
    });
  }).catch(function (networkError) {
    var message = networkError && networkError.message ? String(networkError.message) : 'network error';
    return failure('E_NETWORK', message, true);
  });
}

export function apiGet(path) {
  return apiRequest(path);
}

export function apiPost(path, body) {
  return apiRequest(path, { method: 'POST', body: body === undefined ? {} : body });
}

// ------------------------------------------------------------- hooks
