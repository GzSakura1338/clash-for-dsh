export const CONN_CHAIN_EMPTY = '\u2014';
export const TRAFFIC_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

// Mirrors `formatConnectionTraffic` in the reference: binary exponents, three
// significant digits, and a whole-number form once the value reaches 1000.
export function trafficText(value) {
  const bytes = Number(value);
  if (value === null || value === undefined || !Number.isFinite(bytes)) return CONN_CHAIN_EMPTY;
  if (bytes < 0) return CONN_CHAIN_EMPTY;
  const exp = bytes < 1 ? 0 : Math.min(Math.floor(Math.log2(bytes) / 10), TRAFFIC_UNITS.length - 1);
  const scaled = bytes / Math.pow(1024, exp);
  const text = Math.round(scaled) >= 1000 ? scaled.toFixed(0) : scaled.toPrecision(3);
  return String(text) + ' ' + TRAFFIC_UNITS[exp];
}

export function chainParts(entry) {
  if (!entry) return [];
  const chains = Array.isArray(entry.chains) ? entry.chains : [];
  const parts = chains.map((item) => String(item || '').trim()).filter(Boolean);
  return parts;
}

export function chainText(entry, separator, mapper) {
  const parts = chainParts(entry);
  if (!parts.length) return CONN_CHAIN_EMPTY;
  const labels = typeof mapper === 'function' ? parts.map((name) => mapper(name)) : parts;
  return labels.join(separator === undefined ? ' \u2192 ' : separator);
}

export function ruleText(entry, dash) {
  const rule = entry && typeof entry.rule === 'string' ? entry.rule.trim() : '';
  return rule ? rule : dash === undefined ? CONN_CHAIN_EMPTY : dash;
}

export function rateText(rate, dash) {
  if (rate === null || rate === undefined || !Number.isFinite(Number(rate))) return dash === undefined ? CONN_CHAIN_EMPTY : dash;
  return trafficText(rate) + '/s';
}

export function totalText(total, dash) {
  if (total === null || total === undefined) return dash === undefined ? CONN_CHAIN_EMPTY : dash;
  return trafficText(total);
}

export function rateTotal(entry, key) {
  if (!entry) return 0;
  return key === 'upSpeed' ? entry.upload || 0 : entry.download || 0;
}
