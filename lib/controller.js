/**
 * mihomo external-controller client (REST over loopback).
 *
 * Contract: `lib/INTERFACES.md` §lib/controller.js. The controller is bound to
 * `127.0.0.1` by the generated runtime config and authenticated with a random
 * Bearer token; no request ever leaves loopback (the loopback bypass list of
 * the proxy policy keeps this true even when a proxy is installed).
 *
 * Every request is bounded by `AbortSignal.timeout()`; error messages never
 * contain the controller secret.
 */

import { createServer } from 'node:net'
import { ClashProxyError, errorDetail } from './errors.js'

/** Default overall readiness budget used by `waitForController`. */
const DEFAULT_READY_TIMEOUT_MS = 8000
/** Default poll interval used by `waitForController`. */
const DEFAULT_READY_INTERVAL_MS = 100
/** Default per-request budget used by `ControllerClient.request`. */
const DEFAULT_REQUEST_TIMEOUT_MS = 15000
/** Largest error excerpt read from a non-2xx response body. */
const MAX_ERROR_EXCERPT = 200

/** Absolute base path of the REST API surface this client speaks. */
const CONTROLLER_HOST = '127.0.0.1'

/**
 * Ask the OS for a free port on the given loopback host.
 *
 * Opens a temporary `node:net` server, listens on port 0, records the assigned
 * port and closes the server before resolving. There is an inherent race
 * between the close and whoever binds later; the caller's own bind (mihomo or
 * the external controller) is what actually claims the port, and retrying with
 * a fresh port is the documented recovery path.
 *
 * @param {string} [host='127.0.0.1'] loopback host to listen on.
 * @returns {Promise<number>} the assigned TCP port.
 */
export async function pickFreePort(host = CONTROLLER_HOST) {
  return await new Promise((resolve, reject) => {
    /** @type {import('node:net').Server} */
    const server = createServer()
    server.unref()
    const onError = (err) => {
      server.close(() => {})
      reject(err)
    }
    server.once('error', onError)
    server.listen({ port: 0, host, exclusive: true }, () => {
      server.off('error', onError)
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      server.close((err) => {
        if (err) reject(err)
        else if (!port) reject(new ClashProxyError('E_CONTROLLER_PORT', `no free port was assigned on ${host}`))
        else resolve(port)
      })
    })
  })
}

/**
 * Poll `GET /version` until the controller answers, or the deadline passes.
 *
 * A connection refused / reset / timeout / non-2xx / invalid JSON all count as
 * "not ready yet" — mihomo only opens the controller socket once its config
 * has loaded. When the deadline passes the last failure is folded into the
 * message, but never the secret.
 *
 * @param {object} options
 * @param {number} options.port controller port.
 * @param {string} options.secret controller Bearer secret.
 * @param {number} [options.timeoutMs=8000] overall readiness budget.
 * @param {number} [options.intervalMs=100] delay between attempts.
 * @returns {Promise<object>} the parsed `/version` payload.
 */
export async function waitForController({
  port,
  secret,
  timeoutMs = DEFAULT_READY_TIMEOUT_MS,
  intervalMs = DEFAULT_READY_INTERVAL_MS,
} = {}) {
  assertPort(port)
  assertSecret(secret)
  const budget = normalizeBudget(timeoutMs, DEFAULT_READY_TIMEOUT_MS)
  const interval = normalizeInterval(intervalMs, DEFAULT_READY_INTERVAL_MS)
  const baseUrl = controllerBaseUrl(port)
  const deadline = Date.now() + budget
  let lastFailure = 'no response'

  while (true) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    const attemptTimeout = Math.max(25, Math.min(Math.max(interval * 4, 500), remaining))
    try {
      const response = await fetch(`${baseUrl}/version`, {
        method: 'GET',
        headers: authHeaders(secret),
        signal: AbortSignal.timeout(attemptTimeout),
      })
      const text = await response.text()
      if (response.ok) {
        const body = parseJson(text)
        if (body !== undefined && body !== null && typeof body === 'object') return body
        lastFailure = 'invalid JSON from /version'
      } else {
        lastFailure = `HTTP ${response.status} from /version`
      }
    } catch (err) {
      lastFailure = describeTransportFailure(err, secret)
    }
    const pause = Math.min(interval, Math.max(0, deadline - Date.now()))
    if (pause <= 0) break
    await sleep(pause)
  }

  throw new ClashProxyError(
    'E_CONTROLLER_TIMEOUT',
    `mihomo controller on ${CONTROLLER_HOST}:${port} was not ready within ${budget}ms (last: ${lastFailure})`,
  )
}

