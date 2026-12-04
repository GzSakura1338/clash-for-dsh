import assert from 'node:assert/strict';
import test from 'node:test';
import { filterConnections, mergeGroupDelays, orderConnections, sortConnections, sortNodes, visibleNodeChips } from '../client/src/lib/ordering.js';
import { buildPayload, formFromConfig, splitNoProxyList, validateForm } from '../client/src/lib/settings-form.js';
import { clearLines, filterLogEntries, levelMatch } from '../client/src/lib/log-filter.js';
import { compileMatcher, filterRules } from '../client/src/lib/filter.js';
import { chainParts, chainText, rateText, rateTotal, ruleText, totalText } from '../client/src/lib/conn-view.js';
import { sayExpire, usageText } from '../client/src/lib/usage.js';
import { copyText } from '../client/src/lib/clipboard.js';
import { dirOfFile } from '../client/src/lib/paths.js';
import { sanitizeLabel } from '../client/src/text.js';
import { effectiveFilter } from '../client/src/lib/ordering.js';
import { envExports, envShells } from '../client/src/lib/env-export.js';

const nodes = [
  { name: 'HK-01', delay: 90 },
  { name: 'AU-01', delay: 320 },
  { name: 'JP-01', delay: 0 },
];

test('sortNodes keeps order by default and sorts by delay or name', () => {
  assert.deepEqual(sortNodes(nodes, 'default').map((n) => n.name), ['HK-01', 'AU-01', 'JP-01']);
  const delayOf = (node) => node.delay;
  assert.deepEqual(sortNodes(nodes, 'delay', delayOf).map((n) => n.name), ['HK-01', 'AU-01', 'JP-01']);
  assert.deepEqual(sortNodes(nodes, 'name').map((n) => n.name), ['AU-01', 'HK-01', 'JP-01']);
});

test('sortNodes treats missing delays as lowest priority', () => {
  const mixed = [{ name: 'b', delay: 120 }, { name: 'a' }, { name: 'c', delay: 40 }];
  assert.deepEqual(sortNodes(mixed, 'delay', (n) => n.delay).map((n) => n.name), ['c', 'b', 'a']);
});

const connections = [
  { id: 'a', network: 'tcp', upload: 10, download: 400, startMs: 5 },
  { id: 'b', network: 'udp', upload: 900, download: 10, startMs: 30 },
  { id: 'c', network: 'tcp', upload: 20, download: 50, startMs: 50 },
];

test('connection filters split transports', () => {
  assert.deepEqual(filterConnections(connections, 'all').map((c) => c.id), ['a', 'b', 'c']);
  assert.deepEqual(filterConnections(connections, 'tcp').map((c) => c.id), ['a', 'c']);
  assert.deepEqual(filterConnections(connections, 'udp').map((c) => c.id), ['b']);
});

test('connection ordering follows verage start and rate orderings', () => {
  assert.deepEqual(sortConnections(connections, 'default').map((c) => c.id), ['c', 'b', 'a']);
  assert.deepEqual(sortConnections(connections, 'upload').map((c) => c.id), ['b', 'c', 'a']);
  assert.deepEqual(sortConnections(connections, 'download').map((c) => c.id), ['a', 'c', 'b']);
  assert.deepEqual(orderConnections(connections, 'tcp', 'download').map((c) => c.id), ['a', 'c']);
});

test('sayExpire counts the days left', () => {
  const future = Math.floor((Date.now() + 12 * 24 * 3600 * 1000) / 1000);
  assert.equal(sayExpire(null, future, true).includes('剩 12 天'), true);
  assert.equal(sayExpire(null, future, false).includes('days left'), true);
});

test('subscription usage flags expired and soon-to-expire plans', () => {
  const now = Date.now();
  const day = 24 * 3600 * 1000;
  const expired = usageText(null, { upload: 1024, download: 2048, total: 10240, expire: (now - day) / 1000 }, true);
  const soon = usageText(null, { total: 10240, expire: (now + 3 * day) / 1000 }, true);
  const later = usageText(null, { total: 10240, expire: (now + 60 * day) / 1000 }, true);
  assert.match(expired, /expired/);
  assert.match(soon, /即将到期/);
  assert.match(later, /到期/);
  assert.match(expired, /3\.0 KB \/ 10\.0 KB/);
});

