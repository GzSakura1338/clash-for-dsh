import test from 'node:test';
import assert from 'node:assert/strict';
import { runStartupScript } from '../src/kernel/startup-script.js';
import { quietLog } from './helpers.mjs';

test('an empty path does nothing', async () => {
  let called = 0;
  const result = await runStartupScript({ path: '', log: quietLog(), runner: () => { called += 1; } });
  assert.equal(result.ran, false);
  assert.equal(called, 0);
});

test('the configured script runs without a shell', async () => {
  const seen = [];
  const result = await runStartupScript({
    path: '/bin/echo',
    log: quietLog(),
    runner: (file, args, options, callback) => {
      seen.push({ file, args, timeout: options.timeout });
      callback(null, 'hello\n', '');
    }
  });
  assert.equal(result.ran, true);
  assert.equal(result.ok, true);
  assert.deepEqual(seen, [{ file: '/bin/echo', args: [], timeout: 30000 }]);
});

test('a failing script is logged but never throws', async () => {
  const logs = [];
  const result = await runStartupScript({
    path: '/bin/false',
    log: { warn: (scope, message) => logs.push([scope, message]) },
    runner: (file, args, options, callback) => callback(Object.assign(new Error('nope'), { code: 2 }))
  });
  assert.equal(result.ok, false);
  assert.deepEqual(logs[0], ['startup', 'startup script failed: 2']);
});
