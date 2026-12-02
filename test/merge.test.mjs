import assert from 'node:assert/strict';
import test from 'node:test';
import { applyMerge, lowercaseKeys, mergeDeep } from '../src/enhance/merge.js';

test('mergeDeep recurses into maps and replaces arrays', () => {
  const base = { dns: { a: 1 }, rules: ['a'], keep: true };
  const merged = mergeDeep(base, { dns: { b: 2 }, rules: ['b'] });
  assert.deepEqual(merged, { dns: { a: 1, b: 2 }, rules: ['b'], keep: true });
});

test('applyMerge lowercases the overlay keys like use_lowercase', () => {
  const next = applyMerge({ 'allow-lan': true }, { 'Mixed-Port': 7891, DNS: { enable: true } });
  assert.equal(next['mixed-port'], 7891);
  assert.deepEqual(next.dns, { enable: true });
  assert.equal(next['allow-lan'], true);
});

test('applyMerge replaces hosts wholesale and extends dns one level', () => {
  const base = { hosts: { 'a.test': '1.1.1.1' }, dns: { 'enhanced-hosts': ['x'], nameserver: ['1.1.1.1'] } };
  const next = applyMerge(base, { hosts: { 'b.test': '2.2.2.2' }, dns: { nameserver: ['8.8.8.8'] } });
  assert.deepEqual(next.hosts, { 'b.test': '2.2.2.2' });
  assert.deepEqual(next.dns, { 'enhanced-hosts': ['x'], nameserver: ['8.8.8.8'] });
});

test('applyMerge keeps proxy lists replaceable but deep merges other maps', () => {
  const base = { proxies: [{ name: 'a' }], 'proxy-groups': [{ name: 'G', proxies: ['a'] }], tun: { enable: false, stack: 'gvisor' } };
  const next = applyMerge(base, { proxies: [{ name: 'b' }], tun: { enable: true } });
  assert.deepEqual(next.proxies, [{ name: 'b' }]);
  assert.deepEqual(next['proxy-groups'], [{ name: 'G', proxies: ['a'] }]);
  assert.deepEqual(next.tun, { enable: true, stack: 'gvisor' });
});

test('lowercaseKeys only touches the top level', () => {
  assert.deepEqual(lowercaseKeys({ 'Proxy-Groups': [{ Name: 'G' }] }), { 'proxy-groups': [{ Name: 'G' }] });
});
