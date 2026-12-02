import { EDITABLE_FIELDS } from '../../infra/config.js';
import { ClashProxyError } from '../../infra/errors.js';
import { publicItem } from '../../profile/item.js';
import { validatePatch } from '../../infra/normalize.js';
import { writeJson, readText } from '../../infra/fs-atomic.js';
import path from 'node:path';
import fs from 'node:fs/promises';


const FORMAT = 'dsh-clash-proxy.backup';
const VERSION = 1;
const MAX_BYTES = 16 * 1024 * 1024;

export async function exportBundle(deps) {
  const snapshot = await deps.store.load();
  const settings = {};
  for (const field of EDITABLE_FIELDS) settings[field] = deps.settings[field];
  const items = [];
  const files = {};
  for (const item of snapshot.items) {
    const entry = { uid: item.uid, type: item.type, name: item.name, file: item.file };
    if (item.url) entry.url = item.url;
    if (item.extra) entry.extra = { ...item.extra };
    if (item.option) entry.option = { ...item.option };
    items.push(entry);
    if (item.type !== 'remote') files[item.uid] = await deps.store.readFile(item.uid);
  }
  return {
    format: FORMAT,
    version: VERSION,
    generatedAt: new Date().toISOString(),
    settings,
    profiles: { current: snapshot.current, items, files },
  };
}

export async function restoreBundle(deps, body) {
  const bundle = body && typeof body === 'object' ? body : {};
  if (bundle.format !== FORMAT) throw new ClashProxyError('E_BACKUP_FORMAT', 'backup format is not recognised');
  if (bundle.version !== VERSION) throw new ClashProxyError('E_BACKUP_VERSION', `backup version ${bundle.version} is not supported`);
  if (JSON.stringify(bundle).length > MAX_BYTES) throw new ClashProxyError('E_BODY_TOO_LARGE', 'backup is too large');
  const profiles = bundle.profiles && typeof bundle.profiles === 'object' ? bundle.profiles : {};
  const items = Array.isArray(profiles.items) ? profiles.items.slice(0, 200) : [];
  if (!items.length) throw new ClashProxyError('E_BACKUP_EMPTY', 'backup has no profiles');
  const files = profiles.files && typeof profiles.files === 'object' ? profiles.files : {};
  if (bundle.settings && typeof bundle.settings === 'object') {
    await applySettings(deps, bundle.settings);
  }
  let restored = 0;
  for (const entry of items) {
    const type = entry && entry.type;
    const name = entry && entry.name;
    if (!type || !name) continue;
    const text = files[entry.uid];
    const created = await deps.store.create({ type, name, url: entry.url, file: entry.file });
    if (entry.option) await deps.store.patch(created.uid, { option: entry.option });
    if (typeof text === 'string' && created.type !== 'remote') {
      await deps.store.writeFile(created.uid, text);
    }
    restored += 1;
  }
  if (typeof profiles.current === 'string') {
    const itemsNow = (await deps.store.snapshot()).items;
    const match = itemsNow.find((item) => item.name === currentName(items, profiles.current));
    if (match) await deps.store.setCurrent(match.uid);
  }
  return { restored };
}

function currentName(items, uid) {
  const found = items.find((entry) => entry.uid === uid);
  return found ? found.name : '';
}

async function applySettings(deps, patch) {
  const update = {};
  for (const field of EDITABLE_FIELDS) {
    if (patch[field] !== undefined) update[field] = patch[field];
  }
  if (!Object.keys(update).length) return;
  validatePatch(deps.settings, update);
  Object.assign(deps.settings, update);
  await deps.engine.restart();
}

const KEEP_BACKUPS = 10;
const NAME_RE = /^backup-[0-9TZ:.-]+(\.json)$/;
const W_OK = 2;

export async function writeBackup(deps) {
  const bundle = await exportBundle(deps);
  const dir = path.join(deps.paths.dataDir, 'backups');
  await fs.mkdir(dir, { recursive: true });
  const name = `backup-${bundle.generatedAt.replace(/[:.]/g, '-')}.json`;
  const file = path.join(dir, name);
  await writeJson(file, bundle);
  await pruneBackups(dir);
  deps.log.info('backup', `wrote ${name}`);
  return { file, name, generatedAt: bundle.generatedAt };
}

async function pruneBackups(dir) {
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (error) {
    return;
  }
  const backups = names.filter((name) => name.startsWith('backup-') && name.endsWith('.json')).sort().reverse();
  for (const name of backups.slice(KEEP_BACKUPS)) {
    await fs.rm(path.join(dir, name), { force: true }).catch(() => {});
  }
}

export async function tickAutoBackup(deps) {
  const hours = Number(deps.settings.autoBackupHours) || 0;
  if (hours <= 0) return { skipped: true };
  const stampPath = path.join(deps.paths.dataDir, 'backups', 'last.json');
  let last = 0;
  try {
    const text = await readText(stampPath);
    last = Number(JSON.parse(text).at) || 0;
  } catch (error) {}
  const due = last + hours * 3600 * 1000;
  if (Date.now() < due) return { skipped: true, last };
  const written = await writeBackup(deps);
  await writeJson(stampPath, { at: Date.now(), name: written.name }).catch(() => {});
  return { skipped: false, ...written };
}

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
