import { formatBytes } from '../text.js';

export const CONN_CHAIN_EMPTY = '\u2014';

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
  return formatBytes(Number(rate)) + '/s';
}

export function totalText(total, dash) {
  if (total === null || total === undefined) return dash === undefined ? CONN_CHAIN_EMPTY : dash;
  return formatBytes(total) || (dash === undefined ? CONN_CHAIN_EMPTY : dash);
}

export function rateTotal(entry, key) {
  if (!entry) return 0;
  return key === 'upSpeed' ? entry.upload || 0 : entry.download || 0;
}
