/**
 * Profile sources and runtime-config synthesis (DESIGN §8.2).
 *
 * The subscription YAML is UNTRUSTED input: a provider can ship listeners, a TLS
 * external controller, DNS servers, tunnels, or tun configuration that would
 * break the loopback-only isolation this plugin promises. `synthesizeRuntimeConfig`
 * therefore overwrites/clears the whole listening surface after parsing while
 * keeping the user's proxies / proxy-groups / rules / providers and unrelated
 * settings.
 *
 * `synthesizeRuntimeConfig`, `parseProfileYaml` and `profileSummary` are
 * synchronous by contract (INTERFACES.md lib/profile.js). The `yaml` package is
 * a static dependency of the plugin host, so this module awaits one dynamic
 * `import('yaml')` at load time (top-level await) and keeps it in a module
 * variable; when the import fails the module still loads and the sync helpers
 * throw `E_YAML_UNAVAILABLE` (the host then degrades to external mode).
 */
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { ClashProxyError, errorCode, errorMessage, redactUrl, urlHost } from './errors.js'
import { dataPaths, DEFAULT_SUBSCRIPTION_UA, expandHomePath } from './config.js'
import { getSubscriptionUrl } from './credentials.js'

const SUBSCRIPTION_TIMEOUT_MS = 15000
const SUBSCRIPTION_CACHE_REUSE_MS = 5 * 60 * 1000
/** Refuse oversized subscription bodies (~16 MiB) to avoid memory pressure. */
const MAX_SUBSCRIPTION_BYTES = 16 * 1024 * 1024
const CACHE_BODY_FILE = 'subscription.yaml'
const CACHE_META_FILE = 'subscription.meta.json'
/** Plain-UDP resolvers used when the profile ships no usable nameserver list. */
const DEFAULT_NAMESERVERS = Object.freeze(['223.5.5.5', '119.29.29.29'])

/**
 * Keys removed outright from the runtime config: every extra controller /
 * inbound TLS / inbound listener / remote-control surface mihomo v1.19.34
 * understands. (See config/config.go RawConfig; the DESIGN §8.2 table is the
 * contract, the additional keys mirror the same attack surface.)
 */
const REMOVED_KEYS = Object.freeze([
  'external-controller-tls',
  'external-controller-tls-cert',
  'external-controller-tls-key',
  'external-controller-tls-cert-path',
  'external-controller-tls-key-path',
  'external-controller-routing-mark',
  'external-controller-unix',
  'external-controller-pipe',
  'external-controller-cors',
  'external-doh-server',
  'external-ui',
  'external-ui-url',
  'external-ui-name',
  'listeners',
  'authentication',
  'profile',
  'tunnels',
  'ss-config',
  'vmess-config',
  'tuic-server',
  'tls',
  'interface-name',
  'routing-mark',
  'iptables',
])

/** Load the `yaml` package once; never throws at module load. */
let yamlModule
let yamlLoadError
try {
  const mod = await import('yaml')
  if (!mod || typeof mod.parse !== 'function' || typeof mod.stringify !== 'function') {
    throw new TypeError('yaml.parse/stringify missing')
  }
  yamlModule = mod
} catch (err) {
  yamlLoadError = err
}

function yaml() {
  if (!yamlModule) {
    throw new ClashProxyError('E_YAML_UNAVAILABLE', `the yaml package is unavailable: ${errorMessage(yamlLoadError)}`, yamlLoadError)
  }
  return yamlModule
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Port helper: integer in 1..65535, else `fallback`/throw. */
function portOf(value) {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : undefined
}

/**
 * Profile timestamps are epoch milliseconds (the service persists them in
 * state.json as numbers); cache metadata keeps ISO strings on disk.
 * @param {unknown} value epoch ms or ISO text
 * @param {number} [fallback] used when the value cannot be parsed
 * @returns {number}
 */
function epochMs(value, fallback = Date.now()) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const parsed = Date.parse(typeof value === 'string' ? value : '')
  return Number.isFinite(parsed) ? parsed : fallback
}

/**
 * Decode a base64 blob that is actually a subscription body. Accepts standard
 * and URL-safe alphabets with whitespace/optional padding.
 * @returns {string | undefined} decoded text when the input looks like base64.
 */
