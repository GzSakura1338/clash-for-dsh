/**
 * Verge-compatible profile store.
 *
 * Mirrors the persistent shape of Clash Verge Rev (`config/profiles.rs` +
 * `config/prfitem.rs`): a `profiles.yaml` index holding `{ current, items }`
 * and one `<uid>.yaml` file per item under `profiles/`. Item types are the
 * Verge set — `remote | local | merge | script | rules | proxies | groups` —
 * so an existing Verge profile directory can be copied in without translation.
 *
 * This module owns bytes on disk only: no mihomo contact, no HTTP, no config
 * merging. `lib/enhance.js` consumes the items; `lib/service.js` owns the
 * kernel. Writes are atomic (tmp + rename) so a crash never leaves a half
 * written index.
 */

import { randomBytes } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import YAML from 'yaml'

/** Verge item types (`PrfItem::itype`), in display order. */
export const PROFILE_TYPES = ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups']

/** Types whose file content is a YAML document rather than user JS. */
export const YAML_PROFILE_TYPES = new Set(['remote', 'local', 'merge', 'rules', 'proxies', 'groups'])

/** UID prefix per type, matching Verge's `help::get_uid(prefix)` convention. */
const UID_PREFIX = { remote: 'r', local: 'l', merge: 'm', script: 's', rules: 'p', proxies: 'o', groups: 'g' }

/** Fields a caller may set through `update()`. */
const PATCHABLE = new Set(['name', 'desc', 'url', 'option', 'extra', 'selected', 'home'])

const UID_RE = /^[a-z][0-9a-z]{3,31}$/

export class ProfileStoreError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ProfileStoreError'
    this.code = code
  }
}

function fail(code, message) {
  throw new ProfileStoreError(code, message)
}

/** New UID in Verge's shape: type prefix + 8 random hex characters. */
export function newUid(type) {
  const prefix = UID_PREFIX[type] ?? 'p'
  return `${prefix}${randomBytes(4).toString('hex')}`
}

/** Reject anything that could escape the profiles directory. */
export function assertUid(uid) {
  if (typeof uid !== 'string' || !UID_RE.test(uid)) fail('E_PROFILE_UID', `invalid profile uid: ${String(uid)}`)
  return uid
}

function assertType(type) {
  if (!PROFILE_TYPES.includes(type)) fail('E_PROFILE_TYPE', `invalid profile type: ${String(type)}`)
  return type
}

/** Atomic text write: sibling temp file, fsync-free rename, 0600. */
async function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, text, { mode: 0o600 })
  await fs.rename(tmp, file)
}

/**
 * Public view of an item. Subscription URLs and user agents carry credentials,
 * so the API layer never receives them from here.
 */
export function publicItem(item) {
  if (!item) return null
  const { url, option, ...rest } = item
  return { ...rest, urlHost: url ? safeHost(url) : null, option: option ? { ...option, userAgent: undefined } : null }
}

function safeHost(raw) {
  try {
    const url = new URL(raw)
    return url.host || null
  } catch {
    return null
  }
}

export class ProfileStore {
  /** @param {{ dir: string }} options `dir` is the plugin data directory. */
  constructor({ dir }) {
    if (!dir) fail('E_PROFILE_DIR', 'profile store requires a data directory')
    this.dir = dir
    this.indexPath = path.join(dir, 'profiles.yaml')
    this.filesDir = path.join(dir, 'profiles')
    this.current = null
    this.items = []
    this._loaded = false
  }

