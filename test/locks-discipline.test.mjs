import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { ClashProxyService } from '../src/app/service.js';
import { DEFAULTS } from '../src/infra/config.js';
import { LockTable } from '../src/state/locks.js';
import { RuntimeState } from '../src/state/runtime.js';
import { ProfileStore } from '../src/profile/store.js';
import { TimerRegistry } from '../src/state/timers.js';
import { quietLog, stubEngine, tmpPaths } from './helpers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function serviceSource() {
  return readFile(join(ROOT, 'src/app/service.js'), 'utf8');
}

test('every locked call delegates exactly once and never awaits inside the lock', async () => {
  const source = await serviceSource();
  const calls = [...source.matchAll(/this\.#deps\.locks\.run\((\[[^\]]*\]), ([^\n]+)\)/g)];
  assert.ok(calls.length >= 7, `expected the locked surface, saw ${calls.length}`);
  for (const [, keys, body] of calls) {
    assert.match(keys, /^\[\s*'[a-z]+'/);
    assert.doesNotMatch(body, /await/, `lock body awaits: ${body.trim()}`);
    assert.doesNotMatch(body, /=>\s*\{/, `lock body is a block statement: ${body.trim()}`);
    assert.match(body, /^\(\)\s*=>\s*\w+(\.\w+)?\(/, `lock body is not a single delegation: ${body.trim()}`);
  }
});

test('read endpoints never take the lock table', async () => {
  const source = await serviceSource();
  const reads = [
    'status',
    'getConfig',
    'getSubscription',
    'listProfiles',
    'readProfileFile',
    'getProxies',
    'getTraffic',
    'getConnections',
    'getRules',
    'getLogs',
    'diagnose',
    'systemInfo'
  ];
  const starts = [...source.matchAll(/^  (?:async )?([A-Za-z#]+)\(/gm)];
  for (const name of reads) {
    const index = starts.findIndex((match) => match[1] === name);
    assert.ok(index >= 0, `${name} is missing from the facade`);
    const from = starts[index].index;
    const to = index + 1 < starts.length ? starts[index + 1].index : source.length;
    const body = source.slice(from, to);
    assert.doesNotMatch(body, /locks\.run/, `${name} takes a lock`);
    assert.doesNotMatch(body, /locks\.wait/, `${name} waits on a lock`);
  }
});

test('status stays well under the acceptance latency budget', async () => {
  const paths = await tmpPaths();
  const log = quietLog();
  const deps = {
    ctx: {},
    settings: { ...DEFAULTS },
    log,
    paths,
    store: new ProfileStore({ paths, log }),
    runtime: new RuntimeState({ version: 2 }),
    locks: new LockTable({ log }),
    timers: new TimerRegistry(),
    controllerSecret: () => 'secret'
  };
  await deps.store.load();
  const engine = stubEngine();
  const service = new ClashProxyService({ ...deps, engine });

  const samples = [];
  for (let index = 0; index < 40; index += 1) {
    const started = performance.now();
    const status = await service.status();
    samples.push(performance.now() - started);
    assert.equal(status.state, 'stopped');
  }
  samples.sort((left, right) => left - right);
  const p95 = samples[Math.floor(samples.length * 0.95) - 1];
  assert.ok(p95 < 50, `status p95 was ${p95.toFixed(1)} ms`);
  assert.ok(samples[samples.length - 1] < 100, 'status worst case exceeded 100 ms');
});
