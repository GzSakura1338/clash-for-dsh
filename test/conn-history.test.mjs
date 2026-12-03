import assert from 'node:assert/strict';
import test from 'node:test';

import { MAX_CLOSED_CONNECTIONS, closedSummary, trackClosed } from '../client/src/lib/conn-history.js';

test('trackClosed records connections that disappeared from the live list', () => {
  const previous = [{ id: 'a', upload: 10 }, { id: 'b', upload: 20 }];
  const next = [{ id: 'a', upload: 99 }];
  const first = trackClosed(previous, next, []);
  assert.equal(first.added, 1);
  assert.deepEqual(first.closed.map((entry) => entry.id), ['b']);
  const second = trackClosed(next, next, first.closed);
  assert.equal(second.added, 0);
  assert.deepEqual(second.closed.map((entry) => entry.id), ['b']);
});

test('trackClosed keeps the newest entries within the limit', () => {
  const closed = [{ id: 'old' }, { id: 'older' }];
  const previous = [{ id: 'x' }, { id: 'y' }];
  const result = trackClosed(previous, [], closed, 3);
  assert.equal(result.closed.length, 3);
  assert.deepEqual(result.closed.map((entry) => entry.id), ['older', 'x', 'y']);
  const trimmed = trackClosed([], [], [{ id: '1' }, { id: '2' }, { id: '3' }], 2);
  assert.deepEqual(trimmed.closed.map((entry) => entry.id), ['2', '3']);
});

test('trackClosed defaults the limit and tolerates junk input', () => {
  assert.equal(MAX_CLOSED_CONNECTIONS, 500);
  const result = trackClosed(null, null, null);
  assert.deepEqual(result, { closed: [], added: 0 });
  const many = Array.from({ length: 600 }, (_, index) => ({ id: String(index) }));
  const bounded = trackClosed(many, [], [], 'nope');
  assert.equal(bounded.closed.length, MAX_CLOSED_CONNECTIONS);
  assert.equal(bounded.closed[0].id, '100');
});

test('closedSummary totals the closed history', () => {
  assert.deepEqual(closedSummary([]), { count: 0, upload: 0, download: 0 });
  assert.deepEqual(closedSummary([{ upload: 5, download: 7 }, { upload: 'x', download: 3 }]), { count: 2, upload: 5, download: 10 });
  assert.deepEqual(closedSummary(null), { count: 0, upload: 0, download: 0 });
});
