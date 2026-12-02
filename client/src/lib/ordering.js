import { compareDelay } from './node-filter.js';

export const SORT_MODES = ['default', 'delay', 'name'];

export function sortNodes(nodes, mode, delayOf) {
  const list = Array.isArray(nodes) ? nodes.slice() : [];
  if (mode === 'delay') {
    const read = typeof delayOf === 'function' ? delayOf : () => Infinity;
    return list.sort((a, b) => compareDelay(read(a), read(b), 10000));
  }
  if (mode === 'name') return list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return list;
}

export function filterConnections(list, netFilter) {
  if (!Array.isArray(list)) return [];
  if (!netFilter || netFilter === 'all') return list.slice();
  return list.filter((entry) => String((entry && entry.network) || '').toLowerCase() === netFilter);
}

export function sortConnections(list, orderKey) {
  const items = Array.isArray(list) ? list.slice() : [];
  if (orderKey === 'upload') return items.sort((a, b) => (b.upload || 0) - (a.upload || 0));
  if (orderKey === 'download') return items.sort((a, b) => (b.download || 0) - (a.download || 0));
  return items.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
}

export function orderConnections(list, netFilter, orderKey) {
  return sortConnections(filterConnections(list, netFilter), orderKey);
}

export function clampDelay(value) {
  const delay = Number(value);
  if (!Number.isFinite(delay) || delay <= 0) return 0;
  return Math.min(Math.round(delay), 65535);
}

export function mergeGroupDelays(previous, groupName, delays) {
  const next = { ...(previous || {}) };
  next[groupName] = delays;
  return next;
}

export function effectiveFilter(choices, value) {
  return choices.includes(value) ? value : '';
}

export function visibleNodeChips(nodes, options) {
  const list = Array.isArray(nodes) ? nodes : [];
  const opts = options || {};
  const delayOf = typeof opts.delayOf === 'function' ? opts.delayOf : () => 0;
  let next = list;
  if (typeof opts.matcher === 'function') {
    next = next.filter((node) => opts.matcher(node));
  } else if (opts.query && typeof opts.matches === 'function') {
    next = next.filter((node) => opts.matches(node.name, opts.query));
  }
  if (opts.hideUnavailable) {
    next = next.filter((node) => (delayOf(node) || 0) > 0);
  }
  return next;
}
