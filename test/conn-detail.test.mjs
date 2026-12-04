import assert from 'node:assert/strict';
import test from 'node:test';

import { detailRows, liveEntry } from '../client/src/lib/conn-detail.js';

const say = (key) => key;

test('liveEntry keeps the freshly polled copy of the open connection', () => {
  const snapshot = { id: 'c1', host: 'a.example', downSpeed: 0, upload: 10 };
  const fresh = { id: 'c1', host: 'a.example', downSpeed: 2048, upload: 4096 };
  assert.equal(liveEntry(snapshot, [fresh, { id: 'c2' }]), fresh);
  const other = { id: 'c2', host: 'b.example' };
  assert.equal(liveEntry(other, [fresh, other]), other);
});

test('liveEntry falls back to the snapshot when the row is gone', () => {
  const snapshot = { id: 'gone', host: 'a.example' };
  assert.equal(liveEntry(snapshot, [{ id: 'c2' }]), snapshot);
  assert.equal(liveEntry(snapshot, []), snapshot);
  assert.equal(liveEntry(null, [{ id: 'c1' }]), null);
});

test('detailRows lists the fields the reference shows, skipping empties', () => {
  const entry = {
    id: 'c1',
    host: 'a.example',
    destinationIP: '1.2.3.4',
    destinationPort: 443,
    sourceIP: '127.0.0.1',
    sourcePort: 51000,
    network: 'tcp',
    type: 'Shadowsocks',
    rule: 'DOMAIN',
    rulePayload: 'a.example',
    chains: ['GLOBAL', 'node-a'],
    upload: 1024,
    download: 2048,
    downSpeed: 512,
    upSpeed: 0,
    startMs: 1700000000000,
  };
  const rows = detailRows(entry, say, 1700000060000);
  const labels = rows.map((row) => row.key);
  assert.deepEqual(labels, [
    'connHost',
    'connDownload',
    'connUpload',
    'downloadSpeed',
    'uploadSpeed',
    'connChains',
    'connRule',
    'connDuration',
    'connSource',
    'connDestination',
    'connType',
  ]);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  assert.equal(byKey.connHost, 'a.example');
  assert.equal(byKey.connRule, 'DOMAIN(a.example)');
  assert.equal(byKey.connChains, 'GLOBAL / node-a');
  assert.equal(byKey.connSource, '127.0.0.1:51000');
  assert.equal(byKey.connDestination, '1.2.3.4:443');
  assert.equal(byKey.connType, 'Shadowsocks(tcp)');
  assert.equal(byKey.connDuration, '1:00');
});

test('detailRows drops the process row when the controller omits it', () => {
  const rows = detailRows({ id: 'c1', host: 'a.example', startMs: 0 }, say, 1000);
  assert.equal(rows.find((row) => row.key === 'connProcess'), undefined);
  assert.equal(rows.find((row) => row.key === 'connType'), undefined);
});
