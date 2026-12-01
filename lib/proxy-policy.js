/**
 * Install the process-wide DSH egress proxy policy (global-fetch dispatcher + proxy
 * environment for children), scoped to this DSH process tree.
 *
 * Contract: `lib/INTERFACES.md` §lib/proxy-policy.js. Two details are load-bearing:
 *
 * 1. `@deepseek-ai/dsh-http-proxy` is ESM-only and lives inside the DSH installation,
 *    not in the plugin bundle, so it is loaded with a dynamic `import()` and mapped to
 *    `E_PROXY_POLICY_UNAVAILABLE` when the package cannot be resolved (the service then
 *    falls back to direct/external behaviour per `failMode`).
 * 2. Its `EnvLookup` is `{ get(name) }`, not a plain environment map: the caller
 *    constructs a query object over a snapshot and injects the policy values there.
 *    The library itself publishes/restores `process.env` around the install.
 */

import { ClashProxyError } from './errors.js'

/** Package that owns the real install routine (ESM-only, DSH in-box). */
const PROXY_PACKAGE = '@deepseek-ai/dsh-http-proxy'
/** Loopback names every policy can bypass, matching the library's own list. */
const LOOPBACK_NO_PROXY = Object.freeze(['localhost', '127.0.0.1', '::1', '[::1]'])
/** Env spellings the policy injects into the lookup (both casings, as the library resolves them). */
const PROXY_ENV_NAMES = Object.freeze([
  'http_proxy',
  'HTTP_PROXY',
  'https_proxy',
  'HTTPS_PROXY',
  'all_proxy',
  'ALL_PROXY',
])
/** Bypass-list env spellings, published in both casings. */
const NO_PROXY_ENV_NAMES = Object.freeze(['no_proxy', 'NO_PROXY'])

/**
 * Install the proxy policy from the current environment, with `proxyUrl` injected
 * for every proxy scheme and the loopback bypass list extended by `noProxyExtra`.
 *
 * @param {object} options
 * @param {string} options.proxyUrl proxy URL, e.g. `http://127.0.0.1:7890`.
 * @param {string[]|string} [options.noProxyExtra] additional NO_PROXY hosts/suffixes.
 * @param {(message: string) => void} [options.report] diagnostics sink (library validation messages).
 * @returns {Promise<{ dispose: () => Promise<void>, childEnv: Record<string, string|undefined> }>}
 *   an idempotent disposer restoring the previous dispatcher/policy/environment, and
 *   the `proxyEnvironmentForChild()` overlay for subprocesses.
 */
export async function installProxyPolicy({ proxyUrl, noProxyExtra, report } = {}) {
  const proxyValue = normalizeProxyUrl(proxyUrl)

  /** @type {any} */
  let proxyModule
  try {
    proxyModule = await import(PROXY_PACKAGE)
  } catch (err) {
    throw new ClashProxyError(
      'E_PROXY_POLICY_UNAVAILABLE',
      `cannot load ${PROXY_PACKAGE}; proxy egress policy is unavailable`,
      err,
    )
  }
  if (!proxyModule || typeof proxyModule.installProxyFromEnvironment !== 'function') {
    throw new ClashProxyError(
      'E_PROXY_POLICY_UNAVAILABLE',
      `${PROXY_PACKAGE} does not export installProxyFromEnvironment`,
    )
  }

  const snapshot = snapshotEnvironment()
  const noProxy = buildNoProxy(snapshot, noProxyExtra)
  const lookup = buildEnvLookup(snapshot, proxyValue, noProxy)
  const reportFn = createReport(report, proxyValue)

  /** @type {() => Promise<void>} */
  let restore
  try {
    restore = await proxyModule.installProxyFromEnvironment(lookup, reportFn)
  } catch (err) {
    throw new ClashProxyError(
      'E_PROXY_POLICY_INSTALL',
      `failed to install DSH proxy policy for ${redactProxyUrl(proxyValue)}: ${safeErrorMessage(err)}`,
      err,
    )
  }
  if (typeof restore !== 'function') {
    throw new ClashProxyError(
      'E_PROXY_POLICY_INSTALL',
      'DSH proxy policy install returned no disposer',
    )
  }

  /** @type {Readonly<Record<string, string | undefined>>} */
  let childEnv = {}
  try {
    if (typeof proxyModule.proxyEnvironmentForChild === 'function') {
      const overlay = proxyModule.proxyEnvironmentForChild()
      if (overlay && typeof overlay === 'object') childEnv = overlay
    }
  } catch (err) {
    await restore().catch(() => {})
    throw new ClashProxyError(
      'E_PROXY_POLICY_INSTALL',
      `failed to read child proxy environment: ${safeErrorMessage(err)}`,
      err,
    )
  }

  /** @type {Promise<void> | undefined} */
  let disposePromise
  const dispose = () => {
    if (!disposePromise) {
      disposePromise = (async () => {
        try {
          await restore()
        } catch (err) {
          throw new ClashProxyError(
            'E_PROXY_POLICY_INSTALL',
            `failed to restore DSH proxy policy: ${safeErrorMessage(err)}`,
            err,
          )
        }
      })()
    }
    return disposePromise
  }

  return { dispose, childEnv }
}

