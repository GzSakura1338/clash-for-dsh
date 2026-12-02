import { lowercaseKeys } from './merge.js';

export function applyBuiltins(config, names = ['lowercase', 'hy_alpn']) {
  let next = config;
  const notes = [];
  if (names.includes('lowercase')) {
    const result = lowerTopKeys(next);
    next = result.config;
    if (result.count > 0) notes.push(`lowercase: ${result.count} keys`);
  }
  if (names.includes('hy_alpn')) {
    const result = splitHysteriaAlpn(next);
    next = result.config;
    if (result.count > 0) notes.push(`hy_alpn: ${result.count} entries`);
  }
  return { config: next, notes };
}

function lowerTopKeys(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return { config, count: 0 };
  let count = 0;
  for (const key of Object.keys(config)) {
    if (key !== key.toLowerCase()) count += 1;
  }
  if (!count) return { config, count };
  return { config: lowercaseKeys(config), count };
}

function splitHysteriaAlpn(config) {
  let count = 0;
  if (!Array.isArray(config.proxies)) return { config, count };
  const proxies = config.proxies.map((proxy) => {
    if (!proxy || typeof proxy.type !== 'string') return proxy;
    if (proxy.type.toLowerCase() !== 'hysteria') return proxy;
    if (typeof proxy.alpn !== 'string' || proxy.alpn.trim() === '') return proxy;
    count += 1;
    return { ...proxy, alpn: proxy.alpn.split(',').map((part) => part.trim()).filter(Boolean) };
  });
  if (!count) return { config, count };
  return { config: { ...config, proxies }, count };
}
