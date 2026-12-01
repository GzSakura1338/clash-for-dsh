/**
 * mihomo kernel supervisor: spawn through `ctx.subprocess`, wait for the
 * controller, own lifecycle state, and keep a redacted tail of kernel logs.
 *
 * Contract: `lib/INTERFACES.md` §lib/supervisor.js. The supervisor never
 * interprets a shell, never uses `child_process`, and never passes proxy
 * environment variables to the kernel: the kernel must always connect to the
 * upstream proxies it was configured with, never back into the DSH policy.
 *
 * Differences from the v1.19.34 happy path, all owned by the provider seam:
 * - `terminate()` starts the provider's termination procedure (SIGTERM on the
 *   managed range) and schedules its own SIGKILL escalation after `graceMs`;
 *   there is no separate public force-kill method, so `stop()` waits for the
 *   provider's quiescence signal instead of re-signalling.
 * - collected streams are read with offset-based cursors (`readFrom(offset)`)
 *   after the fact, so a periodic pump is used to shape lines for the ring.
 */

import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { ClashProxyError } from './errors.js'
import { ControllerClient, waitForController } from './controller.js'

/** Logger namespace used when the host context exposes a logger. */
const LOGGER_NS = 'dsh-clash-proxy'
/** Interval of the collected-output line pump. */
const LOG_PUMP_INTERVAL_MS = 75
/** In-memory cap for each collected stream (keyword: bounded tail). */
const COLLECT_MAX_BYTES = 512 * 1024
/** Default graceful termination budget handed to the subprocess provider. */
const DEFAULT_GRACE_MS = 2000
/** Default startup readiness budget. */
const DEFAULT_READY_TIMEOUT_MS = 8000
/** Default stop budget. */
const DEFAULT_STOP_TIMEOUT_MS = 5000
/** Default ring capacity in lines. */
const DEFAULT_RING_SIZE = 400
/** Hard cap for one retained log line, to bound ring memory. */
const MAX_LINE_CHARS = 8192
/** Kernel log lines matching this are always forwarded at `warn`. */
const KERNEL_WARN_LINE = /\b(?:level=(?:error|fatal|warning|warn)|\bpanic\b|\bfatal\b)/i

/**
 * Proxy environment names that must be tombstoned in the kernel's overlay.
 *
 * `@deepseek-ai/dsh-subprocess-local` composes the child environment from the
 * scrubbed ambient environment plus `proxyEnvironmentForChild()` of the
 * currently installed DSH proxy policy, then merges the caller's explicit
 * `env` last. Explicit `undefined` tombstones are the only way to remove that
 * overlay from this one child, which is exactly what the kernel needs: it
 * routes through the proxies in its own generated config and must not receive
 * a second, process-wide proxy policy.
 */
const PROXY_ENV_TOMBSTONES = Object.freeze({
  http_proxy: undefined,
  https_proxy: undefined,
  all_proxy: undefined,
  no_proxy: undefined,
  HTTP_PROXY: undefined,
  HTTPS_PROXY: undefined,
  ALL_PROXY: undefined,
  NO_PROXY: undefined,
  NODE_USE_ENV_PROXY: undefined,
})

/**
 * Supervise one mihomo kernel process and its controller readiness.
 *
 * State transitions: `stopped -> starting -> running -> stopping -> stopped`,
 * with `error` for startup failures and unexpected exits. Non-`stop()` exits
 * record `E_KERNEL_EXITED`; startup failures throw `E_KERNEL_START` and leave
 * `state === 'error'`.
 */
export class MihomoSupervisor {
  #ctx
  #binaryPath
  #configPath
  #runDir
  #controllerPort
  #controllerSecret
  #logLevel
  #ringSize
  #onState
  #logger
  #graceMs

  #state = 'stopped'
  /** @type {{code: string, message: string, at: string} | undefined} */
  #lastError
  /** @type {any} */
  #handle
  /** @type {{handle: any, promise: Promise<any>, resolve: (v:any)=>void, reject: (e:any)=>void} | undefined} */
  #exitDeferred
  /** @type {Promise<any> | undefined} */
  #startPromise
  /** @type {Promise<void> | undefined} */
  #stopPromise
  /** @type {AbortController | undefined} */
  #readyAbort
  #userStop = false
  #disposed = false
  #version
  #startedAt

