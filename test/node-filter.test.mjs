import assert from 'node:assert/strict';
import test from 'node:test';
import { DELAY_TIMEOUT, classifyDelay, compareDelay, matchNode, parseNodeQuery } from '../client/src/lib/node-filter.js';

test('classifyDelay separates the controller sentinels', () => {
  assert.equal(classifyDelay(undefined), 'untested');
  assert.equal(classifyDelay(-1), 'untested');
  assert.equal(classifyDelay(-2), 'testing');
  assert.equal(classifyDelay(0), 'timeout');
  assert.equal(classifyDelay(DELAY_TIMEOUT), 'timeout');
  assert.equal(classifyDelay(1e6), 'error');
  assert.equal(classifyDelay(210), 'measured');
  assert.equal(classifyDelay(5000, 4000), 'timeout', 'a custom timeout is honoured');
});

test('compareDelay ranks states before magnitudes', () => {
  const order = [120, 0, 1e6, -2, -1].map((value) => classifyDelay(value));
  assert.deepEqual(order, ['measured', 'timeout', 'error', 'testing', 'untested']);
  assert.equal(compareDelay(120, 0) < 0, true, 'a real delay beats a timeout');
  assert.equal(compareDelay(1e6, 0) > 0, true, 'an error ranks below a timeout');
  assert.equal(compareDelay(-1, -2) > 0, true, 'untested ranks below testing');
  assert.equal(compareDelay(100, 250) < 0, true);
});

test('parseNodeQuery understands the delay and type grammars', () => {
  assert.deepEqual(parseNodeQuery('delay>500'), { kind: 'delay', op: '>', token: '500', value: 500 });
  assert.deepEqual(parseNodeQuery('delay<800'), { kind: 'delay', op: '<', token: '800', value: 800 });
  assert.deepEqual(parseNodeQuery('delay=timeout'), { kind: 'delay', op: '=', token: 'timeout', value: 3000 });
  assert.deepEqual(parseNodeQuery('delay=error'), { kind: 'delay', op: '=', token: 'error', value: 1e5 });
  assert.deepEqual(parseNodeQuery('type=Trojan'), { kind: 'type', value: 'trojan' });
  assert.equal(parseNodeQuery('  '), null);
  assert.equal(parseNodeQuery('hk'), null);
});

test('matchNode applies the grammar and falls back to a name match', () => {
  const delays = { fast: 90, slow: 600, dead: 0, err: 1e6, idle: -1 };
  const delayOf = (node) => delays[node.name];
  const nodes = [
    { name: 'fast', type: 'Shadowsocks' },
    { name: 'slow', type: 'Trojan' },
    { name: 'dead', type: 'Trojan' },
    { name: 'err', type: 'Vmess' },
    { name: 'idle', type: 'Vmess' }
  ];
  const pick = (query) => nodes.filter((node) => matchNode(node, query, { delayOf })).map((node) => node.name);
  assert.deepEqual(pick('delay>500'), ['slow', 'err']);
  assert.deepEqual(pick('delay<800'), ['fast', 'slow', 'dead']);
  assert.deepEqual(pick('delay=timeout'), ['dead']);
  assert.deepEqual(pick('delay=error'), ['err']);
  assert.deepEqual(pick('type=trojan'), ['slow', 'dead']);
  assert.deepEqual(pick('sl'), ['slow']);
  assert.deepEqual(pick(''), nodes.map((node) => node.name));
});
