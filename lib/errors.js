/**
 * Shared error type + redaction helpers for dsh-clash-proxy.
 * Every module in this bundle throws {@link ClashProxyError} with a stable
 * `code`; nothing that reaches logs, tool output, or HTTP responses may carry a
 * secret or a subscription URL with credentials.
 */

/** Error codes used across the bundle. */
export const ERROR_CODES = Object.freeze([
  'E_INTERNAL',
  'E_CREDENTIALS_UNAVAILABLE',
  'E_CREDENTIAL_INVALID',
  'E_BINARY_UNSUPPORTED',
  'E_BINARY_DOWNLOAD',
  'E_BINARY_HTTP',
  'E_BINARY_DIGEST',
  'E_BINARY_CHECKSUM',
  'E_BINARY_GUNZIP',
  'E_BINARY_INSTALL',
  'E_BINARY_NOT_EXECUTABLE',
  'E_BINARY_VERSION',
  'E_SUBSCRIPTION_HTTP',
  'E_SUBSCRIPTION_INVALID',
  'E_SUBSCRIPTION_TIMEOUT',
  'E_NO_PROFILE',
  'E_PROFILE_FILE',
  'E_PROFILE_YAML',
  'E_YAML_UNAVAILABLE',
  'E_RUNTIME_WRITE',
]);

/**
 * Errors raised by this bundle.
 */
export class ClashProxyError extends Error {
  /**
   * @param {string} code stable machine-readable code (`E_*`).
   * @param {string} message human-readable message; must already be redacted.
   * @param {unknown} [cause] underlying error/value.
   */
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'ClashProxyError'
    this.code = typeof code === 'string' && code ? code : 'E_INTERNAL'
    if (cause !== undefined) this.cause = cause
  }
}

/**
 * Extract the stable error code of anything thrown.
 * @param {unknown} err
 * @returns {string} `ClashProxyError` -> its code; everything else -> `'E_INTERNAL'`.
 * Foreign errors (including Node errors that carry their own `code`) are mapped
 * to `E_INTERNAL` so an accidental `ENOENT`/`ECONNRESET` can never be mistaken
 * for one of this bundle's stable codes.
 */
export function errorCode(err) {
  if (err instanceof ClashProxyError) return err.code
  return 'E_INTERNAL'
}

/**
 * Human-readable message of anything thrown (never includes secret unless already redacted).
 * @param {unknown} err
 * @returns {string}
 */
export function errorMessage(err) {
  if (err instanceof Error) return err.message || String(err)
  if (typeof err === 'string') return err
  try {
    return String(err)
  } catch {
    return 'unknown error'
  }
}

/**
 * Message of an error plus the codes/messages of its cause chain.
 *
 * Undici reports every transport problem as `TypeError: fetch failed` and hides
 * the real reason (`ECONNREFUSED`, `ENOTFOUND`, `UND_ERR_CONNECT_TIMEOUT`,
 * certificate errors) one or two `cause` links down. Without this the UI shows
 * an error that cannot be acted on.
 * @param {unknown} err
 * @returns {string}
 */
export function errorDetail(err) {
  const parts = [errorMessage(err)]
  let cursor = err
  for (let depth = 0; depth < 3; depth += 1) {
    const cause = cursor instanceof Error ? cursor.cause : undefined
    if (cause === undefined || cause === null || cause === cursor) break
    const code = cause instanceof Error && typeof cause.code === 'string' ? cause.code : ''
    const message = errorMessage(cause)
    const label = code && !message.includes(code) ? `${code}: ${message}` : message
    if (label) parts.push(label)
    cursor = cause
  }
  return parts.join(' -> ')
}

const USERINFO_RE = /(\b[a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@]+)@/g
const QUERY_SECRET_RE =
  /([?&](?:token|auth|key|api[-_]?key|secret|access[-_]?token|password|passwd|sign|signature|sig|uid) ?= ?)[^&\s#'"]+/gi
const BEARER_RE = /(\b(?:bearer|authorization:\s*bearer)\s+)[^\s'"]+/gi

/**
 * Replace secrets inside arbitrary text (log lines, error messages, URLs).
 * Order matters: nothing already replaced is reprocessed, because replacements
 * are `***`.
 * @param {unknown} text input text (non-strings are stringified).
 * @param {Array<string>} [secrets] literal secret values to scrub.
 * @returns {string}
 */
export function redact(text, secrets) {
  let out = text === null || text === undefined ? '' : typeof text === 'string' ? text : String(text)
  if (Array.isArray(secrets)) {
    for (const secret of secrets) {
      if (typeof secret !== 'string' || secret.length < 4) continue
      while (out.includes(secret)) out = out.split(secret).join('***')
    }
  }
  out = out
    .replace(BEARER_RE, '$1***')
    .replace(USERINFO_RE, '$1***@')
    .replace(QUERY_SECRET_RE, '$1***')
  return out
}

/**
 * Reduce a URL to `scheme://host[:port]`, dropping credentials, path, and query.
 * @param {string} url
 * @returns {string} redacted form, or a fixed placeholder when unparsable.
 */
export function redactUrl(url) {
  if (typeof url !== 'string' || !url) return ''
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.protocol}//${parsed.host}`
    }
    // Non-http(s) (e.g. ss://, vmess://): keep only the scheme.
    return `${parsed.protocol}//***`
  } catch {
    return '***'
  }
}

/**
 * Host of a URL for compact display, or `''`.
 * @param {string} url
 * @returns {string}
 */
export function urlHost(url) {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}