export function tryDecodeBase64(text) {
  if (typeof text !== 'string') return undefined
  const compact = text.replace(/\s+/g, '')
  if (compact.length < 64) return undefined
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) return undefined
  const core = compact.replace(/=+$/, '')
  if (!core || !/^[A-Za-z0-9+/_-]+$/.test(core)) return undefined
  const normalized = core.replace(/-/g, '+').replace(/_/g, '/')
  if (normalized.length % 4 === 1) return undefined // impossible base64 length
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  try {
    const decoded = Buffer.from(padded, 'base64').toString('utf8')
    if (!decoded) return undefined
    // Require text-like output (any C0 control other than tab/newline/CR is a red flag).
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(decoded)) return undefined
    return decoded
  } catch {
    return undefined
  }
}

/**
 * Parse subscription/file text into a mapping, attempting one base64 decode
 * (DESIGN §8.2) when the raw text is not parseable YAML but looks base64.
 * @param {string} text
 * @returns {Record<string, unknown>}
 * @throws ClashProxyError('E_PROFILE_YAML')
 */
export function parseProfileYaml(text) {
  const mod = yaml()
  const raw = typeof text === 'string' ? text : ''
  let parsed
  let parseError
  try {
    parsed = mod.parse(raw)
  } catch (err) {
    parseError = err
  }
  if (isPlainObject(parsed)) return parsed
  const decoded = tryDecodeBase64(raw)
  if (decoded !== undefined) {
    try {
      const second = mod.parse(decoded)
      if (isPlainObject(second)) return second
    } catch (err) {
      parseError = err
    }
  }
  const detail = parseError ? errorMessage(parseError) : 'not a YAML mapping'
  throw new ClashProxyError('E_PROFILE_YAML', `profile YAML could not be parsed: ${detail}`, parseError)
}

/** @returns {string} lowercase hex sha256 of the URL (cache identity, no URL in meta). */
function urlDigest(url) {
  return createHash('sha256').update(url).digest('hex')
}

async function readCacheMeta() {
  try {
    const meta = JSON.parse(await readFile(path.join(dataPaths().cacheDir, CACHE_META_FILE), 'utf8'))
    return isPlainObject(meta) ? meta : {}
  } catch {
    return {}
  }
}

async function readCachedBody(urlHash) {
  const meta = await readCacheMeta()
  if (!isPlainObject(meta) || typeof meta.urlHash !== 'string' || meta.urlHash !== urlHash) return undefined
  const text = await readFile(path.join(dataPaths().cacheDir, CACHE_BODY_FILE), 'utf8').catch(() => undefined)
  if (typeof text !== 'string' || !text) return undefined
  return { text, meta }
}

/**
 * Read a response body with a hard size cap.
 * @returns {Promise<string>}
 */
async function readBodyLimited(res) {
  if (!res.body || typeof res.body.getReader !== 'function') return await res.text()
  const reader = res.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.length
      if (total > MAX_SUBSCRIPTION_BYTES) {
        await reader.cancel().catch(() => {})
        throw new ClashProxyError('E_SUBSCRIPTION_INVALID', `subscription body exceeds ${MAX_SUBSCRIPTION_BYTES} bytes`)
      }
      chunks.push(Buffer.from(value))
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // ignore
    }
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * Download one subscription body.
 * @param {{ ctx?: unknown, url: string, userAgent?: string }} options
 * @returns {Promise<{ text: string, etag?: string, urlHost: string, urlHash: string, notModified?: boolean }>}
 */
