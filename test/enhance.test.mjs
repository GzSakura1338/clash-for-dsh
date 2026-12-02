import assert from 'node:assert/strict';
import test from 'node:test';
import { applySequence, parseSequenceText } from '../src/enhance/seq.js';
import { mergeDeep, isMapping } from '../src/enhance/merge.js';
import { runScript } from '../src/enhance/script.js';
import { applyBuiltins } from '../src/enhance/builtin.js';
import { normalizeDns } from '../src/enhance/dns.js';
import { cleanupProxyGroups } from '../src/enhance/cleanup.js';
import { useSort, HANDLE_FIELDS, DEFAULT_FIELDS } from '../src/enhance/field.js';
import { capture, enforce, CONTROL_PLANE } from '../src/enhance/authoritative.js';
import { enhance, ENHANCE_STEPS } from '../src/enhance/pipeline.js';
import fs from 'node:fs/promises';
import { ProfileStore } from '../src/profile/store.js';
import { tmpPaths, quietLog } from './helpers.mjs';

test('sequence override keeps prepend duplicates like Verge', () => {
  const base = { rules: ['A, x', 'B, y', 'C, z'], proxies: [{ name: 'p1' }, { name: 'p2' }] };
  const override = parseSequenceText('delete:\n  - "B, y"\nprepend:\n  - "A, x"\n  - "D, w"\nappend:\n  - "E, v"\n', 'rules');
  const next = applySequence(base, 'rules', override);
  assert.deepEqual(next.rules, ['A, x', 'D, w', 'A, x', 'C, z', 'E, v']);

  const proxyOverride = { prepend: [{ name: 'p2' }], append: [{ name: 'p3' }], delete: [] };
  const proxies = applySequence({ proxies: [{ name: 'p1' }] }, 'proxies', proxyOverride);
  assert.deepEqual(proxies.proxies.map((p) => p.name), ['p2', 'p1', 'p3']);
});

test('sequence parse rejects malformed overlays', () => {
  assert.throws(() => parseSequenceText('- a\n', 'rules'), (err) => err.code === 'E_PROFILE_YAML');
  const shape = parseSequenceText('prepend:\n', 'rules');
  assert.deepEqual(shape, { prepend: [], append: [], delete: [] });
  assert.throws(() => applySequence({}, 'nope', {}), (err) => err.code === 'E_PROFILE_ENHANCE');
});

test('mergeDeep merges mappings, replaces arrays', () => {
  const base = { a: { b: 1, c: 2 }, list: [1, 2], keep: true };
  const patch = { a: { c: 3, d: 4 }, list: [9], extra: 'x' };
  const merged = mergeDeep(base, patch);
  assert.deepEqual(merged, { a: { b: 1, c: 3, d: 4 }, list: [9], keep: true, extra: 'x' });
  assert.equal(isMapping([]), false);
  assert.equal(isMapping(null), false);
});

test('script sandbox applies main() and fails soft', () => {
  const source = 'function main(config) { config.proxies = config.proxies.concat({ name: "added", type: "ss" }); return config; }';
  const result = runScript(source, { proxies: [{ name: 'a', type: 'ss' }] }, 'profile');
  assert.equal(result.ok, true);
  assert.equal(result.config.proxies.length, 2);

  const thrown = runScript('function main() { throw new Error("boom"); }', { proxies: [] });
  assert.equal(thrown.ok, false);
  assert.match(thrown.error, /boom/);
  assert.deepEqual(thrown.config, { proxies: [] });

  assert.equal(runScript('const x = 1;', {}).ok, false);
  assert.equal(runScript('', {}).error, 'script is empty');
  assert.equal(runScript('function main() { return null; }', {}).ok, false);
  assert.equal(typeof runScript('function main(c){ return c; }', { a: 1 }).config.a, 'number');
});

test('builtins lowercase top-level keys and split a hysteria alpn string', () => {
  const config = {
    'Mixed-Port': 7891,
    proxies: [
      { name: 'p', type: 'hysteria', alpn: 'h2, http/1.1' },
      { name: 'q', type: 'Hysteria2', alpn: 'h3' },
    ],
    'proxy-groups': [{ name: 'g', type: 'Select' }],
  };
  const result = applyBuiltins(config, ['lowercase', 'hy_alpn']);
  assert.equal(result.config['Mixed-Port'], undefined);
  assert.equal(result.config['mixed-port'], 7891);
  assert.deepEqual(result.config.proxies[0].alpn, ['h2', 'http/1.1']);
  assert.equal(result.config.proxies[1].alpn, 'h3');
  assert.equal(result.config.proxies[1].type, 'Hysteria2');
  assert.equal(result.notes.length, 2);
  assert.equal(config['Mixed-Port'], 7891);
  assert.deepEqual(config.proxies[0].alpn, 'h2, http/1.1');
});