test('delay merging keeps untouched groups and overwrites the tested one', () => {
  const merged = mergeGroupDelays({ A: { 'JP-01': 10 }, B: {} }, 'B', { 'US-01': 88 });
  assert.deepEqual(merged.A, { 'JP-01': 10 });
  assert.deepEqual(merged.B, { 'US-01': 88 });
});

test('copyText falls back to execCommand when the clipboard API rejects', async () => {
  const calls = [];
  Object.defineProperty(globalThis, 'navigator', {
    value: { clipboard: { writeText: async () => { throw new Error('denied'); } } },
    configurable: true
  });
  globalThis.document = {
    body: { appendChild: (node) => calls.push('append'), removeChild: () => calls.push('remove') },
    createElement: () => ({ style: {}, setAttribute() {}, select() {} }),
    execCommand: (name) => { calls.push(name); return true; }
  };
  assert.equal(await copyText('hello'), true);
  assert.deepEqual(calls, ['append', 'copy', 'remove']);
  Reflect.deleteProperty(globalThis, 'navigator');
  Reflect.deleteProperty(globalThis, 'document');
});

test('dirOfFile understands posix and windows separators', () => {
  assert.equal(dirOfFile('/data/dsh/data/clash-proxy/a.log'), '/data/dsh/data/clash-proxy');
  assert.equal(dirOfFile('C:\\Users\\me\\AppData\\Roaming\\a.log'), 'C:\\Users\\me\\AppData\\Roaming');
  assert.equal(dirOfFile('/a.log'), '');
  assert.equal(dirOfFile(''), '');
});

test('effectiveFilter drops a choice that is gone', () => {
  assert.equal(effectiveFilter(['DOMAIN', 'GEO'], 'GEO'), 'GEO');
  assert.equal(effectiveFilter(['DOMAIN', 'GEO'], 'IPCIDR'), '');
  assert.equal(effectiveFilter([], 'GEO'), '');
});

test('envExports renders each shell flavour', () => {
  const shells = envShells();
  assert.deepEqual(shells, ['none', 'shell', 'cmd', 'powershell', 'fish', 'nushell']);
  const shell = envExports(7897, 'shell');
  assert.match(shell, /export http_proxy=http:\/\/127\.0\.0\.1:7897/);
  assert.match(shell, /export no_proxy=""/);
  const cmd = envExports(7897, 'cmd');
  assert.match(cmd, /set https_proxy=http:\/\/127\.0\.0\.1:7897/);
  const ps = envExports(7897, 'powershell');
  assert.match(ps, /\$env:all_proxy="http:\/\/127\.0\.0\.1:7897"/);
  assert.equal(envExports(7897, 'none'), '');
});

test('sanitizeLabel turns flag sequences into country codes', () => {
  const value = sanitizeLabel('\u{1F1ED}\u{1F1F0} 香港 01');
  assert.equal(value.text, '香港 01');
  assert.equal(value.plain, 'HK 香港 01');
  assert.deepEqual(value.countries, ['HK']);
  assert.deepEqual(value.parts, [
    { kind: 'code', value: 'HK' },
    { kind: 'text', value: ' 香港 01' },
  ]);
});

test('sanitizeLabel strips lone indicators and pictographs', () => {
  assert.equal(sanitizeLabel('\u{1F1EF} 节点').text, '节点');
  assert.equal(sanitizeLabel('\u{1F525} 火焰').text, '火焰');
  assert.deepEqual(sanitizeLabel('\u{1F525}').parts, []);
  assert.equal(sanitizeLabel('\u{1F525}').plain, '');
});

test('sanitizeLabel keeps several regions in order', () => {
  const value = sanitizeLabel('\u{1F1EF}\u{1F1F5} JP-A / \u{1F1FA}\u{1F1F8} US-B');
  assert.deepEqual(value.countries, ['JP', 'US']);
  assert.equal(value.plain, 'JP JP-A / US US-B');
  assert.equal(value.text, 'JP-A / US-B');
});