export async function fetchSubscription({ ctx, url, userAgent } = {}) {
  if (typeof url !== 'string' || !url.trim()) throw new ClashProxyError('E_NO_PROFILE', 'no subscription URL configured')
  const normalizedUrl = url.trim()
  const urlHash = urlDigest(normalizedUrl)
  const ua = typeof userAgent === 'string' && userAgent.trim() ? userAgent.trim() : DEFAULT_SUBSCRIPTION_UA

  const headers = { 'user-agent': ua, accept: 'text/yaml, application/yaml, text/plain, */*' }
  if (ctx !== undefined) {
    const cached = await readCacheMeta()
    if (isPlainObject(cached) && cached.urlHash === urlHash && typeof cached.etag === 'string' && cached.etag) {
      headers['if-none-match'] = cached.etag
    }
  }

  let res
  try {
    res = await fetch(normalizedUrl, {
      headers,
      signal: AbortSignal.timeout(SUBSCRIPTION_TIMEOUT_MS),
      redirect: 'follow',
    })
  } catch (err) {
    const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError')
    throw new ClashProxyError(
      timedOut ? 'E_SUBSCRIPTION_TIMEOUT' : 'E_SUBSCRIPTION_HTTP',
      `subscription fetch from ${redactUrl(normalizedUrl)} failed: ${errorMessage(err)}`,
      err,
    )
  }

  if (res.status === 304) {
    const cached = await readCachedBody(urlHash)
    if (!cached) throw new ClashProxyError('E_SUBSCRIPTION_HTTP', `subscription at ${redactUrl(normalizedUrl)} answered 304 but no cached body exists`)
    return {
      text: cached.text,
      etag: typeof cached.meta.etag === 'string' ? cached.meta.etag : undefined,
      urlHost: urlHost(normalizedUrl),
      urlHash,
      notModified: true,
    }
  }
  if (!res.ok) {
    throw new ClashProxyError('E_SUBSCRIPTION_HTTP', `subscription at ${redactUrl(normalizedUrl)} returned HTTP ${res.status}`)
  }
  const text = await readBodyLimited(res)
  if (!text || !text.trim()) throw new ClashProxyError('E_SUBSCRIPTION_INVALID', `subscription at ${redactUrl(normalizedUrl)} returned an empty body`)
  const etag = res.headers.get('etag') || undefined
  return { text, etag, urlHost: urlHost(normalizedUrl), urlHash }
}

/**
 * Read a local profile file. A leading `~` is expanded.
 * @param {string} filePath
 * @returns {Promise<{ text: string, updatedAt: string }>}
 */
export async function readLocalProfile(filePath) {
  if (typeof filePath !== 'string' || !filePath.trim()) throw new ClashProxyError('E_NO_PROFILE', 'no profile path configured')
  const resolved = path.resolve(expandHomePath(filePath) || filePath.trim())
  try {
    const text = await readFile(resolved, 'utf8')
    if (!text.trim()) throw new ClashProxyError('E_PROFILE_FILE', `profile file ${resolved} is empty`)
    let updatedAt = new Date().toISOString()
    try {
      const info = await stat(resolved)
      if (info && Number.isFinite(info.mtimeMs)) updatedAt = new Date(info.mtimeMs).toISOString()
    } catch {
      // mtime is cosmetic; keep the observation time.
    }
    return { text, updatedAt }
  } catch (err) {
    if (err instanceof ClashProxyError) throw err
    throw new ClashProxyError('E_PROFILE_FILE', `cannot read profile file ${filePath}: ${errorMessage(err)}`, err)
  }
}

async function writeSubscriptionCache({ text, etag, urlHash, urlHost: host }) {
  const { cacheDir } = dataPaths()
  await mkdir(cacheDir, { recursive: true })
  const bodyPath = path.join(cacheDir, CACHE_BODY_FILE)
  const metaPath = path.join(cacheDir, CACHE_META_FILE)
  const stamp = `${process.pid}-${Date.now()}`
  const bodyTmp = `${bodyPath}.tmp-${stamp}`
  const metaTmp = `${metaPath}.tmp-${stamp}`
  await writeFile(bodyTmp, text, { mode: 0o600 })
  await rename(bodyTmp, bodyPath)
  const meta = {
    updatedAt: new Date().toISOString(),
    etag: etag || null,
    urlHash: urlHash || null,
    urlHost: host || null,
  }
  await writeFile(metaTmp, `${JSON.stringify(meta, null, 2)}\n`, { mode: 0o600 })
  await rename(metaTmp, metaPath)
}

/**
 * Resolve the profile text: subscription (credential store, then config
 * fallback) first, then local file. Cache is reused only for the same URL hash
 * and a short freshness window; a download/parse failure falls back to the last
 * cached body for the same URL when one exists (DESIGN §12).
 * @param {{ ctx?: unknown, config: object, force?: boolean }} options
 * @returns {Promise<{
 *   text: string, source: 'subscription'|'file', updatedAt: number,
 *   etag?: string, urlRedacted?: string, stale?: boolean, error?: { code: string, message: string },
 * }>}
 */
