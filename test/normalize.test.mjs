import { nodeChips } from '../client/src/groups.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeConfig,
  normalizeConnections,
  normalizeDiagnose,
  normalizeProxies,
  normalizeStatus,
  stateLabelKey,
  stateTone,
  statusIsOn,
} from '../client/src/normalize.js';

test('normalizeStatus survives a bare payload', () => {
  const status = normalizeStatus({});
  assert.equal(status.state, 'unknown');
  assert.equal(status.enabled, false);
  assert.equal(status.subscription.configured, false);
  assert.equal(status.subscription.host, '');
  assert.equal(status.policyInstalled, false);
  assert.equal(normalizeStatus(null), null);
  assert.equal(normalizeStatus('nope'), null);
});

test('normalizeStatus derives enabled from state and reads snake_case fallbacks', () => {
  const status = normalizeStatus({
    state: 'starting',
    mixed_port: 7890,
    controller_port: '9090',
    subscription: { host: 'example.org' },
    version: 'v1.19.34',
    uptimeMs: '1500',
    lastError: { code: 'E_STATE', message: 'nope' },
  });
  assert.equal(status.enabled, true);
  assert.equal(status.mixedPort, 7890);
  assert.equal(status.controllerPort, 9090);
  assert.equal(status.kernelVersion, 'v1.19.34');
  assert.equal(status.uptimeMs, 1500);
  assert.equal(status.subscription.configured, true);
  assert.equal(status.subscription.host, 'example.org');
  assert.equal(status.lastError.code, 'E_STATE');
});

test('normalizeProxies drops nameless groups and nameless nodes', () => {
  const proxies = normalizeProxies({
    groups: [
      { name: 'GLOBAL', type: 'select', now: 'A', all: ['A', { name: 'B', delay: 120 }, { delay: 1 }, ''] },
      { type: 'select', all: ['A'] },
      'junk',
    ],
  });
  assert.equal(proxies.groups.length, 1);
  const group = proxies.groups[0];
  assert.deepEqual(group.nodes, [
    { name: 'A', type: '', delay: null },
    { name: 'B', type: '', delay: 120 },
  ]);
  assert.equal(group.now, 'A');
  assert.deepEqual(normalizeProxies(null), { groups: [] });
});

test('normalizeConnections keeps usable rows and totals', () => {
  const value = normalizeConnections({
    uploadTotal: '10',
    downloadTotal: 20,
    connections: [
      { id: 'a', metadata: { host: 'example.org', destinationPort: '443' }, chains: ['P', ''], upload: 5, download: 6, upSpeed: 1, downSpeed: 2, start: '2026-01-02T03:04:05Z' },
      { metadata: {} },
      'junk',
    ],
  });
  assert.equal(value.uploadTotal, 10);
  assert.equal(value.downloadTotal, 20);
  assert.equal(value.connections.length, 1);
  assert.equal(value.connections[0].id, 'a');
  assert.deepEqual(value.connections[0].chains, ['P']);
  assert.equal(value.connections[0].upload, 5);
  assert.match(String(value.connections[0].startMs), /^\d+$/);
});

test('normalizeConfig fills defaults for a bare payload', () => {
  const config = normalizeConfig({});
  assert.equal(config.mode, 'mihomo');
  assert.equal(config.clashMode, 'rule');
  assert.deepEqual(config.noProxyExtra, []);
  assert.equal(normalizeConfig(null), null);
});

test('normalizeDiagnose tolerates a partial report', () => {
  const report = normalizeDiagnose({ checks: [{ name: 'binary', ok: true }] });
  assert.equal(report.checks.length, 1);
  assert.equal(report.checks[0].name, 'binary');
  assert.equal(report.checks[0].ok, true);
  assert.deepEqual(normalizeDiagnose(null)?.checks ?? [], []);
});

test('state helpers map every documented state', () => {
  assert.equal(stateLabelKey('running'), 'stateRunning');
  assert.equal(stateLabelKey('failed'), 'stateFailed');
  assert.equal(stateTone('running'), 'success');
  assert.equal(stateTone('error'), 'error');
  assert.equal(stateTone('stopped'), 'muted');
  assert.equal(statusIsOn({ state: 'running' }), true);
  assert.equal(statusIsOn({ state: 'stopped' }), false);
  assert.equal(statusIsOn(null), false);
});

test('proxy members pick up type, delay and capability flags from the node registry', () => {
  const view = normalizeProxies({
    groups: [{ name: 'GLOBAL', type: 'Selector', now: 'a', all: ['a', 'b', 'ghost'] }],
    nodes: {
      a: { type: 'Vmess', delay: 88, udp: true, tfo: true },
      b: { type: 'Shadowsocks', xudp: true, smux: true },
    },
  });
  const [group] = view.groups;
  assert.equal(group.nodes.length, 3);
  assert.deepEqual(group.nodes[0], { name: 'a', type: 'Vmess', delay: 88, udp: true, tfo: true });
  assert.deepEqual(group.nodes[1], { name: 'b', type: 'Shadowsocks', delay: null, xudp: true, smux: true });
  assert.deepEqual(group.nodes[2], { name: 'ghost', type: '', delay: null }, 'unknown members stay bare');
  const chips = nodeChips(group.nodes[0]);
  assert.deepEqual(chips, ['Vmess', 'UDP', 'TFO']);
});
