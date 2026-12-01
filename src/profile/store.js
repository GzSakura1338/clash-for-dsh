import fs from 'node:fs/promises';
import path from 'node:path';
import { ClashProxyError } from '../infra/errors.js';
import { readText, writeAtomic } from '../infra/fs-atomic.js';
import { parseYaml, stringifyYaml } from '../infra/yaml.js';
import { assertType, assertUid, newItem, publicItem, OPTION_FIELDS } from './item.js';

const INDEX_HEADER = '# dsh-clash-proxy profiles\n';

export class ProfileStore {
  #paths;
  #log;
  #index = { version: 1, current: '', items: [] };
  #loaded = false;

  constructor({ paths, log }) {
    this.#paths = paths;
    this.#log = log;
  }

  async load() {
    await fs.mkdir(this.#paths.profilesDir, { recursive: true, mode: 0o700 });
    let text;
    try {
      text = await readText(this.#paths.profilesPath);
    } catch (err) {
      throw new ClashProxyError('E_PROFILE_INDEX', 'profile index unreadable', err);
    }
    if (text === undefined) {
      this.#index = { version: 1, current: '', items: [] };
      await this.#save();
      this.#loaded = true;
      return this.snapshot();
    }
    let parsed;
    try {
      parsed = parseYaml(text) ?? {};
    } catch (err) {
      throw new ClashProxyError('E_PROFILE_INDEX', 'profile index is not valid YAML', err);
    }
    this.#index = {
      version: 1,
      current: typeof parsed.current === 'string' ? parsed.current : '',
      items: Array.isArray(parsed.items) ? parsed.items.filter(isItem) : [],
    };
    this.#loaded = true;
    return this.snapshot();
  }

  snapshot() {
    return { current: this.#index.current, items: this.#index.items.map((item) => publicItem(item)) };
  }

  #ensureLoaded() {
    if (!this.#loaded) throw new ClashProxyError('E_STATE', 'profile store not loaded');
  }

  async #save() {
    const body = stringifyYaml({ version: 1, current: this.#index.current, items: this.#index.items });
    await writeAtomic(this.#paths.profilesPath, INDEX_HEADER + body);
  }

  find(uid) {
    this.#ensureLoaded();
    assertUid(uid);
    const item = this.#index.items.find((entry) => entry.uid === uid);
    if (!item) throw new ClashProxyError('E_PROFILE_NOT_FOUND', `profile not found: ${uid}`);
    return item;
  }

  async create({ type, name, url, file }) {
    this.#ensureLoaded();
    const item = newItem({ type, name, url, file });
    this.#index.items.push(item);
    await this.#save();
    if (item.file && !path.isAbsolute(item.file)) {
      await writeAtomic(path.join(this.#paths.profilesDir, item.file), seedFor(item));
    }
    return publicItem(item);
  }

  async patch(uid, patch = {}) {
    this.#ensureLoaded();
    const item = this.find(uid);
    if (patch.name !== undefined) item.name = String(patch.name);
    if (patch.option !== undefined) {
      if (!isMapping(patch.option)) throw new ClashProxyError('E_PROFILE_TYPE', 'option must be a mapping');
      const option = { ...OPTION_FIELDS, ...item.option };
      for (const key of Object.keys(OPTION_FIELDS)) {
        if (patch.option[key] !== undefined) option[key] = patch.option[key];
      }
      item.option = option;
    }
    if (patch.extra !== undefined) item.extra = mergeExtra(item.extra, patch.extra);
    item.updated = Date.now();
    await this.#save();
    return publicItem(item);
  }

  async remove(uid) {
    this.#ensureLoaded();
    const item = this.find(uid);
    if (this.#index.current === uid) throw new ClashProxyError('E_PROFILE_CURRENT', 'cannot remove the current profile');
    this.#index.items = this.#index.items.filter((entry) => entry.uid !== uid);
    await this.#save();
    if (item.file && !path.isAbsolute(item.file)) {
      await fs.rm(path.join(this.#paths.profilesDir, item.file), { force: true });
    }
    return { uid };
  }

  async setCurrent(uid) {
    this.#ensureLoaded();
    if (uid) this.find(uid);
    this.#index.current = uid || '';
    await this.#save();
    return { current: this.#index.current };
  }

  resolveFile(uid) {
    const item = this.find(uid);
    if (!item.file) throw new ClashProxyError('E_PROFILE_NOT_FOUND', `profile has no file: ${uid}`);
    return path.isAbsolute(item.file) ? item.file : path.join(this.#paths.profilesDir, item.file);
  }

  async readFile(uid) {
    this.#ensureLoaded();
    try {
      return await readText(this.resolveFile(uid));
    } catch (err) {
      if (err instanceof ClashProxyError) throw err;
      if (err.code === 'ENOENT') throw new ClashProxyError('E_PROFILE_NOT_FOUND', `profile file missing: ${uid}`);
      throw new ClashProxyError('E_PROFILE_INDEX', `profile file unreadable: ${uid}`, err);
    }
  }

  async writeFile(uid, text) {
    this.#ensureLoaded();
    const item = this.find(uid);
    if (item.type === 'remote') throw new ClashProxyError('E_PROFILE_READONLY', 'remote profiles are replaced by refresh');
    if (typeof text !== 'string') throw new ClashProxyError('E_PROFILE_YAML', 'profile content must be text');
    if (!path.isAbsolute(item.file)) {
      try {
        parseYaml(text);
      } catch (err) {
        throw new ClashProxyError('E_PROFILE_YAML', 'profile content is not valid YAML', err);
      }
    }
    await writeAtomic(this.resolveFile(uid), text);
    item.updated = Date.now();
    await this.#save();
    return { uid, updated: item.updated };
  }

  async replaceFile(uid, text) {
    this.#ensureLoaded();
    const item = this.find(uid);
    await writeAtomic(this.resolveFile(uid), text);
    item.updated = Date.now();
    await this.#save();
    return { uid, updated: item.updated };
  }

  async reorder(uids) {
    this.#ensureLoaded();
    if (!Array.isArray(uids)) throw new ClashProxyError('E_PROFILE_REORDER', 'reorder expects uid array');
    const known = new Set(this.#index.items.map((item) => item.uid));
    if (uids.length !== known.size || new Set(uids).size !== known.size || !uids.every((uid) => known.has(uid))) {
      throw new ClashProxyError('E_PROFILE_REORDER', 'reorder must list every profile exactly once');
    }
    const byUid = new Map(this.#index.items.map((item) => [item.uid, item]));
    this.#index.items = uids.map((uid) => byUid.get(uid));
    await this.#save();
    return { order: uids.map((uid) => assertUid(uid)) };
  }
}

function isItem(value) {
  return value && typeof value === 'object' && typeof value.uid === 'string' && typeof value.type === 'string';
}

const EXTRA_FIELDS = ['upload', 'download', 'total', 'expire'];

function mergeExtra(current, patch) {
  if (!isMapping(patch)) throw new ClashProxyError('E_PROFILE_TYPE', 'extra must be a mapping');
  const extra = { ...(current || {}) };
  for (const key of EXTRA_FIELDS) {
    if (patch[key] === undefined) continue;
    const value = Number(patch[key]);
    if (isFinite(value) && value >= 0) extra[key] = value;
  }
  return extra;
}

function isMapping(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function seedFor(item) {
  if (item.type === 'merge') return '# merge overlay\nproxies: []\nproxy-groups: []\nrules: []\n';
  if (item.type === 'script') return '// profile script\nfunction main(config) { return config; }\n';
  if (item.type === 'rules') return 'prepend: []\nappend: []\ndelete: []\n';
  if (item.type === 'proxies') return 'prepend: []\nappend: []\ndelete: []\n';
  if (item.type === 'groups') return 'prepend: []\nappend: []\ndelete: []\n';
  return '';
}

export function typeOf(item) {
  return assertType(item?.type);
}
