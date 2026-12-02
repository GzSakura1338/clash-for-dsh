import assert from 'node:assert/strict';
import test from 'node:test';

import {
  activeFilter,
  DEFAULT_HEAD_STATE,
  HEAD_STATE_KEY,
  headStateOf,
  headStatesUnder,
  headStateHint,
  nextSortType,
  patchHeadState,
  readHeadStateStore,
  withHeadStates,
  writeHeadStateStore,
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

function memoryStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, value);
    },
    dump: () => Object.fromEntries(data),
  };
}

test('head state round trips through storage per profile', () => {
  const storage = memoryStorage();
  const map = patchHeadState({}, 'GLOBAL', { sortType: 2, filterText: 'hk' });
  assert.equal(writeHeadStateStore(storage, HEAD_STATE_KEY, withHeadStates({}, 'Air', map)), true);
  const store = readHeadStateStore(storage, HEAD_STATE_KEY);
  assert.deepEqual(headStatesUnder(store, 'Air').GLOBAL.filterText, 'hk');
  assert.deepEqual(headStatesUnder(store, 'Other'), {});
  assert.equal(JSON.parse(storage.dump()[HEAD_STATE_KEY]).Air.GLOBAL.sortType, 2);
});

test('broken or missing storage degrades to empty state', () => {
  assert.deepEqual(readHeadStateStore(memoryStorage({ 'proxy-head-state': 'not json' })), {});
  assert.deepEqual(readHeadStateStore(memoryStorage({ 'proxy-head-state': '[1,2]' })), {});
  assert.deepEqual(readHeadStateStore(null), {});
  assert.equal(writeHeadStateStore(null), false);
  const failing = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); },
  };
  assert.deepEqual(readHeadStateStore(failing), {});
  assert.equal(writeHeadStateStore(failing, HEAD_STATE_KEY, {}), false);
});

test('headStateHint summarises the per-group head state', () => {
  const stateHint = headStateHint;
  const say = (cn) => cn;
  assert.equal(stateHint({ sortType: 0, showType: true, filterText: '' }, say), '');
  assert.equal(stateHint({ sortType: 1 }, say), '按延迟');
  assert.equal(stateHint({ sortType: 2, showType: false }, say), '按名称 · 精简');
  assert.equal(stateHint({ sortType: 0, filterText: '  jp ' }, say), 'filter: jp');
  assert.equal(stateHint(null, say), '');
});
