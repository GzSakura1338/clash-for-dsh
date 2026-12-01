import { EDITABLE_FIELDS } from '../../infra/config.js';
import { ClashProxyError } from '../../infra/errors.js';
import { publicItem } from '../../profile/item.js';
import { validatePatch } from '../../infra/normalize.js';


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