test('sanitizeLabel degrades gracefully on empty and ascii input', () => {
  assert.equal(sanitizeLabel('').text, '');
  assert.equal(sanitizeLabel('').plain, '');
  assert.equal(sanitizeLabel('direct').plain, 'direct');
  assert.equal(sanitizeLabel(null).plain, '');
  assert.equal(sanitizeLabel(42).plain, '42');
});

test('visibleNodeChips filters blank delays and query matches', () => {
  const nodes = [{ name: 'HK 01', delay: 40 }, { name: 'JP 02', delay: 0 }, { name: 'US 03', delay: null }];
  const delays = { 'HK 01': 40, 'JP 02': 0, 'US 03': null };
  const delayOf = (node) => delays[node.name];
  assert.deepEqual(visibleNodeChips(nodes, { hideUnavailable: true, delayOf }).map((n) => n.name), ['HK 01']);
  const matches = (name, query) => String(name).toLowerCase().indexOf(String(query).toLowerCase()) >= 0;
  assert.deepEqual(visibleNodeChips(nodes, { query: 'jp', matches }).map((n) => n.name), ['JP 02']);
  assert.deepEqual(visibleNodeChips(nodes, { query: 'jp', matches, hideUnavailable: true, delayOf }), []);
  assert.deepEqual(visibleNodeChips(null, {}), []);
  assert.deepEqual(visibleNodeChips(nodes, {}).length, 3);
});

test('connection rate and chain text render dash instead of noise', () => {
  assert.equal(rateText(null, '—'), '—');
  assert.equal(rateText(undefined, '—'), '—');
  assert.equal(rateText(1024), '1.00 KB/s');
  assert.equal(totalText(0), '0.00 B');
  assert.equal(totalText(1536), '1.50 KB');
  assert.equal(rateText(3 * 1024 * 1024), '3.00 MB/s');
  assert.equal(rateTotal({ upload: 10, download: 20 }, 'upSpeed'), 10);
  assert.equal(rateTotal({ upload: 10, download: 20 }, 'downSpeed'), 20);
  assert.equal(rateTotal(null, 'upSpeed'), 0);
  assert.deepEqual(chainParts({ chains: ['G', ' A ', ''] }), ['G', 'A']);
  assert.equal(chainText({ chains: ['G', 'A'] }), 'G → A');
  assert.equal(chainText({}), '—');
  assert.equal(ruleText({ rule: 'MATCH' }), 'MATCH');
  assert.equal(ruleText({ rule: '   ' }, 'dash'), 'dash');
});

test('compileMatcher escapes literals and honours the flags', () => {
  const plain = compileMatcher('a.b', {});
  assert.equal(plain('a.b'), true);
  assert.equal(plain('axb'), false);
  assert.equal(compileMatcher('JP', { sensitive: true })('jp'), false);
  assert.equal(compileMatcher('JP', {})('jp'), true);
  assert.equal(compileMatcher('JP', { whole: true })('JP01'), false);
  assert.equal(compileMatcher('JP', { whole: true })('node JP'), true);
  assert.equal(compileMatcher('(', { regex: true })('('), false);
  assert.equal(compileMatcher('  ', {})('anything'), true);
});

test('filterRules combines the type filter with the query', () => {
  const rules = [
    { type: 'DOMAIN', payload: 'a.example', proxy: 'G' },
    { type: 'DOMAIN-SUFFIX', payload: 'b.example', proxy: 'HK' },
    { type: 'MATCH', payload: '', proxy: 'G' },
  ];
  assert.deepEqual(filterRules(rules, {}).length, 3);
  assert.deepEqual(filterRules(rules, { type: 'DOMAIN' }).map((r) => r.payload), ['a.example']);
  assert.deepEqual(filterRules(rules, { query: 'hk' }).map((r) => r.proxy), ['HK']);
  assert.deepEqual(filterRules(rules, { query: 'example', type: 'DOMAIN-SUFFIX' }).length, 1);
  assert.deepEqual(filterRules(null, { query: 'x' }), []);
});

