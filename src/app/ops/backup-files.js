import path from 'node:path';
import fs from 'node:fs/promises';
import { ClashProxyError } from '../../infra/errors.js';
import { readText } from '../../infra/fs-atomic.js';
import { restoreBundle } from './backup.js';

const NAME_RE = /^backup-[0-9TZ:.-]+(\.json)$/;
const W_OK = 2;

export async function listBackups(deps) {
  const dir = path.join(deps.paths.dataDir, 'backups');
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (error) {
    return { items: [] };
  }
  const items = [];
  for (const name of names) {
    if (!NAME_RE.test(name)) continue;
    const file = path.join(dir, name);
    const stat = await fs.stat(file).catch(() => null);
    if (!stat || !stat.isFile()) continue;
    items.push({ name, bytes: stat.size, createdAt: stat.mtime.toISOString() });
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { items, dir };
}

export async function restoreBackupFile(deps, name) {
  const file = String(name || '').trim();
  if (!NAME_RE.test(file)) throw new ClashProxyError('E_BAD_REQUEST', 'backup name is invalid');
  let text;
  try {
    text = await readText(path.join(deps.paths.dataDir, 'backups', file));
  } catch (error) {
    throw new ClashProxyError('E_NOT_FOUND', 'backup file not found');
  }
  if (text === undefined) throw new ClashProxyError('E_NOT_FOUND', 'backup file not found');
  let bundle;
  try {
    bundle = JSON.parse(text);
  } catch (error) {
    throw new ClashProxyError('E_BACKUP_FORMAT', 'backup file is not json');
  }
  deps.log.info('backup', `restoring ${file}`);
  return restoreBundle(deps, bundle);
}

export async function backupStatus(deps) {
  const dir = path.join(deps.paths.dataDir, 'backups');
  const listed = await listBackups(deps);
  let writable = false;
  try {
    await fs.access(deps.paths.dataDir, W_OK);
    writable = true;
  } catch (error) {
    writable = false;
  }
  const last = listed.items[0] || null;
  return {
    dir,
    count: listed.items.length,
    lastAt: last ? last.createdAt : '',
    lastSize: last ? last.bytes : 0,
    writable,
    autoBackupHours: Number(deps.settings.autoBackupHours) || 0,
  };
}