  /** @type {import('node:timers').Timeout | undefined} */
  #logTimer
  #streamOffsets = { stdout: 0, stderr: 0 }
  #streamPartials = { stdout: '', stderr: '' }
  /** @type {string[]} */
  #ring = []

  /**
   * @param {object} options
   * @param {any} options.ctx host Cordis context (must expose `subprocess`).
   * @param {string} options.binaryPath absolute path to the mihomo binary.
   * @param {string} options.configPath absolute path to the generated runtime YAML.
   * @param {number} options.controllerPort mihomo external-controller port.
   * @param {string} options.controllerSecret controller Bearer secret.
   * @param {'info'|'debug'} [options.logLevel='info']
   * @param {number} [options.ringSize=400] retained log lines.
   * @param {(state: string, lastError?: object) => void} [options.onState]
   * @param {string} [options.runDir] working dir / `-d` argument; defaults to `dirname(configPath)`.
   * @param {number} [options.graceMs=2000] SIGTERM->SIGKILL grace handed to the provider.
   */
  constructor({
    ctx,
    binaryPath,
    configPath,
    controllerPort,
    controllerSecret,
    logLevel,
    ringSize = DEFAULT_RING_SIZE,
    onState,
    runDir,
    graceMs = DEFAULT_GRACE_MS,
  } = {}) {
    if (!ctx || typeof ctx !== 'object') throw new TypeError('ctx is required')
    if (typeof binaryPath !== 'string' || binaryPath.length === 0) throw new TypeError('binaryPath must be a non-empty string')
    if (typeof configPath !== 'string' || configPath.length === 0) throw new TypeError('configPath must be a non-empty string')
    if (!Number.isInteger(controllerPort) || controllerPort < 1 || controllerPort > 65535) {
      throw new TypeError(`controllerPort must be an integer in 1..65535, got ${String(controllerPort)}`)
    }
    if (typeof controllerSecret !== 'string' || controllerSecret.length === 0) {
      throw new TypeError('controllerSecret must be a non-empty string')
    }
    if (runDir !== undefined && (typeof runDir !== 'string' || runDir.length === 0)) {
      throw new TypeError('runDir must be a non-empty string when given')
    }
    if (onState !== undefined && typeof onState !== 'function') throw new TypeError('onState must be a function when given')

    this.#ctx = ctx
    this.#binaryPath = binaryPath
    this.#configPath = configPath
    this.#runDir = runDir ?? dirname(configPath)
    this.#controllerPort = controllerPort
    this.#controllerSecret = controllerSecret
    this.#logLevel = logLevel === 'debug' ? 'debug' : 'info'
    this.#ringSize = Number.isInteger(ringSize) && ringSize > 0 ? ringSize : DEFAULT_RING_SIZE
    this.#onState = onState
    this.#logger = resolveLogger(ctx)
    this.#graceMs = normalizePositive(graceMs, DEFAULT_GRACE_MS, 2_147_483_647)
  }

  /** Current lifecycle state. */
  get state() {
    return this.#state
  }

  /** Last recorded failure, if any (`{ code, message, at }`). */
  get lastError() {
    return this.#lastError
  }

  /** Parsed `/version` payload of the running kernel (superset convenience). */
  get version() {
    return this.#version
  }

  /** Epoch millisecond start time of the current kernel (superset convenience). */
  get startedAt() {
    return this.#startedAt
  }

