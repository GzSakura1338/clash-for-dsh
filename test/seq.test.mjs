import assert from 'node:assert/strict';
import test from 'node:test';
import { applySequence, parseSequenceText, reconcileProxyGroups, selectorIndexOf } from '../src/enhance/seq.js';

test('delete filters by identity and keeps other entries untouched', () => {
  const base = { proxies: [{ name: 'p1' }, { name: 'p2' }, 'p3'] };
  const next = applySequence(base, 'proxies', { delete: ['p2', 'p3'] });
  assert.deepEqual(next.proxies, [{ name: 'p1' }]);
  assert.deepEqual(base.proxies.length, 3);
});

test('prepend overrides an existing name instead of being skipped', () => {
  const base = { proxies: [{ name: 'old', type: 'ss' }] };
  const next = applySequence(base, 'proxies', { prepend: [{ name: 'old', type: 'trojan' }] });
  assert.deepEqual(next.proxies.map((entry) => entry.type), ['trojan', 'ss']);
});

test('groups sequence targets proxy-groups', () => {
  const next = applySequence({ 'proxy-groups': [{ name: 'G', proxies: ['a'] }] }, 'groups', {
    prepend: [{ name: 'G2', type: 'select', proxies: ['a'] }],
  });
  assert.deepEqual(next['proxy-groups'].map((group) => group.name), ['G2', 'G']);
});

test('reconcileProxyGroups feeds added names into the first selector', () => {
  const config = {
    proxies: [{ name: 'new' }, { name: 'old' }],
    'proxy-groups': [
      { name: 'AUTO', type: 'url-test', proxies: ['old'] },
      { name: 'PICK', type: 'Select', proxies: ['old', 'gone'] },
      { name: 'OTHER', type: 'select', proxies: ['old'] },
    ],
  };
  const next = reconcileProxyGroups(config, { added: ['new'], deleted: ['gone'] });
  assert.equal(selectorIndexOf(next), 1);
  assert.deepEqual(next['proxy-groups'][1].proxies, ['new', 'old']);
  assert.deepEqual(next['proxy-groups'][0].proxies, ['old']);
  assert.deepEqual(next['proxy-groups'][2].proxies, ['old']);
});

test('reconcileProxyGroups is a no-op without proxy-groups', () => {
  const config = { proxies: [] };
  assert.equal(reconcileProxyGroups(config, { added: ['x'] }), config);
  assert.equal(selectorIndexOf(config), -1);
});

test('sequence text parsing keeps only the three documented keys', () => {
  const shape = parseSequenceText('prepend:\n  - a\nappend:\n  - b\ndelete:\n  - c\nother: 1\n', 'rules');
  assert.deepEqual(shape, { prepend: ['a'], append: ['b'], delete: ['c'] });
});
