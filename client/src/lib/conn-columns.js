// Connection table columns: the field list, the persisted visibility model and
// the persisted order. The reference keeps a `connection-table-visibility` map
// plus a `connection-table-order` array in local storage and never lets the
// last visible column be hidden.

export const COLUMN_VISIBILITY_KEY = 'connection-table-visibility';
export const COLUMN_ORDER_KEY = 'connection-table-order';
export const COLUMN_WIDTHS_KEY = 'connection-table-widths';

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

// Widths mirror the reference sizing model: a stored pixel size wins, clamped
// into each column's own bounds (`resolveColumnSize` in connection-table.tsx).
export const COLUMN_BOUNDS = {
  host: { width: 220, min: 120, max: 420 },
  rule: { width: 160, min: 90, max: 360 },
  chains: { width: 160, min: 90, max: 360 },
  upload: { width: 104, min: 72, max: 200 },
  download: { width: 104, min: 72, max: 200 },
  duration: { width: 88, min: 64, max: 180 },
  process: { width: 140, min: 80, max: 320 },
  source: { width: 150, min: 90, max: 320 },
  destination: { width: 170, min: 90, max: 360 },
  network: { width: 84, min: 64, max: 160 },
  type: { width: 110, min: 70, max: 220 }
};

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

export function clampWidth(id, value) {
  const bounds = COLUMN_BOUNDS[id];
  if (!bounds) return null;
  const number = Number(value);
  if (!isFinite(number)) return bounds.width;
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(number)));
}

export function widthOf(widths, id) {
  const bounds = COLUMN_BOUNDS[id];
  if (!bounds) return null;
  const stored = widths && typeof widths === 'object' ? widths[id] : null;
  return clampWidth(id, typeof stored === 'number' ? stored : bounds.width);
}

export function readWidths(storage, key = COLUMN_WIDTHS_KEY) {
  const parsed = readRaw(storage, key);
  const out = {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  for (const id of columnIds()) {
    if (typeof parsed[id] === 'number' && isFinite(parsed[id])) out[id] = clampWidth(id, parsed[id]);
  }
  return out;
}

export function writeWidths(storage, widths) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  const out = {};
  for (const id of columnIds()) {
    const value = widthOf(widths, id);
    if (value !== null) out[id] = value;
  }
  try {
    storage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(out));
    return true;
  } catch {
    return false;
  }
}