/**
 * REST client for one running mihomo controller.
 *
 * Each call opens its own short-lived global-`fetch` request against
 * `http://127.0.0.1:<port>`; nothing keeps a socket or dispatcher alive, so
 * `close()` only invalidates the instance.
 */
export class ControllerClient {
  #baseUrl
  #secret
  #closed = false

  /**
   * @param {object} options
   * @param {number} options.port controller port.
   * @param {string} options.secret controller Bearer secret.
   */
  constructor({ port, secret } = {}) {
    assertPort(port)
    if (secret !== undefined && typeof secret !== 'string') throw new TypeError('controller secret must be a string')
    this.#baseUrl = controllerBaseUrl(port)
    this.#secret = secret
  }

  /**
   * Perform one request against the controller API.
   *
   * @param {string} method HTTP method.
   * @param {string} path absolute API path (may carry a query string).
   * @param {unknown} [body] JSON body; omitted when `undefined`.
   * @param {number} [timeoutMs=15000] per-request soft timeout.
   * @returns {Promise<unknown>} parsed JSON body (`undefined` for an empty body).
   */
  async request(method, path, body, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
    if (this.#closed) {
      throw new ClashProxyError('E_CONTROLLER_CLOSED', 'controller client is closed')
    }
    if (typeof method !== 'string' || method.length === 0) throw new TypeError('method must be a non-empty string')
    if (typeof path !== 'string' || !path.startsWith('/')) throw new TypeError('path must start with "/"')
    const budget = normalizeBudget(timeoutMs, DEFAULT_REQUEST_TIMEOUT_MS)
    const headers = authHeaders(this.#secret)
    /** @type {RequestInit} */
    const init = {
      method: method.toUpperCase(),
      headers,
      signal: AbortSignal.timeout(budget),
    }
    if (body !== undefined) {
      headers['content-type'] = 'application/json'
      init.body = JSON.stringify(body)
    }

    let response
    try {
      response = await fetch(`${this.#baseUrl}${path}`, init)
    } catch (err) {
      throw this.#transportError(method, path, budget, err)
    }

    let text
    try {
      text = await response.text()
    } catch (err) {
      // A response that aborts while its body is being read timed out too.
      throw this.#transportError(method, path, budget, err)
    }
    if (!response.ok) {
      const error = new ClashProxyError(
        'E_CONTROLLER_HTTP',
        `controller ${init.method} ${path} failed with HTTP ${response.status}` +
          (text ? `: ${this.#sanitizeExcerpt(text)}` : ''),
      )
      // The status is contractually "attached" to the failure; keep it on the
      // error object without widening the shared error class signature.
      error.status = response.status
      throw error
    }

    if (text.length === 0) return undefined
    try {
      return JSON.parse(text)
    } catch {
      throw new ClashProxyError(
        'E_CONTROLLER_HTTP',
        `controller ${init.method} ${path} returned invalid JSON (HTTP ${response.status})`,
      )
    }
  }

  /** GET `/version`. */
  async version() {
    return this.request('GET', '/version')
  }

  /** GET `/configs`. */
  async configs() {
    return this.request('GET', '/configs')
  }

  /** GET `/proxies`. */
  async proxies() {
    return this.request('GET', '/proxies')
  }

  /** GET `/rules`. */
  async rules() {
    return this.request('GET', '/rules')
  }

  /** GET `/connections` — active connection table plus lifetime traffic totals. */
  async connections() {
    return this.request('GET', '/connections')
  }

  /**
   * Close every active connection (`DELETE /connections`), or a single one
   * when `id` is given (`DELETE /connections/<id>`).
   *
   * @param {string} [id] connection id from `/connections`.
   */
  async closeConnections(id) {
    if (id === undefined || id === null || id === '') return this.request('DELETE', '/connections')
    const target = requireName(id)
    return this.request('DELETE', `/connections/${encodeURIComponent(target)}`)
  }

  /**
   * GET `/traffic` — read the first NDJSON document of the traffic stream.
   *
   * The endpoint is a live stream that never ends, so the body is cancelled
   * after the first complete line; the returned document carries the
   * instantaneous `up`/`down` rates plus `upTotal`/`downTotal`.
   */
  async traffic() {
    return this.#readFirstJsonLine('/traffic')
  }

  /** GET `/memory` — read the first non-zero document of the memory stream. */
  async memory() {
    // mihomo emits a zero warm-up document before the first real reading.
    return this.#readFirstJsonLine('/memory', DEFAULT_REQUEST_TIMEOUT_MS, (doc) => Number(/** @type {any} */ (doc)?.inuse) > 0)
  }

  /**
   * GET `/proxies/<name>/delay` — probe one proxy (or group) against `url`.
   *
   * @param {object} options
   * @param {string} options.name proxy/group name.
   * @param {string} options.url probe URL.
   * @param {number} options.timeout probe timeout in milliseconds.
   */
  async delay({ name, url, timeout } = {}) {
    const target = requireName(name)
    const probeUrl = typeof url === 'string' && url.length > 0 ? url : 'https://www.gstatic.com/generate_204'
    const probeTimeout = Number.isFinite(Number(timeout)) && Number(timeout) > 0 ? Math.trunc(Number(timeout)) : 5000
    const query = `url=${encodeURIComponent(probeUrl)}&timeout=${probeTimeout}`
    return this.request('GET', `/proxies/${encodeURIComponent(target)}/delay?${query}`, undefined, probeTimeout + 2000)
  }

  /**
   * PUT `/proxies/<group>` — select a node inside a selector group.
   *
   * @param {string} group selector group name.
   * @param {string} node node name.
   */
  async select(group, node) {
    const target = requireName(group)
    const selected = requireName(node)
    return this.request('PUT', `/proxies/${encodeURIComponent(target)}`, { name: selected })
  }

  /**
   * PATCH `/configs` — switch the running mode (`rule` / `global` / `direct`).
   *
   * @param {'rule'|'global'|'direct'} mode clash mode.
   */
  async setMode(mode) {
    if (mode !== 'rule' && mode !== 'global' && mode !== 'direct') {
      throw new TypeError(`unsupported clash mode: ${String(mode)}`)
    }
    return this.request('PATCH', '/configs', { mode })
  }

  /** PUT `/configs?force=true` — reload the config file from disk. */
  async reload() {
    return this.request('PUT', '/configs?force=true', {})
  }

  /** Release the client; later requests fail with `E_CONTROLLER_CLOSED`. */
  async close() {
    this.#closed = true
  }

  /**
   * Map a rejected fetch to a coded error without leaking the secret.
   * @param {string} method
   * @param {string} path
   * @param {number} budget
   * @param {unknown} err
   */
  #transportError(method, path, budget, err) {
    const name = err && typeof err === 'object' ? String(/** @type {any} */ (err).name ?? '') : ''
    const timedOut = name === 'TimeoutError' || name === 'AbortError'
    if (timedOut) {
      return new ClashProxyError(
        'E_CONTROLLER_TIMEOUT',
        `controller ${method.toUpperCase()} ${path} timed out after ${budget}ms`,
        err,
      )
    }
    return new ClashProxyError(
      'E_CONTROLLER_UNREACHABLE',
      `controller ${method.toUpperCase()} ${path} request failed: ${describeTransportFailure(err, this.#secret)}`,
      err,
    )
  }