export async function resolveProfileSource({ ctx, config, force = false } = {}) {
  const subscriptionUrl = await resolveSubscriptionUrl(ctx, config)
  if (subscriptionUrl) {
    const urlHash = urlDigest(subscriptionUrl)
    const meta = await readCacheMeta()
    const cachedAt = Date.parse(meta.updatedAt || '')
    const fresh = Number.isFinite(cachedAt) && !force && Date.now() - cachedAt < SUBSCRIPTION_CACHE_REUSE_MS
    if (fresh && typeof meta.urlHash === 'string' && meta.urlHash === urlHash) {
      const cached = await readFile(path.join(dataPaths().cacheDir, CACHE_BODY_FILE), 'utf8').catch(() => undefined)
      if (typeof cached === 'string' && cached) {
        try {
          parseProfileYaml(cached)
          return {
            text: cached,
            source: 'subscription',
            updatedAt: epochMs(meta.updatedAt, cachedAt),
            etag: meta.etag || undefined,
            urlRedacted: redactUrl(subscriptionUrl),
          }
        } catch {
          // Poisoned/legacy cache: fetch a fresh body instead of returning garbage.
        }
      }
    }

    try {
      const fetched = await fetchSubscription({ ctx, url: subscriptionUrl, userAgent: config?.subscriptionUserAgent })
      parseProfileYaml(fetched.text) // validate before caching (keep old profile on bad payload)
      await writeSubscriptionCache(fetched)
      return {
        text: fetched.text,
        source: 'subscription',
        updatedAt: Date.now(),
        etag: fetched.etag,
        urlRedacted: redactUrl(subscriptionUrl),
      }
    } catch (err) {
      if (!(err instanceof ClashProxyError)) throw err
      const stale = await readCachedBody(urlHash)
      if (stale) {
        try {
          parseProfileYaml(stale.text)
          return {
            text: stale.text,
            source: 'subscription',
            updatedAt: epochMs(stale.meta.updatedAt),
            etag: typeof stale.meta.etag === 'string' ? stale.meta.etag : undefined,
            urlRedacted: redactUrl(subscriptionUrl),
            stale: true,
            error: {
              code: errorCode(err),
              message: errorMessage(err),
            },
          }
        } catch {
          // Stale body is unusable; report the fresh failure.
        }
      }
      throw err
    }
  }

  if (config && typeof config.profilePath === 'string' && config.profilePath.trim()) {
    const file = await readLocalProfile(config.profilePath)
    return { text: file.text, source: 'file', updatedAt: epochMs(file.updatedAt) }
  }
  throw new ClashProxyError('E_NO_PROFILE', 'no profile source configured: set a subscription URL (credentials) or profilePath')
}

/**
 * Subscription URL: credential store wins, config `subscriptionUrl` is the
 * fallback. A broken credential read falls back to config instead of failing
 * source resolution.
 */
async function resolveSubscriptionUrl(ctx, config) {
  let stored
  try {
    stored = await getSubscriptionUrl(ctx)
  } catch (err) {
    try {
      if (ctx && typeof ctx.logger === 'function') {
        const logger = ctx.logger('dsh-clash-proxy')
        if (logger && typeof logger.warn === 'function') {
          logger.warn(`subscription credential could not be read: ${errorMessage(err)}`)
        }
      }
    } catch {
      // logging must never mask the fallback
    }
  }
  if (typeof stored === 'string' && stored.trim()) return stored.trim()
  if (config && typeof config.subscriptionUrl === 'string' && config.subscriptionUrl.trim()) return config.subscriptionUrl.trim()
  return undefined
}

/**
 * Build the runtime YAML: parsed source + forced overrides (DESIGN §8.2 table).
 * Synchronous by contract.
 * @param {string} sourceYaml untrusted profile text.
 * @param {{ mixedPort: number, controllerPort: number, controllerSecret: string, mode?: string, logLevel?: string }} options
 * @returns {string} YAML text ready for `mihomo -f`.
 */
