/**
 * Runtime-config pipeline: profile YAML -> mihomo config.
 *
 * A reduced port of Clash Verge Rev's enhance chain (`src-tauri/src/enhance/`),
 * with the same ordering guarantees. Clash Verge's chain is, in order:
 * seq items -> GUI control plane -> builtin scripts -> tun -> dns ->
 * global merge/script -> profile merge/script -> control-plane enforce.
 *
 * This container has no TUN and no DNS ownership, so those two stages are
 * absent here; everything else exists, and the enforce stage runs LAST so a
 * subscription or user script can never redirect the kernel the plugin manages.
 *
 * Nothing in this module touches the kernel or the disk: it is a pure
 * `(store contents, settings) -> config` transform, which also makes it
 * testable offline.
 */

import vm from 'node:vm'

/**
 * Fields the plugin owns. Applied after every merge and script, so subscribes
 * and user scripts cannot change the loopback port, the controller, or the
 * mode the panel reports. `verify` is that a later script cannot silently
 * disagree with what `/api/status` told the user.
 */
export const CONTROL_PLANE = ['mixed-port', 'external-controller', 'secret', 'mode', 'log-level', 'allow-lan', 'bind-address', 'ipv6']

/** Sets that accept Verge's `prepend` / `append` / `delete` override objects. */
const SEQ_KEYS = { rules: 'rules', proxies: 'proxies', groups: 'proxy-groups' }

const SCRIPT_TIMEOUT_MS = 2000

export class EnhanceError extends Error {
  constructor(stage, message) {
    super(message)
    this.name = 'EnhanceError'
    this.stage = stage
  }
}

/** Deep merge; mappings recurse, every other value (including arrays) replaces. */
export function mergeDeep(target, source) {
  if (!isMapping(source)) return clone(source)
  const out = isMapping(target) ? { ...target } : {}
  for (const [key, value] of Object.entries(source)) {
    out[key] = isMapping(value) && isMapping(out[key]) ? mergeDeep(out[key], value) : clone(value)
  }
  return out
}

function isMapping(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  if (Array.isArray(value)) return value.map(clone)
  if (isMapping(value)) return mergeDeep({}, value)
  return value
}

/**
 * Apply one Verge sequence override to a config list.
 *
 * Verge semantics: `prepend` and `append` are lists of entries for the
 * top-level key (`rules`, `proxies`, `proxy-groups`); `delete` holds entry
 * names. Proxies and groups are matched by name, rules by their text form.
 */
export function applySequence(config, key, override) {
  const listKey = SEQ_KEYS[key]
  if (!listKey || !isMapping(override)) return config
  const current = Array.isArray(config[listKey]) ? config[listKey] : []
  const deleted = new Set(Array.isArray(override.delete) ? override.delete.map(entryName).filter(Boolean) : [])
  const kept = current.filter(entry => !deleted.has(entryName(entry)))
  const prepend = Array.isArray(override.prepend) ? override.prepend : []
  const append = Array.isArray(override.append) ? override.append : []
  const next = [...prepend, ...kept, ...append]
  return { ...config, [listKey]: next }
}

