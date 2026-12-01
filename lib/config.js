/**
 * Plugin Config schema (DESIGN §6.1), normalization, and data paths (DESIGN §7).
 *
 * `normalizeConfig` never throws: loader-level validation guarantees a sane
 * Config, but hand-edited composition files, HTTP patches, and tool arguments can
 * still carry junk, so every field falls back to its default and every number is
 * clamped to its documented range.
 */
import z from '@deepseek-ai/schemastery'
import os from 'node:os'
import path from 'node:path'

/** Field defaults, exactly as printed in DESIGN §6.1. */
export const DEFAULTS = Object.freeze({
  mode: 'mihomo',
  externalProxyUrl: '',
  profilePath: '',
  subscriptionUrl: '',
  subscriptionUserAgent: '',
  mixedPort: 0,
  clashMode: 'rule',
  autoStart: true,
  failMode: 'open',
  noProxyExtra: Object.freeze([]),
  binaryVersion: 'v1.19.34',
  logLevel: 'info',
  healthIntervalMs: 60000,
  autoUpdateProfileHours: 12,
  testUrl: 'https://www.gstatic.com/generate_204',
})

/** Built-in subscription UA fallback (INTERFACES.md lib/profile.js). */
export const DEFAULT_SUBSCRIPTION_UA = 'clash.meta/v1.19.34'

/**
 * Config schema (schemastery v3). Note: schemastery's object schema has no
 * `.strict()` method (calling it throws at module load), and it keeps unknown
 * keys by default. Unknown composition keys therefore stay visible to the
 * user's config file; `normalizeConfig` only ever reads the known fields.
 */
export const Config = z.object({
  mode: z.union([z.const('mihomo'), z.const('external')]).default(DEFAULTS.mode),
  externalProxyUrl: z.string().default(DEFAULTS.externalProxyUrl),
  profilePath: z.string().default(DEFAULTS.profilePath),
  subscriptionUrl: z.string().default(DEFAULTS.subscriptionUrl),
  subscriptionUserAgent: z.string().default(DEFAULTS.subscriptionUserAgent),
  mixedPort: z.natural().max(65535).default(DEFAULTS.mixedPort),
  clashMode: z.union([z.const('rule'), z.const('global'), z.const('direct')]).default(DEFAULTS.clashMode),
  autoStart: z.boolean().default(DEFAULTS.autoStart),
  failMode: z.union([z.const('open'), z.const('closed')]).default(DEFAULTS.failMode),
  noProxyExtra: z.array(z.string()).default([]),
  binaryVersion: z.string().default(DEFAULTS.binaryVersion),
  logLevel: z.union([z.const('info'), z.const('debug')]).default(DEFAULTS.logLevel),
  healthIntervalMs: z.natural().min(1).default(DEFAULTS.healthIntervalMs),
  autoUpdateProfileHours: z.natural().default(DEFAULTS.autoUpdateProfileHours),
  testUrl: z.string().default(DEFAULTS.testUrl),
})

const enums = {
  mode: ['mihomo', 'external'],
  clashMode: ['rule', 'global', 'direct'],
  failMode: ['open', 'closed'],
  logLevel: ['info', 'debug'],
}

function pickEnum(key, value) {
  return typeof value === 'string' && enums[key].includes(value) ? value : DEFAULTS[key]
}

function pickString(key, value) {
  return typeof value === 'string' ? value.trim() : DEFAULTS[key]
}

function pickNumber(value, fallback, { min = -Infinity, max = Infinity, integer = true } = {}) {
  let n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  if (integer) n = Math.trunc(n)
  if (n < min) n = min
  if (n > max) n = max
  return n
}

/**
 * Merge defaults + coerce fields. Never throws.
 * @param {unknown} config possibly dirty config object.
 * @returns {typeof DEFAULTS & { noProxyExtra: string[] }} plain object.
 */
export function normalizeConfig(config) {
  const input = config && typeof config === 'object' && !Array.isArray(config) ? config : {}

  const noProxyExtra = []
  if (Array.isArray(input.noProxyExtra)) {
    for (const item of input.noProxyExtra) {
      const s = typeof item === 'string' ? item.trim() : ''
      if (s) noProxyExtra.push(s)
    }
  } else if (typeof input.noProxyExtra === 'string') {
    for (const item of input.noProxyExtra.split(',')) {
      const s = item.trim()
      if (s) noProxyExtra.push(s)
    }
  }

  let binaryVersion = pickString('binaryVersion', input.binaryVersion)
  if (!binaryVersion) binaryVersion = DEFAULTS.binaryVersion

  return {
    mode: pickEnum('mode', input.mode),
    externalProxyUrl: pickString('externalProxyUrl', input.externalProxyUrl),
    profilePath: pickString('profilePath', input.profilePath),
    subscriptionUrl: pickString('subscriptionUrl', input.subscriptionUrl),
    subscriptionUserAgent: pickString('subscriptionUserAgent', input.subscriptionUserAgent),
    mixedPort: pickNumber(input.mixedPort, DEFAULTS.mixedPort, { min: 0, max: 65535 }),
    clashMode: pickEnum('clashMode', input.clashMode),
    autoStart: typeof input.autoStart === 'boolean' ? input.autoStart : DEFAULTS.autoStart,
    failMode: pickEnum('failMode', input.failMode),
    noProxyExtra,
    binaryVersion,
    logLevel: pickEnum('logLevel', input.logLevel),
    healthIntervalMs: pickNumber(input.healthIntervalMs, DEFAULTS.healthIntervalMs, { min: 10000 }),
    autoUpdateProfileHours: pickNumber(input.autoUpdateProfileHours, DEFAULTS.autoUpdateProfileHours, { min: 0 }),
    testUrl: pickString('testUrl', input.testUrl) || DEFAULTS.testUrl,
  }
}

/**
 * Expand a leading `~`/`~/` against the user's home directory. Non-strings and
 * empty values become `''`; relative paths are returned as-is (callers that
 * need an absolute path call `path.resolve` themselves).
 * @param {unknown} value
 * @returns {string}
 */
export function expandHomePath(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (!text) return ''
  if (text === '~') return os.homedir()
  if (text.startsWith('~/') || text.startsWith(`~${path.sep}`)) {
    return path.join(os.homedir(), text.slice(2))
  }
  return text
}

/**
 * `$DSH_HOME` root: env override, else `~/.dsh`. A `~`/`~/` prefix in the env
 * value is expanded before resolving.
 * @returns {string}
 */
export function dshHome() {
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.trim()) return path.resolve(expandHomePath(env.trim()))
  return path.join(os.homedir(), '.dsh')
}

/**
 * Data/cache/run locations (DESIGN §7). Pure computation — no mkdir.
 *
 * `runDir` is the mihomo working directory (`-d`): it is also where mihomo
 * writes `geo/`, matching the DESIGN §7 data-dir layout.
 * @returns {{ home: string, dataDir: string, cacheDir: string, runDir: string, logPath: string }}
 */
export function dataPaths() {
  const home = dshHome()
  const dataDir = path.join(home, 'data', 'clash-proxy')
  const cacheDir = path.join(home, 'cache', 'clash-proxy')
  const runDir = dataDir
  const logPath = path.join(dataDir, 'logs', 'clash-proxy.log')
  return Object.freeze({ home, dataDir, cacheDir, runDir, logPath })
}