test('dns normalisation forces enable/listen and disables tun', () => {
  const next = normalizeDns({ tun: { enable: true, stack: 'system' }, dns: { nameserver: ['8.8.8.8'], listen: '0.0.0.0:53' } });
  assert.equal(next.dns.enable, true);
  assert.equal(next.dns.listen, '');
  assert.deepEqual(next.dns.nameserver, ['8.8.8.8']);
  assert.equal(next.tun.enable, false);
  assert.equal(next.tun.stack, 'system');
  const empty = normalizeDns({});
  assert.deepEqual(empty.dns.nameserver, ['223.5.5.5', '119.29.29.29']);
});

test('authoritative capture refuses invalid modes and rewrites control plane', () => {
  assert.throws(() => capture({ clashMode: 'weird' }, { mixed: 7890, controller: 9090 }), (err) => err.code === 'E_MODE');
  const captured = capture({ clashMode: 'global', logLevel: 'debug' }, { mixed: 7890, controller: 9090, controllerSecret: 'abc' });
  assert.equal(captured['mixed-port'], 7890);
  assert.equal(captured['external-controller'], '127.0.0.1:9090');
  assert.equal(captured.secret, 'abc');
  assert.equal(captured.mode, 'global');
  assert.equal(CONTROL_PLANE.includes('tun'), true);

  const hostile = { 'mixed-port': 1, 'external-controller': '0.0.0.0:1', secret: 'x', 'allow-lan': true, 'bind-address': '0.0.0.0', ipv6: true, 'log-level': 'silent', mode: 'direct' };
  const enforced = enforce(hostile, captured);
  assert.equal(enforced['mixed-port'], 7890);
  assert.equal(enforced['allow-lan'], false);
  assert.equal(enforced['bind-address'], '127.0.0.1');
  assert.equal(enforced.ipv6, false);
  assert.equal(enforced['log-level'], 'debug');

  const noController = capture({}, { mixed: 7890, controller: 0 });
  assert.equal(enforce({ 'external-controller': '0.0.0.0:1' }, noController)['external-controller'], '');
});

test('pipeline runs every step in order and survives broken overlays', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();

  const rules = await store.create({ type: 'rules', name: 'seq' });
  await store.writeFile(rules.uid, 'prepend:\n  - "FIRST, DIRECT"\n');
  const merge = await store.create({ type: 'merge', name: 'global' });
  await store.writeFile(merge.uid, 'dns:\n  fake-ip-range: 198.18.0.1/16\nlog-level: silent\n');
  const broken = await store.create({ type: 'merge', name: 'broken' });
  await store.writeFile(broken.uid, 'ok: true\n');
  await fs.writeFile(`${paths.profilesDir}/${broken.uid}.yaml`, 'ok: [\n');
  const script = await store.create({ type: 'script', name: 'global-script' });
  await store.writeFile(script.uid, 'function main(config) { config.extra = 1; return config; }\n');

  const base = {
    proxies: [{ name: 'node', type: 'Hysteria2' }],
    'proxy-groups': [{ name: 'auto', type: 'Select', proxies: ['node'] }, { name: 'empty', type: 'Select', proxies: [] }],
    rules: ['MATCH, auto'],
    'mixed-port': 1111,
    'allow-lan': true,
    'external-controller': '0.0.0.0:2222',
  };

  const result = await enhance({
    base,
    store,
    settings: { clashMode: 'rule', logLevel: 'info' },
    ports: { mixed: 7890, controller: 9090, controllerSecret: 's3cret' },
  });

  assert.deepEqual(result.applied, [...ENHANCE_STEPS]);
  assert.equal(result.config['mixed-port'], 7890);
  assert.equal(result.config['external-controller'], '127.0.0.1:9090');
  assert.equal(result.config.secret, 's3cret');
  assert.equal(result.config['allow-lan'], false);
  assert.equal(result.config.extra, 1);
  assert.equal(result.config.proxies[0].type, 'Hysteria2');
  assert.equal(result.config.rules[0], 'FIRST, DIRECT');
  assert.equal(result.config.rules.length, 2);
  assert.equal(result.config['proxy-groups'].length, 1);
  assert.equal(result.config.dns.enable, true);
  assert.ok(result.errors.length >= 1);
  assert.ok(result.notes.some((note) => note.startsWith('seq rules')));
  assert.ok(result.notes.some((note) => note.startsWith('script <-')));
});

