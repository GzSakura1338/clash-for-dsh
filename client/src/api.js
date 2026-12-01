export const API_BASE = '/dsh-clash-proxy/api';

async function request(path, method, body) {
  const init = {
    method,
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
  };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(API_BASE + path, init);
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!payload || typeof payload !== 'object') {
    throw Object.assign(new Error(`HTTP ${response.status}`), { code: 'E_INTERNAL' });
  }
  if (payload.ok === false) {
    const error = payload.error || {};
    throw Object.assign(new Error(error.message || error.code || 'request failed'), { code: error.code || 'E_INTERNAL' });
  }
  return payload.data;
}

export function get(path) {
  return request(path, 'GET');
}

export function post(path, body) {
  return request(path, 'POST', body === undefined ? {} : body);
}

export function put(path, body) {
  return request(path, 'PUT', body);
}

export function del(path) {
  return request(path, 'DELETE');
}
