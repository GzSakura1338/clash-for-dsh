import assert from 'node:assert/strict';
import test from 'node:test';
import {
  averageOf,
  flagChips,
  chunkList,
  groupChildren,
  groupPlainNodes,
  groupsByName,
  includesText,
  isSubGroupEntry,
  maxOf,
  minOf,
  nodeChips,
  sparklinePoints,
} from '../client/src/groups.js';

const groups = [
  { name: 'GLOBAL', type: 'select', now: 'A', nodes: [{ name: 'A', type: 'Shadowsocks', delay: 90 }, { name: 'SUB' }] },
  { name: 'SUB', type: 'url-test', now: 'B', nodes: [{ name: 'B', type: 'Shadowsocks', delay: 40 }] },
];

test('groupsByName indexes groups and detects nested ones', () => {
  const map = groupsByName(groups);
  assert.deepEqual(Object.keys(map).sort(), ['GLOBAL', 'SUB']);
  assert.equal(isSubGroupEntry({ name: 'SUB' }, map), true);
  assert.equal(isSubGroupEntry({ name: 'A', type: 'Shadowsocks' }, map), false);
  assert.equal(isSubGroupEntry({ name: 'relay', type: 'Relay' }, map), true);
  assert.equal(isSubGroupEntry(null, map), false);
});

test('groupChildren and groupPlainNodes split nested from plain', () => {
  const map = groupsByName(groups);
  assert.deepEqual(groupChildren(groups[0], map).map((node) => node.name), ['SUB']);
  assert.deepEqual(groupPlainNodes(groups[0], map).map((node) => node.name), ['A']);
  const leavesOnly = groupPlainNodes(groups[1], map);
  assert.equal(leavesOnly.length, 1);
  assert.equal(groupChildren(groups[1], map).length, 0);
});

test('nodeChips shows protocol, capability hints and bracketed tags', () => {
  assert.deepEqual(nodeChips({ type: 'Trojan', udp: true, tfo: true }), ['Trojan', 'UDP', 'TFO']);
  assert.deepEqual(nodeChips({ name: 'HK [IEPL]', type: '' }), ['IEPL']);
  assert.deepEqual(nodeChips({ name: 'node', type: 'Direct' }), ['Direct']);
  assert.deepEqual(nodeChips({ name: 'udp-node', type: 'Shadowsocks' }), ['Shadowsocks'], 'a name is not a capability');
  assert.deepEqual(nodeChips({ name: 'plain', type: 'Shadowsocks' }), ['Shadowsocks'], 'no chip is invented');
  assert.equal(nodeChips({ name: 'UDP node', type: '' }).filter((chip) => chip === 'UDP').length, 0);
  assert.equal(nodeChips({ name: 'a [1] [2] [3] [4] [5]' }).length, 4);
});

test('numeric helpers ignore non numbers', () => {
  assert.equal(minOf([3, 1, 2]), 1);
  assert.equal(maxOf([0, 5, 1]), 5);
  assert.equal(averageOf([2, 4]), 3);
  assert.equal(minOf([]), null);
  assert.equal(averageOf(['x']), null);
  assert.equal(averageOf([2, 'x', 4]), 3);
  assert.equal(chunkList([1, 2, 3, 4, 5], 2).length, 3);
  assert.equal(includesText('AbcDef', 'cde'), true);
  assert.equal(includesText('AbcDef', 'zzz'), false);
});

test('sparklinePoints maps values into the padded box', () => {
  assert.equal(sparklinePoints([], 100, 40, 4), '');
  assert.equal(sparklinePoints([0], 100, 40, 4), '50,36');
  const points = sparklinePoints([0, 2, 1], 100, 40, 4).split(' ');
  assert.equal(points.length, 3);
  assert.equal(points[0], '0,36');
  assert.equal(points[1], '50,4');
  assert.equal(points[2], '100,20');
});

test('flagChips lists only the capability flags that are true', () => {
  assert.deepEqual(flagChips({ type: 'Vmess', udp: true, tfo: true }), ['UDP', 'TFO']);
  assert.deepEqual(flagChips({ type: 'Vmess', udp: false }), []);
  assert.deepEqual(flagChips(null), []);
  assert.deepEqual(flagChips({ name: 'udp-node' }), [], 'a name is not a capability');
});