  /**
   * Read newline-delimited JSON documents from a streaming endpoint until one
   * is accepted (or the stream ends), then cancel the body.
   *
   * `/traffic` and `/memory` write NDJSON forever; keeping the response open
   * would leak a socket per poll, so the body is cancelled as soon as enough
   * documents have been read.
   *
   * @param {string} path absolute API path.
   * @param {number} [timeoutMs=15000] per-request budget.
   * @param {(doc: unknown) => boolean} [accept] predicate deciding the result;
   *   the last parsed document is returned when nothing is accepted.
   * @returns {Promise<unknown>} the accepted (or last) parsed document.
   */
  async #readFirstJsonLine(path, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, accept) {
    if (this.#closed) throw new ClashProxyError('E_CONTROLLER_CLOSED', 'controller client is closed')
    const budget = normalizeBudget(timeoutMs, DEFAULT_REQUEST_TIMEOUT_MS)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), budget)
    timer.unref?.()
    try {
      const response = await fetch(`${this.#baseUrl}${path}`, {
        method: 'GET',
        headers: authHeaders(this.#secret),
        signal: controller.signal,
      })
      if (!response.ok) {
        throw new ClashProxyError('E_CONTROLLER_HTTP', `controller GET ${path} failed with HTTP ${response.status}`)
      }
      if (!response.body) {
        throw new ClashProxyError('E_CONTROLLER_HTTP', `controller GET ${path} returned an empty body`)
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      /** @type {unknown} */
      let last
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let index = buffer.indexOf('\n')
          while (index >= 0) {
            const line = buffer.slice(0, index).trim()
            buffer = buffer.slice(index + 1)
            if (line.length > 0) {
              /** @type {unknown} */
              let doc
              try {
                doc = JSON.parse(line)
              } catch {
                throw new ClashProxyError('E_CONTROLLER_HTTP', `controller GET ${path} returned invalid JSON`)
              }
              last = doc
              if (typeof accept !== 'function' || accept(doc)) return doc
            }
            index = buffer.indexOf('\n')
          }
        }
      } finally {
        await reader.cancel().catch(() => {})
      }
      if (last !== undefined) return last
      throw new ClashProxyError('E_CONTROLLER_HTTP', `controller GET ${path} ended before a document was read`)
    } catch (error) {
      if (error instanceof ClashProxyError) throw error
      throw this.#transportError('GET', path, budget, error)
    } finally {
      clearTimeout(timer)
    }
  }

  /** Strip the secret from any text that is about to become an error message. */
  #sanitizeExcerpt(text) {
    const excerpt = text.replace(/\s+/g, ' ').trim().slice(0, MAX_ERROR_EXCERPT)
    return redactText(excerpt, this.#secret)
  }
}

