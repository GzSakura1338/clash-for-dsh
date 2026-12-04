import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import { redact, urlHost, Logger } from '../src/infra/log.js';
import { ClashProxyError, errorCode, errorDetail, ERROR_CODES } from '../src/infra/errors.js';
import { newUid, isUid, UID_RE } from '../src/infra/ids.js';
import { writeAtomic, readText, readJson, writeJson, sha256 } from '../src/infra/fs-atomic.js';
import { parseYaml, stringifyYaml, parseYamlOr } from '../src/infra/yaml.js';
import { Config, DEFAULTS, EDITABLE_FIELDS } from '../src/infra/config.js';
import { normalizeConfig, validatePatch } from '../src/infra/normalize.js';
import { dataPaths, expandHomePath } from '../src/infra/paths.js';
import { tmpPaths } from './helpers.mjs';

test('redact strips credentials and truncates', () => {
  const out = redact('GET https://user:pass@example.com/path?token=abc123 Authorization: Bearer sekrit');
  assert.ok(!out.includes('abc123'));
  assert.ok(!out.includes('sekrit'));
  assert.ok(!out.includes('user:pass'));
  assert.match(out, /https:\/\/\*\*\*@example\.com/);
  assert.equal(redact('x'.repeat(500)).length, 401);
});

test('urlHost returns host or empty string', () => {
  assert.equal(urlHost('https://sub.example.com/a/b'), 'sub.example.com');
  assert.equal(urlHost('nonsense'), '');
});

test('logger keeps a bounded ring of readable lines', () => {
  const log = new Logger({ level: 'debug' });
  log.info('t', 'hello');
  log.error('t', 'boom');
  const lines = log.tail(2);
  assert.equal(lines.length, 2);
  assert.match(lines[1], /ERROR \[t\] boom/);
  log.debug('t', 'debug kept at debug level');
  const debugLine = log.tail(1)[0];
  assert.match(debugLine, /DEBUG \[t\] debug kept at debug level/);
});

test('ClashProxyError keeps known codes and falls back to E_INTERNAL', () => {
  const known = new ClashProxyError('E_PROFILE_UID', 'bad uid');
  assert.equal(errorCode(known), 'E_PROFILE_UID');
  const unknown = new ClashProxyError('E_MADE_UP', 'nope');
  assert.equal(errorCode(unknown), 'E_INTERNAL');
  assert.equal(errorCode(new Error('plain')), 'E_INTERNAL');
  assert.match(errorDetail(new ClashProxyError('E_KERNEL_START', 'outer', new Error('inner: ECONNREFUSED'))), /outer -> inner/);
});

test('error code table is unique and lookup-safe', () => {
  assert.ok(ERROR_CODES.length >= 50);
  assert.equal(new Set(ERROR_CODES).size, ERROR_CODES.length);
});

test('uid generator produces prefixed 4+ character ids', () => {
  const uid = newUid('remote');
  assert.ok(isUid(uid));
  assert.equal(uid[0], 'r');
  assert.ok(UID_RE.test(uid));
  assert.equal(isUid('../etc/passwd'), false);
  assert.equal(isUid('r'), false);
});

test('atomic write roundtrip keeps content and 0600 mode', async () => {
  const paths = await tmpPaths();
  const file = `${paths.dataDir}/inner/values.yaml`;
  await writeAtomic(file, 'a: 1\n');
  assert.equal(await readText(file), 'a: 1\n');
  const stat = await fs.stat(file);
  assert.equal(stat.mode & 0o777, 0o600);
  await writeJson(`${paths.dataDir}/state.json`, { version: 2 });
  assert.deepEqual(await readJson(`${paths.dataDir}/state.json`), { version: 2 });
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('yaml helpers roundtrip and fall back on bad input', () => {
  const doc = { a: [1, 2], b: { c: true } };
  assert.deepEqual(parseYaml(stringifyYaml(doc)), doc);
  assert.deepEqual(parseYamlOr('', { ok: true }), { ok: true });
  assert.throws(() => parseYaml('a: [1'), (err) => err.code === 'E_PROFILE_YAML');
});

test('normalizeConfig fills defaults and clamps numbers', () => {
  const cfg = normalizeConfig({ mode: 'nope', mixedPort: '70000', noProxyExtra: 'a.com, b.com', healthIntervalMs: 10 });
  assert.equal(cfg.mode, DEFAULTS.mode);
  assert.equal(cfg.mixedPort, 65535);
  assert.deepEqual(cfg.noProxyExtra, ['a.com', 'b.com']);
  assert.equal(cfg.healthIntervalMs, 10000);
  assert.deepEqual(normalizeConfig(null).clashMode, 'rule');
});

test('the schema accepts an empty config and isolates array defaults', () => {
  const first = Config({});
  assert.equal(first.testSites.length, 4);
  assert.equal(first.autoStart, true);
  first.testSites.push({ name: 'X', url: 'https://x.test' });
  assert.equal(Config({}).testSites.length, 4, 'a resolved config must not leak into the next one');
  assert.equal(DEFAULTS.testSites.length, 4, 'DEFAULTS must stay frozen');
});

test('validatePatch rejects unknown fields and invalid values', () => {
  const current = normalizeConfig({});
  assert.throws(() => validatePatch(current, { nope: 1 }), (err) => err.code === 'E_CONFIG_FIELD');
  assert.throws(() => validatePatch(current, { clashMode: 'weird' }), (err) => err.code === 'E_CONFIG_VALUE');
  assert.throws(() => validatePatch(current, []), (err) => err.code === 'E_BAD_REQUEST');
  const next = validatePatch(current, { clashMode: 'global', mixedPort: 7890, noProxyExtra: ['x.com'] });
  assert.equal(next.clashMode, 'global');
  assert.equal(next.mixedPort, 7890);
  assert.equal(EDITABLE_FIELDS.includes('subscriptionUrl'), false);
});

test('dataPaths derives a stable layout under DSH_HOME', () => {
  const paths = dataPaths('/tmp/dsh-home');
  assert.equal(paths.dataDir, '/tmp/dsh-home/data/clash-proxy');
  assert.equal(paths.runtimePath, '/tmp/dsh-home/data/clash-proxy/config.generated.yaml');
  assert.equal(paths.profilesDir, '/tmp/dsh-home/data/clash-proxy/profiles');
  assert.equal(expandHomePath('~/x').endsWith('/x'), true);
});