  /**
   * Start the kernel and wait until the controller is reachable.
   *
   * Idempotent: `running` returns immediately and `starting` joins the in-flight
   * attempt. Any failure terminates the child, records `E_KERNEL_START`, and
   * rejects with that coded error.
   *
   * @param {object} [options]
   * @param {number} [options.readyTimeoutMs=8000] readiness budget.
   * @returns {Promise<{ version: unknown }>} parsed controller version payload.
   */
  async start({ readyTimeoutMs = DEFAULT_READY_TIMEOUT_MS } = {}) {
    if (this.#disposed) throw new ClashProxyError('E_KERNEL_START', 'supervisor has been disposed')
    if (this.#state === 'running') return { version: this.#version }
    if (this.#state === 'starting' && this.#startPromise) return await this.#startPromise
    if (this.#state === 'stopping') {
      throw new ClashProxyError('E_KERNEL_START', 'kernel is still stopping; retry when it has exited')
    }
    const budget = normalizePositive(readyTimeoutMs, DEFAULT_READY_TIMEOUT_MS, 2_147_483_647)
    const promise = this.#doStart(budget)
    this.#startPromise = promise
    try {
      return await promise
    } finally {
      this.#startPromise = undefined
    }
  }

  /**
   * Stop the kernel: provider-managed SIGTERM, then wait for quiescence.
   *
   * The provider schedules SIGKILL after `graceMs`; there is no second
   * signalling verb here. If the kernel outlives `timeoutMs`, the state stays
   * `stopping` until the provider reports the range empty.
   *
   * @param {object} [options]
   * @param {number} [options.timeoutMs=5000] wait budget.
   */
  async stop({ timeoutMs = DEFAULT_STOP_TIMEOUT_MS } = {}) {
    if (this.#disposed) return
    if (this.#stopPromise) return await this.#stopPromise
    const budget = normalizePositive(timeoutMs, DEFAULT_STOP_TIMEOUT_MS, 2_147_483_647)
    this.#stopPromise = this.#doStop(budget)
    try {
      return await this.#stopPromise
    } finally {
      this.#stopPromise = undefined
    }
  }

  /**
   * Stop, then start again with the same configuration.
   *
   * @param {object} [options]
   * @param {number} [options.timeoutMs=5000]
   * @param {number} [options.readyTimeoutMs=8000]
   * @returns {Promise<{ version: unknown }>}
   */
  async restart({ timeoutMs = DEFAULT_STOP_TIMEOUT_MS, readyTimeoutMs = DEFAULT_READY_TIMEOUT_MS } = {}) {
    await this.stop({ timeoutMs })
    return await this.start({ readyTimeoutMs })
  }

  /**
   * Redacted kernel log tail.
   * @param {number} [lines=200] requested line count (clamped to the ring).
   * @returns {string[]} oldest-first lines.
   */
  logs(lines = 200) {
    const count = Number.isInteger(Number(lines)) && Number(lines) > 0 ? Math.trunc(Number(lines)) : 200
    return this.#ring.slice(-count)
  }

  /**
   * Release the supervisor: abort any readiness wait, stop the kernel best
   * effort, clear the log timer, and reset state. Never throws.
   */
  async dispose() {
    if (this.#disposed) return
    this.#disposed = true
    this.#readyAbort?.abort()
    try {
      const startPromise = this.#startPromise
      if (startPromise) {
        await Promise.race([
          startPromise.then(() => undefined, () => undefined),
          delay(1000),
        ])
      }
    } catch {
      // best effort only
    }
    const handle = this.#handle
    if (handle) {
      this.#stopLogPump(handle, true)
      try {
        handle.terminate()
      } catch {
        // already gone
      }
      try {
        await Promise.race([handle.done.then(() => undefined, () => undefined), delay(Math.min(3000, this.#graceMs + 500))])
      } catch {
        // best effort only
      }
      this.#drainOutput(handle, true)
    }
    this.#handle = undefined
    this.#exitDeferred = undefined
    this.#version = undefined
    this.#startedAt = undefined
    this.#userStop = false
    // The ring deliberately survives a reset: an auto-restart used to wipe the
    // only copy of the previous kernel's stderr, which is exactly the output
    // needed to explain why it died.
    this.#setState('stopped')
  }

  // ------------------------------------------------------------------ startup

  /**
   * @param {number} readyTimeoutMs
   * @returns {Promise<{ version: unknown }>}
   */
  async #doStart(readyTimeoutMs) {
    this.#lastError = undefined
    this.#version = undefined
    this.#setState('starting')

    /** @type {any} */
    let handle
    try {
      const subprocess = this.#ctx.subprocess
      if (!subprocess || typeof subprocess.spawn !== 'function') {
        throw new ClashProxyError(
          'E_KERNEL_START',
          'ctx.subprocess is not available; cannot start the mihomo kernel',
        )
      }
      await mkdir(this.#runDir, { recursive: true })

      handle = subprocess.spawn({
        argv: [this.#binaryPath, '-f', this.#configPath, '-d', this.#runDir],
        cwd: this.#runDir,
        stdio: {
          stdin: 'ignore',
          stdout: { maxBytes: COLLECT_MAX_BYTES },
          stderr: { maxBytes: COLLECT_MAX_BYTES },
        },
        graceMs: this.#graceMs,
        env: { ...PROXY_ENV_TOMBSTONES },
      })
      this.#attachHandle(handle)

      const version = await this.#waitReady(handle, readyTimeoutMs)
      if (this.#handle !== handle) {
        throw new ClashProxyError('E_KERNEL_START', 'mihomo kernel exited during startup')
      }
      this.#version = version
      this.#startedAt = Date.now()
      this.#logger.info(`mihomo kernel ready on controller port ${this.#controllerPort}`)
      this.#setState('running')
      return { version }
    } catch (err) {
      if (handle) {
        this.#detachHandle(handle)
        try {
          handle.terminate()
        } catch {
          // already gone
        }
        try {
          await Promise.race([
            handle.done.then(() => undefined, () => undefined),
            delay(Math.min(this.#graceMs + 1000, 10_000)),
          ])
        } catch {
          // best effort only
        }
        this.#drainOutput(handle, true)
      }

      const message = startupFailureMessage(err, this.#controllerSecret, this.#controllerPort)
      if (this.#userStop) {
        this.#userStop = false
        this.#setState('stopped')
        throw new ClashProxyError('E_KERNEL_START', 'mihomo startup was aborted by stop()', err)
      }
      const error = { code: 'E_KERNEL_START', message, at: nowIso() }
      this.#lastError = error
      this.#logger.warn(message)
      this.#setState('error')
      throw new ClashProxyError('E_KERNEL_START', message, err)
    }
  }

  /**
   * Register a freshly spawned handle and its exit hook.
   * @param {any} handle
   */
  #attachHandle(handle) {
    this.#handle = handle
    this.#streamOffsets = { stdout: 0, stderr: 0 }
    this.#streamPartials = { stdout: '', stderr: '' }
    const deferred = deferredPromise()
    this.#exitDeferred = { handle, ...deferred }
    this.#attachLogPump(handle)
    handle.done.then(
      (outcome) => this.#onExit(handle, outcome, undefined),
      (failure) => this.#onExit(handle, undefined, failure),
    )
  }

  /**
   * Forget a handle without letting its later exit overwrite state.
   * @param {any} handle
   */
  #detachHandle(handle) {
    if (this.#handle === handle) this.#handle = undefined
    if (this.#exitDeferred && this.#exitDeferred.handle === handle) this.#exitDeferred = undefined
    this.#stopLogPump(handle, false)
  }

  /**
   * Wait for controller readiness, racing early process exit and abort.
   * @param {any} handle
   * @param {number} readyTimeoutMs
   * @returns {Promise<unknown>} version payload.
   */
  async #waitReady(handle, readyTimeoutMs) {
    this.#readyAbort = new AbortController()
    const signal = this.#readyAbort.signal

    const deferred = this.#exitDeferred
    const earlyExit = deferred
      ? deferred.promise.then(
          () => {
            throw new ClashProxyError('E_KERNEL_START', 'mihomo kernel exited before the controller became ready')
          },
          (failure) => {
            throw startupFailureMessage(failure, this.#controllerSecret, this.#controllerPort)
          },
        )
      : Promise.reject(new ClashProxyError('E_KERNEL_START', 'mihomo kernel handle was lost during startup'))

    const aborted = new Promise((_, reject) => {
      if (signal.aborted) {
        reject(new ClashProxyError('E_KERNEL_START', 'mihomo startup was aborted'))
        return
      }
      signal.addEventListener(
        'abort',
        () => reject(new ClashProxyError('E_KERNEL_START', 'mihomo startup was aborted')),
        { once: true },
      )
    })

    const readiness = (async () => {
      const polledVersion = await waitForController({
        port: this.#controllerPort,
        secret: this.#controllerSecret,
        timeoutMs: readyTimeoutMs,
      })
      // One explicit authenticated call after the poller: proves the secret is
      // the runtime config's actual secret, not just "something answered".
      const client = new ControllerClient({ port: this.#controllerPort, secret: this.#controllerSecret })
      try {
        const version = await client.version()
        return version ?? polledVersion
      } finally {
        await client.close()
      }
    })()

    try {
      return await Promise.race([readiness, earlyExit, aborted])
    } finally {
      this.#readyAbort = undefined
    }
  }

  // ------------------------------------------------------------------- exit

  /**
   * Settle one handle's exit: update state, resolve the deferred, stop the pump.
   * @param {any} handle
   * @param {{exitCode: number|null, signal: string|null}|undefined} outcome
   * @param {unknown} failure
   */
  #onExit(handle, outcome, failure) {
    if (this.#handle === handle) {
      this.#handle = undefined
      this.#stopLogPump(handle, true)
      const userStop = this.#userStop
      this.#userStop = false
      if (userStop) {
        this.#logger.info('mihomo kernel stopped')
        this.#setState('stopped')
      } else {
        const error = {
          code: 'E_KERNEL_EXITED',
          message: describeUnexpectedExit(outcome, failure, this.#controllerSecret),
          at: nowIso(),
        }
        this.#lastError = error
        this.#logger.warn(error.message)
        this.#setState('error')
      }
    }
    const deferred = this.#exitDeferred
    if (deferred && deferred.handle === handle) {
      if (this.#exitDeferred === deferred) this.#exitDeferred = undefined
      deferred.resolve({ outcome, failure })
    }
  }

  // ------------------------------------------------------------------- stop

  /**
   * @param {number} timeoutMs
   */
  async #doStop(timeoutMs) {
    this.#userStop = true
    this.#readyAbort?.abort()

    const startPromise = this.#startPromise
    if (startPromise) {
      try {
        await startPromise
      } catch {
        // start() already recorded the failure; stop owns the final state
      }
    }

    const handle = this.#handle
    if (!handle) {
      this.#userStop = false
      this.#setState('stopped')
      return
    }

    this.#setState('stopping')
    this.#logger.info(`stopping mihomo kernel (wait budget ${timeoutMs}ms, grace ${this.#graceMs}ms)`)
    const deferred = this.#exitDeferred
    try {
      handle.terminate()
    } catch (err) {
      this.#logger.warn(`terminate() failed: ${safeMessage(err, this.#controllerSecret)}`)
    }

    const exited = deferred
      ? deferred.promise.then(() => 'exit', () => 'exit')
      : handle.done.then(() => 'exit', () => 'exit')
    const result = await Promise.race([exited, delay(timeoutMs).then(() => 'timeout')])
    if (result === 'timeout') {
      this.#logger.warn(
        `mihomo kernel did not exit within ${timeoutMs}ms; the provider's SIGKILL escalation (graceMs=${this.#graceMs}) remains scheduled`,
      )
    }
  }

  // -------------------------------------------------------------- log tail

  /**
   * Start the collected-output pump for one handle.
   * @param {any} handle
   */
  #attachLogPump(handle) {
    this.#stopLogPumpTimeout()
    this.#drainOutput(handle, false)
    const timer = setInterval(() => {
      if (this.#handle !== handle) {
        this.#stopLogPumpTimeout()
        return
      }
      this.#drainOutput(handle, false)
    }, LOG_PUMP_INTERVAL_MS)
    timer.unref?.()
    this.#logTimer = timer
  }

  #stopLogPumpTimeout() {
    if (this.#logTimer) {
      clearInterval(this.#logTimer)
      this.#logTimer = undefined
    }
  }

  /**
   * Stop pumping and take one final read while the collected streams remain readable.
   * @param {any} handle
   * @param {boolean} final
   */
  #stopLogPump(handle, final) {
    this.#stopLogPumpTimeout()
    if (final) this.#drainOutput(handle, true)
  }

  /**
   * Read both collected streams from their cursors and append complete lines.
   * @param {any} handle
   * @param {boolean} final
   */
  #drainOutput(handle, final) {
    this.#drainStream(handle, 'stdout', final)
    this.#drainStream(handle, 'stderr', final)
  }

  /**
   * @param {any} handle
   * @param {'stdout'|'stderr'} stream
   * @param {boolean} final
   */
  #drainStream(handle, stream, final) {
    let reader
    try {
      reader = handle?.collected?.[stream]
    } catch {
      return
    }
    if (!reader || typeof reader.readFrom !== 'function') return

    let chunk
    try {
      chunk = reader.readFrom(this.#streamOffsets[stream])
    } catch (err) {
      this.#logger.debug(`log reader for ${stream} failed: ${safeMessage(err, this.#controllerSecret)}`)
      return
    }
    if (!chunk || typeof chunk !== 'object') return
    if (typeof chunk.then === 'function') {
      // Defensive: the seam's reader is synchronous, but never chain a partial
      // line across an unresolved read.
      chunk.then(
        (value) => this.#consumeChunk(stream, value, final),
        (err) => this.#logger.debug(`log reader for ${stream} rejected: ${safeMessage(err, this.#controllerSecret)}`),
      )
      return
    }
    this.#consumeChunk(stream, chunk, final)
  }

  /**
   * @param {'stdout'|'stderr'} stream
   * @param {any} chunk
   * @param {boolean} final
   */
  #consumeChunk(stream, chunk, final) {
    const text = typeof chunk?.text === 'string' ? chunk.text : ''
    const nextOffset = typeof chunk?.nextOffset === 'number' && chunk.nextOffset >= 0 ? chunk.nextOffset : this.#streamOffsets[stream]
    this.#streamOffsets[stream] = nextOffset

    if (chunk?.lossy) {
      // The read window slid past what we already shaped; restart the tail
      // rather than duplicate every previously seen line.
      this.#ring.length = 0
      this.#streamPartials[stream] = ''
      this.#pushLine(`[log] ${stream} exceeded the in-memory collection window; earlier lines were dropped`, stream)
    }

    if (text.length === 0) {
      if (final) this.#flushPartial(stream)
      return
    }

    const combined = this.#streamPartials[stream] + text
    const parts = combined.split('\n')
    this.#streamPartials[stream] = parts.pop() ?? ''
    for (const raw of parts) this.#pushLine(raw, stream)
    if (final) this.#flushPartial(stream)
  }

  /** @param {'stdout'|'stderr'} stream */
  #flushPartial(stream) {
    const pending = this.#streamPartials[stream]
    if (pending.length > 0) this.#pushLine(pending, stream)
    this.#streamPartials[stream] = ''
  }

  /**
   * Redact, cap, retain, and optionally forward one kernel log line.
   * @param {string} raw
   * @param {'stdout'|'stderr'} stream
   */
  #pushLine(raw, stream) {
    const trimmed = String(raw).replace(/\r$/, '')
    if (trimmed.length === 0) return
    let line = redactSensitive(trimmed, this.#controllerSecret)
    if (line.length > MAX_LINE_CHARS) line = `${line.slice(0, MAX_LINE_CHARS)}…[truncated]`
    this.#ring.push(line)
    if (this.#ring.length > this.#ringSize) this.#ring.splice(0, this.#ring.length - this.#ringSize)
    if (this.#logLevel === 'debug') this.#logger.debug(`[mihomo ${stream}] ${line}`)
    else if (KERNEL_WARN_LINE.test(line)) this.#logger.warn(`[mihomo ${stream}] ${line}`)
  }

  // ------------------------------------------------------------------ state

  /**
   * @param {'stopped'|'starting'|'running'|'stopping'|'error'} next
   */
  #setState(next) {
    if (this.#state === next) return
    this.#state = next
    if (typeof this.#onState === 'function') {
      try {
        this.#onState(next, this.#lastError)
      } catch (err) {
        this.#logger.warn(`onState callback failed: ${safeMessage(err, this.#controllerSecret)}`)
      }
    }
  }
}

// ------------------------------------------------------------------ helpers

/** @returns {{promise: Promise<any>, resolve: (v:any)=>void, reject: (e:any)=>void}} */
function deferredPromise() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  promise.catch(() => {})
  return { promise, resolve, reject }
}

/**
 * Resolve the host logger, falling back to a console.error-compatible stub.
 * @param {any} ctx
 */
function resolveLogger(ctx) {
  try {
    if (typeof ctx?.logger === 'function') {
      const logger = ctx.logger(LOGGER_NS)
      if (logger && typeof logger === 'object') {
        return {
          debug: typeof logger.debug === 'function' ? logger.debug.bind(logger) : () => {},
          info: typeof logger.info === 'function' ? logger.info.bind(logger) : () => {},
          warn: typeof logger.warn === 'function' ? logger.warn.bind(logger) : (...args) => console.error(`[${LOGGER_NS}]`, ...args),
          error: typeof logger.error === 'function' ? logger.error.bind(logger) : (...args) => console.error(`[${LOGGER_NS}]`, ...args),
        }
      }
    }
  } catch {
    // fall through to the console fallback
  }
  return {
    debug: () => {},
    info: () => {},
    warn: (...args) => console.error(`[${LOGGER_NS}] warn:`, ...args),
    error: (...args) => console.error(`[${LOGGER_NS}] error:`, ...args),
  }
}

/** Redact the controller secret and common credential shapes from one log line. */
function redactSensitive(line, secret) {
  let text = line
  if (typeof secret === 'string' && secret.length > 0) {
    text = text.split(secret).join('[REDACTED]')
    const encoded = encodeURIComponent(secret)
    if (encoded !== secret) text = text.split(encoded).join('[REDACTED]')
  }
  text = text.replace(/(authorization\s*[:=]\s*)(?:bearer\s+)?[^\s,;]+/gi, '$1[REDACTED]')
  text = text.replace(/bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
  text = text.replace(
    /([?&](?:token|access_token|api_key|apikey|auth|authorization|password|passwd|secret|sig|signature|key)=)([^&\s"'#]+)/gi,
    '$1[REDACTED]',
  )
  text = text.replace(/\/\/([^/\s:@]+):([^/\s@]+)@/g, '//$1:[REDACTED]@')
  return text
}

/** Ensure no secret reaches an error message; also drop multi-line backend noise. */
function safeMessage(err, secret) {
  if (err instanceof ClashProxyError) {
    return redactSensitive(err.message, secret)
  }
  const message = err && typeof err === 'object' ? String(/** @type {any} */ (err).message ?? err) : String(err)
  return redactSensitive(message.split('\n')[0].slice(0, 300), secret)
}

/** Describe why startup failed, without ever containing the secret. */
function startupFailureMessage(err, secret, port) {
  if (err instanceof ClashProxyError) return safeMessage(err, secret)
  const message = safeMessage(err, secret)
  if (!message) return `mihomo failed to start on controller port ${port}`
  return `mihomo failed to start on controller port ${port}: ${message}`
}

/** Describe an unexpected kernel exit. */
function describeUnexpectedExit(outcome, failure, secret) {
  if (failure !== undefined) {
    return `mihomo kernel failed unexpectedly: ${safeMessage(failure, secret)}`
  }
  const code = outcome && typeof outcome === 'object' ? outcome.exitCode : undefined
  const signal = outcome && typeof outcome === 'object' ? outcome.signal : undefined
  return `mihomo kernel exited unexpectedly (code=${String(code)}, signal=${String(signal)})`
}

function normalizePositive(value, fallback, max) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return fallback
  return Math.min(Math.trunc(number), max)
}

function nowIso() {
  return new Date().toISOString()
}

/** Unref'd timer so a pending deadline never keeps the host process alive. */
function delay(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, Math.max(0, ms))
    timer.unref?.()
  })
}
