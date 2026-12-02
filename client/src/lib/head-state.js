// Per-group proxy head state, aligned with the reference implementation
// (skid/src/components/proxy/use-head-state.ts).
//
// The reference keeps one HeadState record per group, keyed by profile name, and
// persists it under `proxy-head-state` in localStorage. Three things follow from
// that shape and are worth spelling out, because our earlier single global
// sort/search got them wrong:
//
//   * sorting is per group (one group can be sorted by delay while another stays
//     in the subscription's own order),
//   * filtering is per group and carries its own case / whole-word / regex
//     flags,
//   * the filter box is a transient UI mode (`textState`), not a permanent
//     input, so closing it must not silently drop the applied filter.

export const DEFAULT_HEAD_STATE = {
  open: false,
  showType: true,
  sortType: 0,
  filterText: '',
  matchCase: false,
  matchWholeWord: false,
  useRegularExpression: false,
  textState: null,
  testUrl: '',
};

const SORT_TYPES = [0, 1, 2];

export function headStateOf(map, groupName) {
  const entry = map && Object.prototype.hasOwnProperty.call(map, groupName) ? map[groupName] : null;
  if (!entry) return { ...DEFAULT_HEAD_STATE };
  return { ...DEFAULT_HEAD_STATE, ...entry };
}

export function patchHeadState(map, groupName, patch, defaults) {
  const base = defaults || DEFAULT_HEAD_STATE;
  const next = Object.assign({}, map || {});
  const current = map && map[groupName] ? map[groupName] : {};
  const merged = { ...base, ...current, ...(patch || {}) };
  if (SORT_TYPES.indexOf(merged.sortType) < 0) merged.sortType = base.sortType;
  if (typeof merged.filterText !== 'string') merged.filterText = '';
  next[groupName] = merged;
  return next;
}

export function nextSortType(current) {
  const index = SORT_TYPES.indexOf(current);
  const step = index < 0 ? 1 : (index + 1) % SORT_TYPES.length;
  return SORT_TYPES[step];
}

export function activeFilter(head) {
  const state = head || DEFAULT_HEAD_STATE;
  const text = String(state.filterText || '').trim();
  if (!text) return null;
  return {
    query: text,
    flags: {
      sensitive: !!state.matchCase,
      whole: !!state.matchWholeWord,
      regex: !!state.useRegularExpression,
    },
  };
}

// Persistence, mirroring `HeadStateStorage = Record<string, Record<string, HeadState>>`
// stored under the `proxy-head-state` key. The storage object is passed in rather
// than read from a global so the round trip is testable without a browser.

export const HEAD_STATE_KEY = 'proxy-head-state';

export function readHeadStateStore(storage, key) {
  const name = key || HEAD_STATE_KEY;
  if (!storage || typeof storage.getItem !== 'function') return {};
  try {
    const raw = storage.getItem(name);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    return {};
  }
}

export function writeHeadStateStore(storage, key, store) {
  const name = key || HEAD_STATE_KEY;
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(name, JSON.stringify(store || {}));
    return true;
  } catch (error) {
    return false;
  }
}

export function headStatesUnder(store, profile) {
  const bucket = store && profile ? store[profile] : null;
  return bucket && typeof bucket === 'object' && !Array.isArray(bucket) ? { ...bucket } : {};
}

export function withHeadStates(store, profile, map) {
  const key = String(profile || '');
  if (!key) return { ...(store || {}) };
  return { ...(store || {}), [key]: { ...(map || {}) } };
}

export function headStateHint(head, say) {
  const parts = [];
  const sortType = head && typeof head.sortType === 'number' ? head.sortType : 0;
  if (sortType === 1) parts.push(say('按延迟', 'by delay'));
  if (sortType === 2) parts.push(say('按名称', 'by name'));
  if (head && head.showType === false) parts.push(say('精简', 'slim'));
  const filter = head && typeof head.filterText === 'string' ? head.filterText.trim() : '';
  if (filter) parts.push('filter: ' + filter);
  return parts.join(' · ');
}