export function synthesizeRuntimeConfig(sourceYaml, options = {}) {
  const mod = yaml()
  const source = parseProfileYaml(sourceYaml)

  const mixedPort = portOf(options.mixedPort)
  const controllerPort = portOf(options.controllerPort)
  if (!mixedPort) throw new ClashProxyError('E_INTERNAL', 'synthesizeRuntimeConfig needs mixedPort in 1..65535')
  if (!controllerPort) throw new ClashProxyError('E_INTERNAL', 'synthesizeRuntimeConfig needs controllerPort in 1..65535')
  const controllerSecret =
    typeof options.controllerSecret === 'string' && options.controllerSecret.trim() ? options.controllerSecret.trim() : ''
  if (!controllerSecret) throw new ClashProxyError('E_INTERNAL', 'synthesizeRuntimeConfig needs a non-empty controllerSecret')
  const mode = ['rule', 'global', 'direct'].includes(options.mode) ? options.mode : 'rule'
  const logLevel = ['silent', 'error', 'warning', 'info', 'debug'].includes(options.logLevel) ? options.logLevel : 'info'

  // Shallow clone the whole source, then delete every listening/control surface.
  const out = { ...source }
  for (const key of REMOVED_KEYS) delete out[key]

  // Must stay present and well-formed for mihomo.
  if (!Array.isArray(out.proxies)) out.proxies = []
  if (!Array.isArray(out['proxy-groups'])) out['proxy-groups'] = []
  if (!Array.isArray(out.rules)) out.rules = ['MATCH,DIRECT']

  // Listening surface: exactly one loopback HTTP entry, everything else closed.
  out['mixed-port'] = mixedPort
  out.port = 0
  out['socks-port'] = 0
  out['redir-port'] = 0
  out['tproxy-port'] = 0
  out['allow-lan'] = false
  out['bind-address'] = '127.0.0.1'
  out['external-controller'] = `127.0.0.1:${controllerPort}`
  out.secret = controllerSecret
  out['external-controller-tls'] = ''
  out.listeners = []
  out['external-ui'] = ''
  out['external-ui-url'] = ''
  out.authentication = []
  out.ipv6 = false
  out.mode = mode
  out['log-level'] = logLevel

  // DNS: the internal resolver must stay enabled. mihomo resolves
  // proxy-server names through it and downloads the MMDB that GEOIP rules need;
  // with `enable: false` or an empty nameserver list every `GEOIP,...` profile
  // fails at startup. Hosting a DNS server is what must never happen: an empty
  // `listen` keeps the UDP/TCP DNS listener closed, so nothing off-host can use
  // this resolver.
  const dns = isPlainObject(source.dns) ? { ...source.dns } : {}
  delete dns['listen-host']
  dns.enable = true
  dns.listen = ''
  dns['listen-routing-mark'] = 0
  dns.ipv6 = false
  if (!Array.isArray(dns['default-nameserver']) || dns['default-nameserver'].length === 0) {
    dns['default-nameserver'] = [...DEFAULT_NAMESERVERS]
  }
  if (!Array.isArray(dns.nameserver) || dns.nameserver.length === 0) {
    dns.nameserver = [...DEFAULT_NAMESERVERS]
  }
  out.dns = dns

  // tun: never enable it (no auto-route / interface hijack in a proxy plugin).
  out.tun = { enable: false }

  return `${mod.stringify(out, { lineWidth: 0 })}\n`
}

/**
 * Atomically write the runtime config with mode 0600.
 * @param {{ path: string, text: string }} options
 * @returns {Promise<string>} written absolute path.
 */
export async function writeRuntimeConfig({ path: filePath, text } = {}) {
  if (typeof filePath !== 'string' || !filePath.trim()) throw new ClashProxyError('E_RUNTIME_WRITE', 'runtime config path is required')
  if (typeof text !== 'string') throw new ClashProxyError('E_RUNTIME_WRITE', 'runtime config text must be a string')
  const resolved = path.resolve(filePath.trim())
  const tmp = `${resolved}.tmp-${process.pid}-${Date.now()}`
  try {
    await mkdir(path.dirname(resolved), { recursive: true })
    await writeFile(tmp, text, { mode: 0o600 })
    await rename(tmp, resolved)
    return resolved
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw new ClashProxyError('E_RUNTIME_WRITE', `cannot write runtime config ${resolved}: ${errorMessage(err)}`, err)
  }
}

/**
 * Cheap counts for the UI (never throws). Synchronous by contract.
 * @param {string} yamlText
 * @returns {{ proxies: number, groups: number, rules: number }}
 */
export function profileSummary(yamlText) {
  let parsed
  try {
    parsed = parseProfileYaml(yamlText)
  } catch {
    return { proxies: 0, groups: 0, rules: 0 }
  }
  if (!isPlainObject(parsed)) return { proxies: 0, groups: 0, rules: 0 }
  const count = (value) => (Array.isArray(value) ? value.length : 0)
  return { proxies: count(parsed.proxies), groups: count(parsed['proxy-groups']), rules: count(parsed.rules) }
}

/**
 * Compatibility hook: the YAML handle is already primed at module load, so this
 * only verifies availability. Kept because callers may `await` it once.
 * @returns {Promise<void>}
 */
export async function initProfileModule() {
  yaml()
}
