const DEFAULT_NAMESERVERS = Object.freeze(['223.5.5.5', '119.29.29.29']);

export function normalizeDns(config, { nameservers = DEFAULT_NAMESERVERS } = {}) {
  const dns = config.dns && typeof config.dns === 'object' ? { ...config.dns } : {};
  dns.enable = true;
  dns.listen = '';
  if (!Array.isArray(dns.nameserver) || dns.nameserver.length === 0) dns.nameserver = [...nameservers];
  if (!Array.isArray(dns['default-nameserver']) || dns['default-nameserver'].length === 0) {
    dns['default-nameserver'] = ['223.5.5.5', '119.29.29.29'];
  }
  const tun = config.tun && typeof config.tun === 'object' ? { ...config.tun, enable: false } : { enable: false };
  return { ...config, dns, tun };
}
