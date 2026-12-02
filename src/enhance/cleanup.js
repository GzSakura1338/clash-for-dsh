const BUILTIN_POLICIES = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'PASS-RULE'];

export function cleanupProxyGroups(config) {
  const groups = config['proxy-groups'];
  if (!Array.isArray(groups)) return config;
  const allowed = new Set(BUILTIN_POLICIES);
  for (const proxy of Array.isArray(config.proxies) ? config.proxies : []) {
    if (proxy && typeof proxy.name === 'string') allowed.add(proxy.name);
  }
  for (const group of groups) {
    if (group && typeof group.name === 'string') allowed.add(group.name);
  }
  const providers = config['proxy-providers'];
  const providerNames = new Set();
  if (providers && typeof providers === 'object' && !Array.isArray(providers)) {
    for (const name of Object.keys(providers)) providerNames.add(name);
  }
  for (const name of providerNames) allowed.add(name);

  let changed = 0;
  const next = groups.map((group) => {
    if (!group || typeof group !== 'object') return group;
    const patch = { ...group };
    let touched = false;
    if (Array.isArray(group.use)) {
      const kept = group.use.filter((name) => typeof name === 'string' && providerNames.has(name));
      if (kept.length !== group.use.length) {
        patch.use = kept;
        touched = true;
      }
    }
    if (Array.isArray(group.proxies)) {
      const hasProvider = Array.isArray(patch.use) ? patch.use.length > 0 : Array.isArray(group.use) && group.use.length > 0;
      const kept = group.proxies.filter((name) => {
        if (typeof name !== 'string') return true;
        return allowed.has(name) || hasProvider;
      });
      if (kept.length !== group.proxies.length) {
        patch.proxies = kept;
        touched = true;
      }
    }
    if (!touched) return group;
    changed += 1;
    return patch;
  });
  if (!changed) return config;
  return { ...config, 'proxy-groups': next };
}