test('filterLogEntries applies cleared, level, scope and query together', () => {
  const lines = [
    '2026-01-01T00:00:00Z INFO [core] started',
    '2026-01-01T00:00:01Z WARN [core] slow',
    '2026-01-01T00:00:02Z ERROR [egress] policy restore failed',
  ];
  const parse = (line) => {
    const parts = line.split(' ');
    return { level: parts[1].toLowerCase(), scope: parts[2].replace(/[\[\]]/g, ''), message: parts.slice(3).join(' ') };
  };
  assert.equal(filterLogEntries(lines, { parse }).length, 3);
  assert.deepEqual(clearLines(lines, [lines[1]]), [lines[0], lines[2]]);
  assert.deepEqual(filterLogEntries(lines, { parse, level: 'warning' }).map((e) => e.message), ['slow']);
  assert.deepEqual(filterLogEntries(lines, { parse, level: 'error' }).map((e) => e.scope), ['egress']);
  assert.deepEqual(filterLogEntries(lines, { parse, scope: 'core' }).length, 2);
  assert.deepEqual(filterLogEntries(lines, { parse, matches: (m) => m.includes('policy') }).length, 1);
  assert.deepEqual(filterLogEntries(lines, { parse, newestFirst: true }).map((e) => e.scope), ['egress', 'core', 'core']);
  assert.deepEqual(filterLogEntries(['x', 'x'], { cleared: ['x'], parse: (l) => ({ level: 'info', scope: '', message: l }) }).length, 1);
});

test('buildPayload only sends changed, editable settings', () => {
  const config = { mode: 'mihomo', mixedPort: 7890, logLevel: 'info', testSites: [{ name: 'A', url: 'https://a.test' }], scriptTimeoutMs: 2000, autoBackupHours: 0 };
  const form = formFromConfig(config);
  assert.deepEqual(buildPayload(form, config), {});
  assert.deepEqual(buildPayload({ ...form, logLevel: 'debug' }, config), { logLevel: 'debug' });
  assert.deepEqual(buildPayload({ ...form, mixedPort: '' }, config), { mixedPort: 0 });
  assert.deepEqual(buildPayload({ ...form, scriptTimeoutMs: '' }, config), { scriptTimeoutMs: 2000 });
  assert.deepEqual(buildPayload({ ...form, testSites: [{ name: 'B', url: 'https://b.test' }] }, config).testSites, [{ name: 'B', url: 'https://b.test' }]);
  assert.deepEqual(buildPayload({ ...form, logLevel: 'debug' }, config, (key) => key !== 'logLevel'), {});
  assert.deepEqual(buildPayload(null, config), {});
});

test('validateForm reports each malformed field once', () => {
  const t = (key) => key;
  const base = formFromConfig({ mode: 'mihomo' });
  assert.deepEqual(validateForm(base, t), []);
  assert.deepEqual(validateForm({ ...base, mixedPort: '70000' }, t), ['portInvalid']);
  assert.deepEqual(validateForm({ ...base, mixedPort: '1.5' }, t), ['portInvalid']);
  assert.deepEqual(validateForm({ ...base, autoUpdateProfileHours: '-2' }, t), ['hoursInvalid']);
  assert.deepEqual(validateForm({ ...base, healthIntervalMs: 'abc' }, t), ['healthInvalid']);
  assert.deepEqual(validateForm({ ...base, testUrl: 'ftp://x' }, t), ['testUrlInvalid']);
  assert.deepEqual(validateForm({ ...base, externalProxyUrl: 'ftp://x' }, t), ['externalUrlInvalid']);
  assert.deepEqual(validateForm({ ...base, externalProxyUrl: 'socks5://127.0.0.1:7890' }, t), []);
  assert.deepEqual(validateForm({ ...base, testSites: [{ name: '', url: 'https://x' }] }, t), ['testSiteNameInvalid']);
  assert.deepEqual(validateForm({ ...base, testSites: [{ name: 'A', url: 'x' }] }, t), ['testSiteUrlInvalid']);
});