function entryName(entry) {
  if (typeof entry === 'string') return entry.split(/[,(]/)[0].trim()
  if (isMapping(entry)) return typeof entry.name === 'string' ? entry.name : undefined
  return undefined
}

/**
 * Verge appends proxies introduced by a `proxies` override to the first
 * `select` group so they are reachable without hand-editing groups. A group
 * that is `url-test`/`fallback`/`load-balance` is left alone: adding members
 * there changes selection semantics.
 */
export function appendProxiesToSelector(config, proxyNames) {
  if (!proxyNames.length) return config
  const groups = Array.isArray(config['proxy-groups']) ? config['proxy-groups'] : []
  const target = groups.find(group => isMapping(group) && group.type === 'select')
  if (!target) return config
  const existing = Array.isArray(target.proxies) ? target.proxies : []
  const missing = proxyNames.filter(name => !existing.includes(name))
  if (!missing.length) return config
  const patched = { ...target, proxies: [...existing, ...missing] }
  return { ...config, 'proxy-groups': groups.map(group => (group === target ? patched : group)) }
}

/**
 * Run one user script. Verge scripts export `main(config, profileName)` and
 * return the new config; a thrown error or a non-mapping result is reported and
 * the previous config survives, because the kernel must still start.
 */
export function runScript(source, config, profileName) {
  const logs = []
  const sandbox = {
    console: {
      log: (...args) => logs.push(args.join(' ')),
      warn: (...args) => logs.push(args.join(' ')),
      error: (...args) => logs.push(args.join(' ')),
    },
  }
  const context = vm.createContext(sandbox)
  let outcome
  try {
    const wrapped = `(function () {\n${source}\n; return typeof main === 'function' ? main : null })()`
    const factory = new vm.Script(wrapped, { filename: 'profile-script.js' }).runInContext(context, { timeout: SCRIPT_TIMEOUT_MS })
    if (typeof factory !== 'function') return { ok: false, logs, error: 'script does not define main(config)' }
    outcome = factory(clone(config), profileName)
  } catch (error) {
    return { ok: false, logs, error: error?.message ?? String(error) }
  }
  if (!isMapping(outcome)) return { ok: false, logs, error: 'main() must return a config mapping' }
  return { ok: true, config: outcome, logs }
}

/** Set control-plane keys from settings; undefined settings leave the key alone. */
export function enforceControlPlane(config, settings = {}) {
  const out = { ...config }
  const mapping = {
    'mixed-port': settings.mixedPort,
    'external-controller': settings.externalController,
    secret: settings.controllerSecret,
    mode: settings.clashMode ?? settings.mode,
    'log-level': settings.logLevel,
    'allow-lan': settings.allowLan,
    'bind-address': settings.bindAddress,
    ipv6: settings.ipv6,
  }
  for (const [key, value] of Object.entries(mapping)) {
    if (value === undefined || value === '' || value === null) continue
    out[key] = value
  }
  return out
}

/**
 * Build the runtime config.
 *
 * @param {object} input
 * @param {import('./profile-store.js').ProfileStore} input.store
 * @param {object} input.settings control-plane values (see {@link enforceControlPlane})
 * @param {string[]|undefined} input.mergeUids override order; defaults to every merge item
 * @param {string[]|undefined} input.scriptUids override order; defaults to every script item
 * @param {object} [input.base] fallback base config when no profile is current
 * @returns {Promise<{config: object, notes: string[], errors: {stage: string, message: string}[], applied: {merges: string[], scripts: string[]}>}
 */
export async function enhance({ store, settings = {}, mergeUids, scriptUids, base = {} }) {
  const notes = []
  const errors = []
  const applied = { merges: [], scripts: [] }
  const items = store.list()
  const byType = type => items.filter(item => item.type === type)

  let config = clone(base)
  const current = store.currentItem()
  if (current) {
    config = mergeDeep(config, await store.readYaml(current.uid))
  } else if (!Object.keys(config).length) {
    notes.push('no current profile: runtime config built from settings only')
  }

  // 1. Sequence overrides, in Verge's type order.
  const introduced = []
  for (const seqType of ['rules', 'proxies', 'groups']) {
    for (const item of byType(seqType)) {
      const override = await store.readYaml(item.uid)
      config = applySequence(config, seqType, override)
      if (seqType === 'proxies' && Array.isArray(override.append)) {
        for (const proxy of override.append) {
          const name = entryName(proxy)
          if (name) introduced.push(name)
        }
      }
    }
  }
  config = appendProxiesToSelector(config, introduced)

  // 2. Merges, then scripts, in list order (global files first: Verge's
  //    "global then profile" split collapses to the list order the panel shows).
  const merges = pickUids(byType('merge'), mergeUids)
  for (const item of merges) {
    try {
      config = mergeDeep(config, await store.readYaml(item.uid))
      applied.merges.push(item.uid)
    } catch (error) {
      errors.push({ stage: `merge:${item.uid}`, message: error.message })
    }
  }

  const scripts = pickUids(byType('script'), scriptUids)
  for (const item of scripts) {
    const source = await store.readFile(item.uid)
    if (!source.trim()) continue
    const result = runScript(source, config, item.name ?? item.uid)
    if (!result.ok) {
      errors.push({ stage: `script:${item.uid}`, message: result.error })
      continue
    }
    config = result.config
    applied.scripts.push(item.uid)
    for (const line of result.logs.slice(0, 20)) notes.push(`script:${item.uid}: ${line}`)
  }

  // 3. Enforce last: the panel's reported mode/ports stay authoritative.
  const before = config
  config = enforceControlPlane(config, settings)
  for (const key of CONTROL_PLANE) {
    if (before[key] !== config[key] && before[key] !== undefined) {
      notes.push(`overrode ${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(config[key])}`)
    }
  }

  return { config, notes, errors, applied }
}

function pickUids(items, requested) {
  if (!Array.isArray(requested) || !requested.length) return items
  return requested.map(uid => items.find(item => item.uid === uid)).filter(Boolean)
}