/** Snapshot the caller's environment once; the policy values are injected into the lookup. */
function snapshotEnvironment() {
  /** @type {Record<string, string|undefined>} */
  const snapshot = {}
  for (const [name, value] of Object.entries(process.env)) {
    if (typeof value === 'string' && value.length > 0) snapshot[name] = value
  }
  return snapshot
}

/**
 * Build the `{ get(name) }` lookup the library expects: the caller's snapshot with
 * the proxy values and merged bypass list injected under every published spelling.
 *
 * @param {Record<string, string|undefined>} snapshot
 * @param {string} proxyValue
 * @param {string} noProxy
 * @returns {{ get(name: string): { value: string } | undefined }}
 */
function buildEnvLookup(snapshot, proxyValue, noProxy) {
  /** @type {Map<string, string>} */
  const overrides = new Map()
  for (const name of PROXY_ENV_NAMES) overrides.set(name, proxyValue)
  for (const name of NO_PROXY_ENV_NAMES) overrides.set(name, noProxy)

  return {
    get(name) {
      if (typeof name !== 'string') return undefined
      const override = overrides.get(name)
      if (override !== undefined) return { value: override }
      const value = snapshot[name]
      return value === undefined ? undefined : { value }
    },
  }
}

/**
 * Merge the caller's existing NO_PROXY entries, the loopback defaults, and
 * `noProxyExtra` into one comma-separated list. Entries are trimmed and deduplicated
 * case-insensitively, preserving first-seen order and spelling.
 *
 * @param {Record<string, string|undefined>} snapshot
 * @param {string[]|string} noProxyExtra
 * @returns {string}
 */
function buildNoProxy(snapshot, noProxyExtra) {
  /** @type {string[]} */
  const entries = []
  /** @type {Set<string>} */
  const seen = new Set()
  const add = (entry) => {
    const value = entry.trim()
    if (value.length === 0) return
    const key = value.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    entries.push(value)
  }

  for (const name of NO_PROXY_ENV_NAMES) {
    const raw = snapshot[name]
    if (typeof raw !== 'string') continue
    for (const part of raw.split(',')) add(part)
  }
  for (const entry of LOOPBACK_NO_PROXY) add(entry)
  for (const entry of normalizeNoProxyExtra(noProxyExtra)) add(entry)
  return entries.join(',')
}

/**
 * @param {string[]|string} extra
 * @returns {string[]}
 */
function normalizeNoProxyExtra(extra) {
  /** @type {string[]} */
  const out = []
  if (extra === undefined || extra === null) return out
  const raw = Array.isArray(extra) ? extra : String(extra).replace(/,/g, ',').split(',')
  for (const entry of raw) {
    if (typeof entry !== 'string') continue
    for (const part of entry.split(',')) {
      const value = part.trim()
      if (value.length > 0) out.push(value)
    }
  }
  return out
}

/**
 * Validate and normalize the proxy URL.
 *
 * The DSH policy library understands HTTP(S) proxies only; this plugin's external
 * mode is likewise HTTP-only (DESIGN §10), so an unusable value fails fast instead of
 * silently installing a direct policy that belies the configured state.
 *
 * @param {unknown} proxyUrl
 * @returns {string} trimmed proxy URL.
 */
function normalizeProxyUrl(proxyUrl) {
  if (typeof proxyUrl !== 'string' || proxyUrl.trim().length === 0) {
    throw new ClashProxyError('E_PROXY_POLICY_INSTALL', 'proxyUrl must be a non-empty string')
  }
  const trimmed = proxyUrl.trim()
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch (err) {
    throw new ClashProxyError('E_PROXY_POLICY_INSTALL', 'proxyUrl is not a valid URL', err)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ClashProxyError(
      'E_PROXY_POLICY_INSTALL',
      `unsupported proxy scheme ${parsed.protocol}; only http: and https: proxies are supported`,
    )
  }
  if (!parsed.hostname) throw new ClashProxyError('E_PROXY_POLICY_INSTALL', 'proxyUrl has no host')
  return trimmed
}

/**
 * Wrap the caller's report callback so diagnostics can never leak credentials and
 * a throwing callback can never break the install.
 *
 * @param {unknown} report
 * @param {string} proxyValue
 * @returns {(message: string) => void}
 */
function createReport(report, proxyValue) {
  const target = typeof report === 'function' ? report : () => {}
  return (message) => {
    let text = String(message ?? '')
    text = text.split(proxyValue).join(redactProxyUrl(proxyValue))
    text = text.replace(/\/\/([^/\s:@]+):([^/\s@]+)@/g, '//$1:[REDACTED]@')
    text = text.replace(
      /([?&](?:token|access_token|api_key|apikey|auth|password|passwd|secret|sig|signature)=)([^&\s"'#]+)/gi,
      '$1[REDACTED]',
    )
    try {
      target(text)
    } catch {
      // diagnostics must never break policy installation
    }
  }
}

/** Show only scheme://host[:port] of a proxy URL. */
function redactProxyUrl(raw) {
  try {
    const url = new URL(raw)
    return `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ''}`
  } catch {
    return '[proxy]'
  }
}

/** First line of a backend error message; never includes proxy credentials. */
function safeErrorMessage(err) {
  if (err instanceof Error) return `${err.name}: ${String(err.message).split('\n')[0].slice(0, 300)}`
  return String(err).split('\n')[0].slice(0, 300)
}
