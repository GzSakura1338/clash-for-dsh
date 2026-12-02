export const HANDLE_FIELDS = Object.freeze([
  'mode',
  'redir-port',
  'tproxy-port',
  'mixed-port',
  'socks-port',
  'port',
  'allow-lan',
  'log-level',
  'ipv6',
  'external-controller',
  'secret',
  'unified-delay',
]);

export const DEFAULT_FIELDS = Object.freeze(['proxies', 'proxy-providers', 'proxy-groups', 'rule-providers', 'rules']);

export function useSort(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return config;
  const sorted = {};
  for (const key of HANDLE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(config, key)) sorted[key] = config[key];
  }
  for (const [key, value] of Object.entries(config)) {
    if (HANDLE_FIELDS.includes(key) || DEFAULT_FIELDS.includes(key)) continue;
    sorted[key] = value;
  }
  for (const key of DEFAULT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(config, key)) sorted[key] = config[key];
  }
  return sorted;
}