  async load() {
    await fs.mkdir(this.filesDir, { recursive: true, mode: 0o700 })
    let raw = null
    try {
      raw = await fs.readFile(this.indexPath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    if (raw !== null) {
      const doc = parseIndex(raw)
      this.items = doc.items
      this.current = doc.current
      // A dangling pointer is dropped rather than repaired silently at read time.
      if (this.current && !this.items.some(item => item.uid === this.current)) this.current = null
    }
    this._loaded = true
    return this
  }

  _ensureLoaded() {
    if (!this._loaded) fail('E_PROFILE_UNLOADED', 'profile store must be loaded before use')
  }

  list() {
    this._ensureLoaded()
    return this.items.map(item => ({ ...item }))
  }

  get(uid) {
    this._ensureLoaded()
    assertUid(uid)
    const found = this.items.find(item => item.uid === uid)
    if (!found) fail('E_PROFILE_NOT_FOUND', `no profile with uid ${uid}`)
    return { ...found }
  }

  currentItem() {
    this._ensureLoaded()
    return this.current ? this.get(this.current) : null
  }

  async setCurrent(uid) {
    this._ensureLoaded()
    if (uid === null) {
      this.current = null
      return this.save()
    }
    const item = this.get(uid)
    if (item.type !== 'remote' && item.type !== 'local') {
      fail('E_PROFILE_CURRENT_TYPE', `only remote/local profiles can be current, not ${item.type}`)
    }
    this.current = uid
    return this.save()
  }

  /** Create an item from a URL (remote) or a body (every other type). */
  async create({ type, name, url, content, option } = {}) {
    this._ensureLoaded()
    assertType(type)
    const uid = newUid(type)
    const body = YAML_PROFILE_TYPES.has(type) ? content ?? (url ? null : '{}\n') : content ?? ''
    if (type === 'remote' && !url) fail('E_PROFILE_URL', 'remote profiles need a subscription url')
    if (type === 'remote' && !body) {
      // A remote item starts empty: the fetcher fills it on the first update.
      await this.writeFile(uid, '')
    } else if (body !== null) {
      if (YAML_PROFILE_TYPES.has(type)) parseProfileBody(body, uid)
      await this.writeFile(uid, body)
    }
    const item = {
      uid,
      type,
      name: name?.trim() || defaultName(type, uid),
      file: `${uid}.yaml`,
      url: type === 'remote' ? url : undefined,
      option: option ?? {},
      updated: Date.now(),
    }
    this.items.push(stripUndefined(item))
    await this.save()
    return { ...item }
  }

  async update(uid, patch = {}) {
    this._ensureLoaded()
    const item = this.get(uid)
    for (const [key, value] of Object.entries(patch)) {
      if (!PATCHABLE.has(key)) fail('E_PROFILE_FIELD', `profile field ${key} is not writable`)
      item[key] = value
    }
    const index = this.items.findIndex(entry => entry.uid === uid)
    this.items[index] = stripUndefined(item)
    await this.save()
    return { ...this.items[index] }
  }

  /** Remove an item and its file; clearing the pointer is the caller's choice. */
  async remove(uid) {
    this._ensureLoaded()
    const item = this.get(uid)
    this.items = this.items.filter(entry => entry.uid !== uid)
    if (this.current === uid) this.current = null
    await this.save()
    await fs.rm(path.join(this.filesDir, item.file ?? `${uid}.yaml`), { force: true })
  }

  async readFile(uid) {
    this._ensureLoaded()
    const item = this.get(uid)
    try {
      return await fs.readFile(path.join(this.filesDir, item.file ?? `${uid}.yaml`), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return ''
      throw error
    }
  }

  async writeFile(uid, text) {
    assertUid(uid)
    await fs.mkdir(this.filesDir, { recursive: true, mode: 0o700 })
    const item = this.items.find(entry => entry.uid === uid)
    const file = item?.file ?? `${uid}.yaml`
    await writeAtomic(path.join(this.filesDir, file), text)
  }

  /** Replace file bytes and stamp `updated`, which is what a subscription refresh reports. */
  async replaceFile(uid, text, patch = {}) {
    this._ensureLoaded()
    assertUid(uid)
    await this.writeFile(uid, text)
    return this.update(uid, { ...patch, updated: Date.now() })
  }

  /** Parsed YAML of an item, or `{}` for an empty file. Errors carry the uid. */
  async readYaml(uid) {
    const text = await this.readFile(uid)
    if (!text.trim()) return {}
    return parseProfileBody(text, uid)
  }

  async save() {
    this._ensureLoaded()
    await fs.mkdir(this.dir, { recursive: true, mode: 0o700 })
    const doc = { current: this.current, items: this.items }
    await writeAtomic(this.indexPath, YAML.stringify(doc))
  }
}

function defaultName(type, uid) {
  return `${type === 'remote' ? 'Subscription' : type} ${uid.slice(1, 5)}`
}

function stripUndefined(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined))
}

function parseIndex(raw) {
  let doc
  try {
    doc = YAML.parse(raw)
  } catch (error) {
    fail('E_PROFILE_INDEX', `profiles.yaml is not valid YAML: ${error.message}`)
  }
  if (doc === null || doc === undefined) return { current: null, items: [] }
  if (typeof doc !== 'object' || !Array.isArray(doc.items)) {
    fail('E_PROFILE_INDEX', 'profiles.yaml must be an object with an items array')
  }
  const items = doc.items.map(item => {
    if (!item || typeof item !== 'object') fail('E_PROFILE_INDEX', 'profiles.yaml contains a non-object item')
    assertUid(item.uid)
    assertType(item.type)
    return stripUndefined({ ...item })
  })
  const current = typeof doc.current === 'string' ? doc.current : null
  return { current, items }
}

function parseProfileBody(text, uid) {
  let doc
  try {
    doc = YAML.parse(text)
  } catch (error) {
    fail('E_PROFILE_YAML', `profile ${uid} is not valid YAML: ${error.message}`)
  }
  if (doc !== null && doc !== undefined && typeof doc !== 'object') {
    fail('E_PROFILE_YAML', `profile ${uid} must be a YAML mapping`)
  }
  return doc ?? {}
}
