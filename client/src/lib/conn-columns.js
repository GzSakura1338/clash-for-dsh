// Connection table columns: the field list, the persisted visibility model and
// the persisted order. The reference keeps a `connection-table-visibility` map
// plus a `connection-table-order` array in local storage and never lets the
// last visible column be hidden.

export const COLUMN_VISIBILITY_KEY = 'connection-table-visibility';
export const COLUMN_ORDER_KEY = 'connection-table-order';

export const CONN_COLUMNS = [
  { id: 'host', labelKey: 'connHost', className: 'clash-proxy-conn-host' },
  { id: 'rule', labelKey: 'connRule', className: 'clash-proxy-conn-rule' },
  { id: 'chains', labelKey: 'connChains', className: 'clash-proxy-conn-chains clash-proxy-is-optional' },
  { id: 'upload', labelKey: 'connUpload', className: 'clash-proxy-is-num clash-proxy-conn-rate' },
  { id: 'download', labelKey: 'connDownload', className: 'clash-proxy-is-num clash-proxy-conn-rate' },
  { id: 'duration', labelKey: 'connDuration', className: 'clash-proxy-is-num' },
  { id: 'process', labelKey: 'connProcess', className: 'clash-proxy-is-optional' },
  { id: 'source', labelKey: 'connSource', className: 'clash-proxy-is-optional' },
  { id: 'destination', labelKey: 'connDestination', className: 'clash-proxy-is-optional' },
  { id: 'network', labelKey: 'connNetwork', className: 'clash-proxy-is-optional' },
  { id: 'type', labelKey: 'connType', className: 'clash-proxy-is-optional' }
];

export const DEFAULT_HIDDEN_COLUMNS = ['process', 'source', 'destination', 'network', 'type'];

export function columnIds() {
  return CONN_COLUMNS.map((column) => column.id);
}

export function defaultVisibility() {
  const out = {};
  for (const column of CONN_COLUMNS) out[column.id] = DEFAULT_HIDDEN_COLUMNS.indexOf(column.id) < 0;
  return out;
}

export function defaultOrder() {
  return columnIds();
}

function parseJson(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readRaw(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    return parseJson(storage.getItem(key));
  } catch {
    return null;
  }
}

export function readVisibility(storage, key = COLUMN_VISIBILITY_KEY) {
  const out = defaultVisibility();
  const parsed = readRaw(storage, key);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  for (const id of columnIds()) {
    if (typeof parsed[id] === 'boolean') out[id] = parsed[id];
  }
  return out;
}

export function readOrder(storage, key = COLUMN_ORDER_KEY) {
  return normalizeOrder(readRaw(storage, key));
}

export function normalizeOrder(order) {
  const known = columnIds();
  const out = [];
  if (Array.isArray(order)) {
    for (const id of order) {
      if (typeof id === 'string' && known.indexOf(id) >= 0 && out.indexOf(id) < 0) out.push(id);
    }
  }
  for (const id of known) if (out.indexOf(id) < 0) out.push(id);
  return out;
}

export function isVisible(visibility, id) {
  if (!visibility || typeof visibility !== 'object') return true;
  return visibility[id] !== false;
}

export function visibleCount(visibility) {
  return columnIds().filter((id) => isVisible(visibility, id)).length;
}

export function orderedColumns(order) {
  const byId = {};
  for (const column of CONN_COLUMNS) byId[column.id] = column;
  return normalizeOrder(order).map((id) => byId[id]);
}

export function visibleColumns(visibility, order) {
  return orderedColumns(order).filter((column) => isVisible(visibility, column.id));
}

export function toggleColumn(visibility, order, id) {
  if (columnIds().indexOf(id) < 0) return visibility;
  if (isVisible(visibility, id) && visibleCount(visibility) <= 1) return visibility;
  const next = Object.assign({}, defaultVisibility(), visibility);
  next[id] = !isVisible(visibility, id);
  return next;
}

export function moveColumn(order, id, delta) {
  const next = normalizeOrder(order);
  const from = next.indexOf(id);
  const step = Number(delta) || 0;
  if (from < 0 || !step) return next;
  const to = Math.min(next.length - 1, Math.max(0, from + step));
  if (to === from) return next;
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function resetColumns() {
  return { visibility: defaultVisibility(), order: defaultOrder() };
}

export function writeColumns(storage, visibility, order) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(COLUMN_VISIBILITY_KEY, JSON.stringify(visibility || defaultVisibility()));
    storage.setItem(COLUMN_ORDER_KEY, JSON.stringify(normalizeOrder(order)));
    return true;
  } catch {
    return false;
  }
}
