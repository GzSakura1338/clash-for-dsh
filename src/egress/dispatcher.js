const PROXY_ENV = ['http_proxy', 'HTTP_PROXY', 'https_proxy', 'HTTPS_PROXY', 'all_proxy', 'ALL_PROXY', 'no_proxy', 'NO_PROXY'];

export function captureDispatcher() {
  const env = {};
  for (const name of PROXY_ENV) env[name] = process.env[name];
  return Object.freeze({ env, fetch: globalThis.fetch });
}

export function restoreDispatcher(handle) {
  if (!handle) return false;
  for (const name of PROXY_ENV) {
    const value = handle.env?.[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  if (typeof handle.fetch === 'function') globalThis.fetch = handle.fetch;
  return true;
}
