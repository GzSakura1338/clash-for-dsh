import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COLUMN_WIDTHS_KEY,
  clampWidth,
  readWidths,
  widthOf,
  writeWidths,
  COLUMN_BOUNDS,
  CONN_COLUMNS, COLUMN_ORDER_KEY, COLUMN_VISIBILITY_KEY, columnIds, defaultOrder, defaultVisibility,
  isVisible, moveColumn, normalizeOrder, readOrder, readVisibility, resetColumns, toggleColumn,
  visibleColumns, visibleCount, writeColumns
} from '../client/src/lib/conn-columns.js';

function memoryStorage(initial) {
  const map = new Map(Object.entries(initial || {}));
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    dump() { return Object.fromEntries(map); }
  };
}

test('the default model hides the optional columns and keeps declaration order', () => {
  const visibility = defaultVisibility();
  assert.equal(visibility.host, true);
  assert.equal(visibility.process, false);
  assert.equal(visibleCount(visibility), CONN_COLUMNS.length - 5);
  assert.deepEqual(visibleColumns(visibility, defaultOrder()).map((c) => c.id),
    ['host', 'rule', 'chains', 'upload', 'download', 'duration']);
});

test('an unreadable store falls back to the default model', () => {
  assert.deepEqual(readVisibility(null), defaultVisibility());
  assert.deepEqual(readOrder(null), defaultOrder());
  const broken = memoryStorage({ [COLUMN_VISIBILITY_KEY]: '{oops', [COLUMN_ORDER_KEY]: '7' });
  assert.deepEqual(readVisibility(broken), defaultVisibility());
  assert.deepEqual(readOrder(broken), defaultOrder());
});

test('a stored model wins over the default and unknown ids are dropped', () => {
  const storage = memoryStorage({
    [COLUMN_VISIBILITY_KEY]: JSON.stringify({ host: false, process: true, bogus: false }),
    [COLUMN_ORDER_KEY]: JSON.stringify(['type', 'bogus', 'host', 'type'])
  });
  const visibility = readVisibility(storage);
  assert.equal(visibility.host, false);
  assert.equal(visibility.process, true);
  const order = readOrder(storage);
  assert.equal(order[0], 'type');
  assert.equal(order[1], 'host');
  assert.equal(order.filter((id) => id === 'type').length, 1);
  assert.equal(order.length, columnIds().length);
  assert.equal(normalizeOrder(['type']).length, columnIds().length);
});

test('the last visible column cannot be hidden', () => {
  let visibility = defaultVisibility();
  for (const id of visibleColumns(visibility, defaultOrder()).map((c) => c.id)) {
    if (id !== 'host') visibility = toggleColumn(visibility, defaultOrder(), id);
  }
  assert.equal(visibleCount(visibility), 1);
  assert.equal(visibleCount(toggleColumn(visibility, defaultOrder(), 'host')), 1);
  assert.equal(isVisible(toggleColumn(visibility, defaultOrder(), 'host'), 'host'), true);
  assert.equal(visibleCount(toggleColumn(visibility, defaultOrder(), 'process')), 2);
});

test('moving a column clamps at both ends and keeps every id', () => {
  const order = defaultOrder();
  assert.equal(moveColumn(order, 'host', -1)[0], 'host');
  assert.equal(moveColumn(order, 'host', 1)[1], 'host');
  assert.equal(moveColumn(order, 'host', 999)[order.length - 1], 'host');
  assert.deepEqual(moveColumn(order, 'host', 0), order);
  assert.equal(moveColumn(order, 'nope', 1).length, order.length);
});

test('writeColumns persists both keys and resetColumns restores the defaults', () => {
  const storage = memoryStorage();
  const next = { visibility: Object.assign(defaultVisibility(), { process: true }), order: moveColumn(defaultOrder(), 'duration', -1) };
  assert.equal(writeColumns(storage, next.visibility, next.order), true);
  const stored = storage.dump();
  assert.deepEqual(JSON.parse(stored[COLUMN_VISIBILITY_KEY]).process, true);
  assert.equal(JSON.parse(stored[COLUMN_ORDER_KEY])[4], 'duration');
  assert.deepEqual(readVisibility(storage).process, true);
  const reset = resetColumns();
  assert.deepEqual(reset.visibility, defaultVisibility());
  assert.deepEqual(reset.order, defaultOrder());
  const throwing = { getItem() { throw new Error('nope'); }, setItem() { throw new Error('nope'); } };
  assert.deepEqual(readVisibility(throwing), defaultVisibility());
  assert.equal(writeColumns(throwing, reset.visibility, reset.order), false);
});

test('column widths clamp into each column bounds and round trip', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => { memory.set(key, value); }
  };
  assert.equal(widthOf({}, 'host'), 220);
  assert.equal(widthOf({ host: 500 }, 'host'), COLUMN_BOUNDS.host.max);
  assert.equal(widthOf({ host: -5 }, 'host'), COLUMN_BOUNDS.host.min);
  assert.equal(widthOf({ host: 'Bad' }, 'host'), 220);
  assert.equal(clampWidth('nope', 300), null);
  assert.deepEqual(readWidths(null), {});
  const widths = { host: 300, download: 120, unknown: 40 };
  assert.equal(writeWidths(storage, widths), true);
  const stored = readWidths(storage);
  assert.equal(stored.host, 300);
  assert.equal(stored.download, 120);
  assert.equal(stored.unknown, undefined);
  const outOfRange = { getItem: () => JSON.stringify({ host: 1 }), setItem: () => {} };
  const read = readWidths(outOfRange);
  assert.equal(read.host, COLUMN_BOUNDS.host.min);
});
