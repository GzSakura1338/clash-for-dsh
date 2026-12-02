import test from 'node:test';
import assert from 'node:assert/strict';
import { tunnelNames, validateTunnels } from '../src/enhance/tunnels.js';
import { tunnelsOf } from '../src/app/ops/tunnels.js';
import { writeAtomic } from '../src/infra/fs-atomic.js';
import { tmpPaths, quietLog } from './helpers.mjs';

const CONFIG = {
  proxies: [{ name: 'HK-01' }, { name: 'JP-02' }],
  'proxy-groups': [{ name: 'GLOBAL' }]
};

test('tunnel names include proxies, groups and the special ones', () => {
  const names = tunnelNames(CONFIG);
  for (const name of ['HK-01', 'JP-02', 'GLOBAL', 'DIRECT', 'REJECT', 'REJECT-DROP', 'PASS']) {
    assert.ok(names.has(name), `${name} should be known`);
  }
  assert.ok(!names.has('NOPE'));
});

test('valid tunnels and problems are reported separately', () => {
  const result = validateTunnels({
    ...CONFIG,
    tunnels: [
      { network: 'tcp', address: '127.0.0.1', port: 8080, proxy: 'HK-01', target: 'x' },
      { network: 'udp', address: '0.0.0.0', port: 8081, proxy: 'GHOST', target: 'y' },
      { network: '', address: '', port: 0, proxy: '', target: '' }
    ]
  });
  assert.equal(result.total, 3);
  assert.equal(result.valid, 1);
  assert.deepEqual(result.tunnels[0].problems, []);
  assert.deepEqual(result.tunnels[1].problems, ['proxy-missing']);
  assert.deepEqual(result.tunnels[2].problems, ['proxy', 'network', 'address', 'port', 'target']);
});

test('tunnelsOf reads the runtime config', async () => {
  const paths = await tmpPaths();
  await writeAtomic(paths.runtimePath, 'tunnels:\n  - network: tcp\n    address: 127.0.0.1\n    port: 7000\n    proxy: DIRECT\n    target: example.com\n');
  const deps = { paths, log: quietLog() };
  const result = await tunnelsOf(deps);
  assert.equal(result.total, 1);
  assert.equal(result.valid, 1);
  assert.equal(result.tunnels[0].proxy, 'DIRECT');
});

test('a missing runtime config reads as empty', async () => {
  const paths = await tmpPaths();
  const result = await tunnelsOf({ paths, log: quietLog() });
  assert.equal(result.total, 0);
  assert.equal(result.valid, 0);
});
