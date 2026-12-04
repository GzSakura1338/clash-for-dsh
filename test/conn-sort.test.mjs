import assert from 'node:assert/strict';
import test from 'node:test';

import { cellValue, compareCells, sortBy, sortIndicator, toggleSorting } from '../client/src/lib/conn-sort.js';

const rows = [
  { id: 'a', host: 'alpha.example', download: 10, upload: 4, startMs: 300, rule: 'DOMAIN-SUFFIX', rulePayload: 'alpha.example' },
  { id: 'b', host: 'beta.example', download: 50, upload: 1, startMs: 100, rule: 'MATCH', rulePayload: '' },
  { id: 'c', host: 'gamma.example', download: 20, upload: 9, startMs: 200, rule: 'GEOIP', rulePayload: 'US' },
];

test('toggleSorting walks ascending, descending, then off', () => {
  const first = toggleSorting(null, 'download');
  assert.deepEqual(first, { field: 'download', desc: false });
  const second = toggleSorting(first, 'download');
  assert.deepEqual(second, { field: 'download', desc: true });
  assert.equal(toggleSorting(second, 'download'), null);
  const switched = toggleSorting(second, 'host');
  assert.deepEqual(switched, { field: 'host', desc: false });
});

test('cellValue reads every visible column, including composed ones', () => {
  const entry = {
    id: 'x',
    host: '',
    destinationIP: '1.2.3.4',
    destinationPort: 443,
    sourceIP: '10.0.0.5',
    sourcePort: 51234,
    chains: ['GLOBAL', 'node-a'],
    rule: 'DOMAIN',
    rulePayload: 'example.com',
    upload: 12,
    download: 34,
    startMs: 1234,
    processPath: '/usr/bin/curl',
    network: 'tcp',
    type: 'Shadowsocks',
  };
  assert.equal(cellValue('host', entry), '1.2.3.4');
  assert.equal(cellValue('rule', entry), 'DOMAIN(example.com)');
  assert.equal(cellValue('chains', entry), 'GLOBAL / node-a');
  assert.equal(cellValue('duration', entry), 1234);
  assert.equal(cellValue('source', entry), '10.0.0.5:51234');
  assert.equal(cellValue('destination', entry), '1.2.3.4:443');
  assert.equal(cellValue('network', entry), 'tcp');
  assert.equal(cellValue('type', entry), 'Shadowsocks');
  assert.equal(cellValue('unknown', entry), '');
});

test('compareCells subtracts numbers and compares text', () => {
  assert.equal(compareCells('download', rows[0], rows[1]), -40);
  assert.equal(compareCells('upload', rows[0], rows[2]), -5);
  assert.ok(compareCells('host', rows[0], rows[1]) < 0);
  assert.equal(compareCells('duration', { startMs: 5 }, { startMs: 5 }), 0);
});

test('sortBy orders a copy and leaves the input untouched', () => {
  const ascending = sortBy(rows, { field: 'download', desc: false });
  assert.deepEqual(ascending.map((row) => row.id), ['a', 'c', 'b']);
  const descending = sortBy(rows, { field: 'download', desc: true });
  assert.deepEqual(descending.map((row) => row.id), ['b', 'c', 'a']);
  assert.deepEqual(rows.map((row) => row.id), ['a', 'b', 'c']);
  assert.deepEqual(sortBy(rows, null).map((row) => row.id), ['a', 'b', 'c']);
  assert.deepEqual(sortBy(null, { field: 'host' }), []);
});

test('sortIndicator marks the active column only', () => {
  assert.equal(sortIndicator({ field: 'host', desc: false }, 'host'), '\u25B2');
  assert.equal(sortIndicator({ field: 'host', desc: true }, 'host'), '\u25BC');
  assert.equal(sortIndicator({ field: 'host', desc: true }, 'download'), '');
  assert.equal(sortIndicator(null, 'host'), '');
});
