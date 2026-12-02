import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { writeBackup, tickAutoBackup } from '../src/app/ops/backup.js';
import { listBackups, restoreBackupFile } from '../src/app/ops/backup-files.js';
import { ProfileStore } from '../src/profile/store.js';
import { DEFAULTS } from '../src/infra/config.js';
import { tmpPaths, quietLog } from './helpers.mjs';

async function deps(overrides = {}) {
  const paths = await tmpPaths();
  const store = new ProfileStore({ paths, log: quietLog() });
  await store.load();
  const calls = [];
  const engine = { calls, async restart() { calls.push('restart'); }, async start() { calls.push('start'); }, async stop() { calls.push('stop'); } };
  return { paths, store, log: quietLog(), settings: { ...DEFAULTS, ...overrides }, engine };
}

test('writeBackup drops a bundle and keeps at most ten', async () => {
  const d = await deps();
  const written = await writeBackup(d);
  assert.match(written.name, /^backup-.*\.json$/);
  const dir = path.dirname(written.file);
  const names = (await fs.readdir(dir)).filter((name) => name.startsWith('backup-'));
  assert.equal(names.length, 1);
  for (let index = 0; index < 12; index += 1) {
    const bundle = await writeBackup(d);
    const stamp = new Date(Date.parse('2026-01-01T00:00:00Z') + index * 1000).toISOString();
    await fs.rename(bundle.file, path.join(dir, `backup-${stamp.replace(/[:.]/g, '-')}.json`));
  }
  const kept = (await fs.readdir(dir)).filter((name) => name.startsWith('backup-'));
  assert.ok(kept.length <= 10, `kept ${kept.length}`);
});

test('tickAutoBackup honours the interval', async () => {
  const d = await deps({ autoBackupHours: 0 });
  assert.equal((await tickAutoBackup(d)).skipped, true);
  const hourly = await deps({ autoBackupHours: 3 });
  const first = await tickAutoBackup(hourly);
  assert.equal(first.skipped, false);
  const second = await tickAutoBackup(hourly);
  assert.equal(second.skipped, true);
  hourly.settings.autoBackupHours = 0;
  assert.equal((await tickAutoBackup(hourly)).skipped, true);
});

test('backups can be listed and restored by name', async () => {
  const d = await deps();
  await d.store.create({ type: 'local', name: 'main' });
  const written = await writeBackup(d);
  const listed = await listBackups(d);
  assert.ok(listed.items.some((item) => item.name === written.name));
  d.store = new ProfileStore({ paths: d.paths, log: quietLog() });
  await d.store.load();
  const restored = await restoreBackupFile(d, written.name);
  assert.ok(restored);
  await assert.rejects(() => restoreBackupFile(d, '../../etc/passwd'), (error) => error.code === 'E_BAD_REQUEST');
  await assert.rejects(() => restoreBackupFile(d, 'backup-2020-01-01T00-00-00-000Z.json'), (error) => error.code === 'E_NOT_FOUND');
});
