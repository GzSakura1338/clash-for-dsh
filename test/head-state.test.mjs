import assert from 'node:assert/strict';
import test from 'node:test';

import {
  activeFilter,
  DEFAULT_HEAD_STATE,
  headStateOf,
  nextSortType,
  patchHeadState,
} from '../client/src/lib/head-state.js';

test('headStateOf falls back to the reference defaults', () => {
  assert.deepEqual(headStateOf({}, 'DIRECT'), DEFAULT_HEAD_STATE);
  assert.deepEqual(headStateOf({ DIRECT: { sortType: 2 } }, 'DIRECT').sortType, 2);
  assert.equal(headStateOf({ DIRECT: { sortType: 2 } }, 'DIRECT').showType, true);
  assert.deepEqual(headStateOf(null, 'x'), DEFAULT_HEAD_STATE);
});

test('patchHeadState merges per group and keeps other groups intact', () => {
  const before = patchHeadState({}, 'A', { filterText: 'jp' });
  const after = patchHeadState(before, 'B', { sortType: 1 });
  assert.equal(after.A.filterText, 'jp');
  assert.equal(after.B.sortType, 1);
  assert.equal(after.A.sortType, 0);
  const patched = patchHeadState(after, 'A', { filterText: 'hk', matchCase: true });
  assert.equal(patched.A.filterText, 'hk');
  assert.equal(patched.A.matchCase, true);
  assert.equal(patched.B.filterText, '');
});

test('patchHeadState rejects sort types outside the reference enum', () => {
  const map = patchHeadState({}, 'A', { sortType: 7 });
  assert.equal(map.A.sortType, 0);
  const custom = patchHeadState({}, 'A', { sortType: 9 }, { sortType: 2 });
  assert.equal(custom.A.sortType, 2);
});

test('nextSortType cycles default, delay and name', () => {
  assert.equal(nextSortType(0), 1);
  assert.equal(nextSortType(1), 2);
  assert.equal(nextSortType(2), 0);
  assert.equal(nextSortType(-1), 1);
});

test('activeFilter normalizes text and flags per group', () => {
  assert.equal(activeFilter({ filterText: '   ' }), null);
  assert.equal(activeFilter(null), null);
  assert.deepEqual(activeFilter({ filterText: ' jp ', matchCase: true }), {
    query: 'jp',
    flags: { sensitive: true, whole: false, regex: false },
  });
  assert.deepEqual(activeFilter({ filterText: 'a.*', useRegularExpression: true }).flags, {
    sensitive: false,
    whole: false,
    regex: true,
  });
});
