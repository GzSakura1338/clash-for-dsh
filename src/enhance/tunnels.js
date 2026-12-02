const SPECIAL = new Set(['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS']);

export function tunnelNames(config) {
  const names = new Set(SPECIAL);
  for (const key of ['proxies', 'proxy-groups']) {
    const list = Array.isArray(config?.[key]) ? config[key] : [];
    for (const entry of list) {
      if (entry && typeof entry.name === 'string') names.add(entry.name);
    }
  }
  return names;
}

export function validateTunnels(config) {
  const raw = Array.isArray(config?.tunnels) ? config.tunnels : [];
  const names = tunnelNames(config);
  const tunnels = raw.map((entry) => {
    const item = entry && typeof entry === 'object' ? entry : {};
    const proxy = typeof item.proxy === 'string' ? item.proxy : '';
    const network = typeof item.network === 'string' ? item.network : '';
    const address = typeof item.address === 'string' ? item.address : '';
    const target = typeof item.target === 'string' ? item.target : '';
    const port = Number(item.port) || 0;
    const problems = [];
    if (!proxy) problems.push('proxy');
    else if (!names.has(proxy)) problems.push('proxy-missing');
    if (!network) problems.push('network');
    if (!address) problems.push('address');
    if (!port) problems.push('port');
    if (!target) problems.push('target');
    return { proxy, network, address, port, target, valid: problems.length === 0, problems };
  });
  return { tunnels, total: tunnels.length, valid: tunnels.filter((tunnel) => tunnel.valid).length };
}