/** Build `http://127.0.0.1:<port>` after validating the port. */
function controllerBaseUrl(port) {
  assertPort(port)
  return `http://${CONTROLLER_HOST}:${port}`
}

function assertPort(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new TypeError(`controller port must be an integer in 1..65535, got ${String(port)}`)
  }
}

function assertSecret(secret) {
  if (typeof secret !== 'string' || secret.length === 0) {
    throw new TypeError('controller secret must be a non-empty string')
  }
}

function normalizeBudget(value, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return fallback
  return Math.min(Math.trunc(number), 2_147_483_647)
}

function normalizeInterval(value, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return fallback
  return Math.max(10, Math.min(Math.trunc(number), 5000))
}

/** Bearer header (omitted for an empty secret). */
function authHeaders(secret) {
  /** @type {Record<string, string>} */
  const headers = { accept: 'application/json' }
  if (typeof secret === 'string' && secret.length > 0) headers.authorization = `Bearer ${secret}`
  return headers
}

function requireName(value) {
  if (typeof value !== 'string' || value.trim().length === 0) throw new TypeError('name must be a non-empty string')
  return value
}

function parseJson(text) {
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Human-readable transport failure that never contains the secret. */
function describeTransportFailure(err, secret) {
  const detail = errorDetail(err).split('\n')[0]
  return redactText(detail.slice(0, MAX_ERROR_EXCERPT), secret)
}

function redactText(text, secret) {
  if (typeof secret === 'string' && secret.length > 0) return text.split(secret).join('[REDACTED]')
  return text
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
