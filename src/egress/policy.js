import { ClashProxyError } from '../infra/errors.js';
import { redactUrl } from '../infra/log.js';
import { captureDispatcher, restoreDispatcher } from './dispatcher.js';

const PROXY_PACKAGE = '@deepseek-ai/dsh-http-proxy';
const LOOPBACK = Object.freeze(['localhost', '127.0.0.1', '::1', '[::1]']);
const PROXY_ENV = Object.freeze(['http_proxy', 'HTTP_PROXY', 'https_proxy', 'HTTPS_PROXY', 'all_proxy', 'ALL_PROXY']);
const NO_PROXY_ENV = Object.freeze(['no_proxy', 'NO_PROXY']);

export async function installPolicy({ proxyUrl, noProxyExtra = [], log } = {}) {
  const proxy = normalizeProxyUrl(proxyUrl);
  let mod;
  try {
    mod = await import(PROXY_PACKAGE);
  } catch (err) {
    throw new ClashProxyError('E_POLICY_INSTALL', `${PROXY_PACKAGE} is unavailable`, err);
  }
  if (typeof mod.installProxyFromEnvironment !== 'function') {
    throw new ClashProxyError('E_POLICY_INSTALL', `${PROXY_PACKAGE} does not export installProxyFromEnvironment`);
  }

  const previous = captureDispatcher();
  const snapshot = environmentSnapshot();
  const lookup = buildLookup(snapshot, proxy, buildNoProxy(snapshot, noProxyExtra));
  let restore;
  try {
    restore = await mod.installProxyFromEnvironment(lookup, (message) => log?.warn?.('policy', String(message)));
  } catch (err) {
    restoreDispatcher(previous);
    throw new ClashProxyError('E_POLICY_INSTALL', `failed to install egress policy for ${redactUrl(proxy)}`, err);
  }
  if (typeof restore !== 'function') throw new ClashProxyError('E_POLICY_INSTALL', 'policy install returned no disposer');

  let childEnv = {};
  try {
    const overlay = typeof mod.proxyEnvironmentForChild === 'function' ? mod.proxyEnvironmentForChild() : undefined;
    if (overlay && typeof overlay === 'object') childEnv = overlay;
  } catch (err) {
    await restore().catch(() => {});
    throw new ClashProxyError('E_POLICY_INSTALL', 'failed to read child proxy environment', err);
  }

  let disposed;
  return {
    childEnv,
    proxyUrl: proxy,
    previous,
    dispose: () => {
      if (!disposed) {
        disposed = (async () => {
          try {
            await restore();
          } catch (err) {
            throw new ClashProxyError('E_POLICY_RESTORE', 'failed to restore egress policy', err);
          } finally {
            restoreDispatcher(previous);
          }
        })();
      }
      return disposed;
    },
  };
}

export async function restorePolicy(handle) {
  if (!handle) return false;
  await handle.dispose();
  return true;
}

function normalizeProxyUrl(value) {
  const url = String(value || '').trim();
  if (!url) throw new ClashProxyError('E_POLICY_INSTALL', 'proxy url is empty');
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

function environmentSnapshot() {
  const snapshot = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (typeof value === 'string' && value) snapshot[name] = value;
  }
  return snapshot;
}

function buildLookup(snapshot, proxy, noProxy) {
  const overrides = new Map();
  for (const name of PROXY_ENV) overrides.set(name, proxy);
  for (const name of NO_PROXY_ENV) overrides.set(name, noProxy);
  return {
    get(name) {
      if (typeof name !== 'string') return undefined;
      const override = overrides.get(name);
      if (override !== undefined) return { value: override };
      const value = snapshot[name];
      return value === undefined ? undefined : { value };
    },
  };
}

function buildNoProxy(snapshot, extra) {
  const entries = [];
  const seen = new Set();
  const add = (raw) => {
    const value = String(raw || '').trim();
    if (!value) return;
    const key = value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    entries.push(value);
  };
  for (const name of NO_PROXY_ENV) {
    for (const part of String(snapshot[name] || '').split(',')) add(part);
  }
  for (const entry of LOOPBACK) add(entry);
  for (const entry of Array.isArray(extra) ? extra : [extra]) add(entry);
  return entries.join(',');
}
