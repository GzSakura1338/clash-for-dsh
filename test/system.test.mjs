import assert from 'node:assert/strict';
import { test } from 'node:test';

import { systemInfo } from '../src/app/ops/system.js';

test('system info describes the container host', () => {
  const info = systemInfo();
  assert.equal(typeof info.platform, 'string');
  assert.ok(info.platform.length > 0);
  assert.ok(info.arch.length > 0);
  assert.ok(info.cpuCount >= 1);
  assert.ok(info.memoryBytes > 0);
  assert.ok(info.uptimeSeconds >= 0);
  assert.match(info.nodeVersion, /^v\d+/);
});

test('system info tolerates a host without a cpu model', () => {
  const info = systemInfo();
  assert.equal(typeof info.cpuModel, 'string');
  assert.deepEqual(Object.keys(info).sort(), [
    'arch', 'cpuCount', 'cpuModel', 'hostname', 'memoryBytes', 'nodeVersion', 'platform', 'release', 'uptimeSeconds',
  ]);
});
