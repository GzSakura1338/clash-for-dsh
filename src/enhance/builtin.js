const ALPN_PARENTS = new Set(['hysteria', 'hysteria2', 'trojan', 'vless', 'vmess']);

export function applyBuiltins(config, names = ['lowercase', 'hy_alpn']) {
  let next = { ...config };
  const notes = [];
  if (names.includes('lowercase')) {
    const result = lowerTypes(next);
    next = result.config;
    if (result.count > 0) notes.push(`lowercase: ${result.count} entries`);
  }
  if (names.includes('hy_alpn')) {
    const result = ensureAlpn(next);
    next = result.config;
    if (result.count > 0) notes.push(`hy_alpn: ${result.count} entries`);
  }
  return { config: next, notes };
}

function lowerTypes(config) {
  let count = 0;
  const proxies = Array.isArray(config.proxies)
    ? config.proxies.map((proxy) => {
        if (!proxy || typeof proxy.type !== 'string') return proxy;
        const type = proxy.type.toLowerCase();
        if (type === proxy.type) return proxy;
        count += 1;
        return { ...proxy, type };
      })
    : config.proxies;
  const groups = Array.isArray(config['proxy-groups'])
    ? config['proxy-groups'].map((group) => {
        if (!group || typeof group.type !== 'string') return group;
        const type = group.type.toLowerCase();
        if (type === group.type) return group;
        count += 1;
        return { ...group, type };
      })
    : config['proxy-groups'];
  return { config: { ...config, proxies, 'proxy-groups': groups }, count };
}

function ensureAlpn(config) {
  let count = 0;
  if (!Array.isArray(config.proxies)) return { config, count };
  const proxies = config.proxies.map((proxy) => {
    if (!proxy || typeof proxy.type !== 'string') return proxy;
    if (!ALPN_PARENTS.has(proxy.type.toLowerCase()) || proxy.alpn) return proxy;
    count += 1;
    return { ...proxy, alpn: ['h2', 'http/1.1'] };
  });
  return { config: { ...config, proxies }, count };
}
