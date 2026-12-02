const DEFAULT_NAMESERVERS = Object.freeze(['223.5.5.5', '119.29.29.29']);

const RANGE6 = '2001:2::0/64';

function ensureFakeIpRange6(dns) {
  if (!dns.ipv6) return;
  const mode = dns['enhanced-mode'];
  if (typeof mode === 'string' && mode !== 'fake-ip') return;
  const range6 = dns['fake-ip-range6'];
  if (typeof range6 === 'string' && range6.trim() !== '') return;
  dns['fake-ip-range6'] = RANGE6;
}

export function normalizeDns(config, { nameservers = DEFAULT_NAMESERVERS } = {}) {
  const dns = config.dns && typeof config.dns === 'object' ? { ...config.dns } : {};
  dns.enable = true;
  dns.listen = '';
  if (!Array.isArray(dns.nameserver) || dns.nameserver.length === 0) dns.nameserver = [...nameservers];
  if (!Array.isArray(dns['default-nameserver']) || dns['default-nameserver'].length === 0) {
    dns['default-nameserver'] = ['223.5.5.5', '119.29.29.29'];
  }
  ensureFakeIpRange6(dns);
  const tun = config.tun && typeof config.tun === 'object' ? { ...config.tun, enable: false } : { enable: false };
  return { ...config, dns, tun };
}