test('pipeline rejects non-mapping base config', async () => {
  await assert.rejects(enhance({ base: [] }), (err) => err.code === 'E_PROFILE_ENHANCE');
  const result = await enhance({ base: { proxies: [] } });
  assert.equal(result.config.dns.enable, true);
  assert.equal(result.config['external-controller'], '');
});

test('cleanup drops group references that no longer resolve', () => {
  const config = {
    proxies: [{ name: 'node-a' }],
    'proxy-providers': { prov: { type: 'http', url: 'http://x' } },
    'proxy-groups': [
      { name: 'g1', type: 'select', proxies: ['node-a', 'gone', 'DIRECT'] },
      { name: 'g2', type: 'select', use: ['prov', 'missing'], proxies: ['unknown-a', 'unknown-b'] },
      { name: 'g3', type: 'select', proxies: ['g1'] },
    ],
  };
  const next = cleanupProxyGroups(config);
  assert.deepEqual(next['proxy-groups'][0].proxies, ['node-a', 'DIRECT']);
  assert.deepEqual(next['proxy-groups'][1].use, ['prov']);
  assert.deepEqual(next['proxy-groups'][1].proxies, ['unknown-a', 'unknown-b']);
  assert.deepEqual(next['proxy-groups'][2].proxies, ['g1']);
  assert.deepEqual(config['proxy-groups'][0].proxies, ['node-a', 'gone', 'DIRECT']);
  assert.deepEqual(cleanupProxyGroups({ proxies: [] }), { proxies: [] });
});

test('dns fills fake-ip-range6 only for ipv6 fake-ip mode', () => {
  const enabled = normalizeDns({ dns: { ipv6: true, 'enhanced-mode': 'fake-ip', 'fake-ip-range6': '  ' } });
  assert.equal(enabled.dns['fake-ip-range6'], '2001:2::0/64');
  const kept = normalizeDns({ dns: { ipv6: true, 'enhanced-mode': 'fake-ip', 'fake-ip-range6': '10.0.0.0/8' } });
  assert.equal(kept.dns['fake-ip-range6'], '10.0.0.0/8');
  const off = normalizeDns({ dns: { ipv6: true, 'enhanced-mode': 'redir-host' } });
  assert.equal(off.dns['fake-ip-range6'], undefined);
  const noV6 = normalizeDns({ dns: { 'enhanced-mode': 'fake-ip' } });
  assert.equal(noV6.dns['fake-ip-range6'], undefined);
});

test('useSort moves control-plane keys first and collection keys last', () => {
  const config = { rules: ['MATCH, G'], 'log-level': 'silent', 'allow-lan': false, tun: { enable: false }, mode: 'global', proxies: [], secret: 's' };
  const keys = Object.keys(useSort(config));
  assert.deepEqual(keys, ['mode', 'allow-lan', 'log-level', 'secret', 'tun', 'proxies', 'rules']);
  assert.deepEqual(HANDLE_FIELDS.slice(0, 3), ['mode', 'redir-port', 'tproxy-port']);
  assert.deepEqual(DEFAULT_FIELDS, ['proxies', 'proxy-providers', 'proxy-groups', 'rule-providers', 'rules']);
  assert.equal(useSort(null), null);
  assert.deepEqual(useSort({}), {});
});

test('profile option merge and script run through applyMerge and the sandbox', async () => {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const base = await store.create({ type: 'local', name: 'base', file: 'base.yaml' });
  await store.writeFile(base.uid, 'proxies:\n  - {name: node, type: ss, server: 1.2.3.4, port: 8388, cipher: aes-128-gcm, password: p}\n');
  const overlay = await store.create({ type: 'merge', name: 'extra' });
  await store.writeFile(overlay.uid, 'Mixed-Port: 9999\ndns:\n  fake-ip-range: 198.18.0.1/16\n');
  const script = await store.create({ type: 'script', name: 'tag' });
  await store.writeFile(script.uid, 'function main(config) { config.tagged = true; return config; }\n');
  await store.setCurrent(base.uid);
  await store.patch(base.uid, { option: { merge: overlay.uid, script: script.uid } });

  const result = await enhance({
    base: { proxies: [] },
    store,
    settings: { clashMode: 'rule', logLevel: 'info' },
    ports: { mixed: 7890, controller: 9090, controllerSecret: 's3cret' },
  });

  assert.equal(result.errors.length, 0);
  assert.ok(result.notes.some((note) => note === `merge(profile) <- ${overlay.uid}`));
  assert.ok(result.notes.some((note) => note === `script(profile) <- ${script.uid}`));
  assert.equal(result.config.tagged, true);
  assert.equal(result.config.dns['fake-ip-range'], '198.18.0.1/16');
  assert.equal(result.config['mixed-port'], 7890);
});
