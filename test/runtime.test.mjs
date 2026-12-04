import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeConfigOf } from '../src/app/ops/runtime.js';
import { writeAtomic } from '../src/infra/fs-atomic.js';
import { tmpPaths } from './helpers.mjs';

test('runtimeConfigOf returns the generated file with its size', async () => {
  const paths = await tmpPaths();
  const text = 'mixed-port: 7890\nproxies: []\n';
  await writeAtomic(paths.runtimePath, text);
  const result = await runtimeConfigOf({ paths });
  assert.equal(result.exists, true);
  assert.equal(result.text, text);
  assert.equal(result.bytes, text.length);
  assert.equal(result.lines, 3);
  assert.equal(result.path, paths.runtimePath);
  assert.match(result.updatedAt, /^\d{4}-\d{2}-\d{2}T/);
});

test('runtimeConfigOf reports an absent file instead of throwing', async () => {
  const paths = await tmpPaths();
  const result = await runtimeConfigOf({ paths });
  assert.equal(result.exists, false);
  assert.equal(result.text, '');
  assert.equal(result.bytes, 0);
  assert.equal(result.lines, 0);
});
