/**
 * Host-side Clash proxy service.
 *
 * Owns the whole runtime lifecycle: profile resolution, mihomo child process,
 * controller REST calls, and the DSH process-tree proxy policy. Routes
 * (server/routes.js) and the agent tool (lib/tool.js) are thin callers of this
 * service; UI/HTTP error shapes are documented in server/routes.js.
 *
 * Imports only the public contract of the sibling modules (lib/INTERFACES.md):
 * errors.js / config.js / credentials.js / binary.js / profile.js /
 * controller.js / supervisor.js / proxy-policy.js.
 */
import { mkdir, readFile, rename, writeFile, access, constants as FS } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { ClashProxyError, errorCode } from './errors.js';
import { normalizeConfig, dataPaths } from './config.js';
import { getSubscriptionUrl, setSubscriptionUrl, getControllerSecret, redactUrl } from './credentials.js';
import { ensureBinary } from './binary.js';
import { resolveProfileSource, synthesizeRuntimeConfig, writeRuntimeConfig } from './profile.js';
import { pickFreePort, ControllerClient } from './controller.js';
import { MihomoSupervisor } from './supervisor.js';
import { installProxyPolicy } from './proxy-policy.js';

const RING_SIZE = 400;
const MAX_LOG_LINES = 400;
/**
 * Readiness budget for the first kernel launch.
 *
 * The very first launch also downloads GeoIP/GeoSite data (tens of MB) before
 * mihomo opens its REST socket, which easily exceeds an 8000 ms budget on a cold
 * cache; the kernel then looks like it "refused to start" for a reason the user
 * cannot see.
 */
const KERNEL_READY_TIMEOUT_MS = 30000;
/** Outer guard: launch + controller handshake must finish well inside this. */
const KERNEL_START_TIMEOUT_MS = 90000;
const AUTO_RESTART_DELAYS = [1000, 2000, 5000];
const AUTO_RESTART_MAX = 3;
const STATE_FILE_VERSION = 1;

/** Config keys accepted by updateConfig()/POST /config. */
const EDITABLE_FIELDS = [
  'mode',
  'externalProxyUrl',
  'profilePath',
  'subscriptionUserAgent',
  'mixedPort',
  'clashMode',
  'autoStart',
  'failMode',
  'noProxyExtra',
  'binaryVersion',
  'logLevel',
  'healthIntervalMs',
  'autoUpdateProfileHours',
  'testUrl',
];

/** Fields whose change requires the mihomo kernel (or the proxy policy) to be recreated. */
const KEY_RESTART_FIELDS = [
  'mode',
  'externalProxyUrl',
  'mixedPort',
  'binaryVersion',
  'logLevel',
  'profilePath',
  'noProxyExtra',
];

const MODE_VALUES = ['mihomo', 'external'];
const CLASH_MODE_VALUES = ['rule', 'global', 'direct'];
const FAIL_MODE_VALUES = ['open', 'closed'];
const LOG_LEVEL_VALUES = ['debug', 'info', 'warning', 'error', 'silent'];

/** Replace credentials/tokens before anything reaches a log line or an error message. */
function redactText(value, secret) {
  let text = value === undefined || value === null ? '' : String(value);
  if (secret) text = text.split(String(secret)).join('[redacted]');
  text = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]');
  text = text.replace(/\bsecret(["']?\s*[:=]\s*["']?)([A-Za-z0-9._~+/=-]+)/gi, 'secret$1[redacted]');
  text = text.replace(/\b(password|passwd|token)(["']?\s*[:=]\s*["']?)([^\s"',}]+)/gi, '$1$2[redacted]');
  return text;
}

function sanitizeMessage(err, secret) {
  if (!err) return 'unknown error';
  const raw = typeof err === 'string' ? err : err.message ?? String(err);
  return redactText(raw, secret) || 'unknown error';
}

function toProxyError(err, fallbackCode = 'E_INTERNAL', secret) {
  if (err instanceof ClashProxyError) return err;
  const code = typeof err?.code === 'string' && /^E_[A-Z][A-Z0-9_]*$/.test(err.code) ? err.code : fallbackCode;
  return new ClashProxyError(code, sanitizeMessage(err, secret), err);
}

function withTimeout(promise, timeoutMs, message = 'operation timed out') {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_resolve, reject) => {
      timer = setTimeout(() => reject(new ClashProxyError('E_TIMEOUT', message)), timeoutMs);
      timer.unref?.();
    }),
  ]).finally(() => clearTimeout(timer));
}

async function fileExists(path) {
  try {
    await access(path, FS.F_OK);
    return true;
  } catch {
    return false;
  }
}

function coerceInteger(value, name, min, max) {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new ClashProxyError('E_CONFIG_VALUE', `${name} must be an integer between ${min} and ${max}`);
  }
  return number;
}

function parseHttpUrl(value, name) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    throw new ClashProxyError('E_CONFIG_VALUE', `${name} must be a valid http(s) URL`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ClashProxyError('E_CONFIG_VALUE', `${name} must use http:// or https://`);
  }
  if (!url.hostname) throw new ClashProxyError('E_CONFIG_VALUE', `${name} must include a host`);
  return url.href;
}

/** Coerce and validate a raw updateConfig patch; returns only whitelisted fields. */
function normalizePatch(patch) {
  if (patch === undefined || patch === null) throw new ClashProxyError('E_BAD_JSON', 'config patch must be a JSON object');
  if (typeof patch !== 'object' || Array.isArray(patch)) {
    throw new ClashProxyError('E_BAD_JSON', 'config patch must be a JSON object');
  }
  if (Object.hasOwn(patch, 'subscriptionUrl')) {
    throw new ClashProxyError('E_CONFIG_FIELD', 'subscriptionUrl is write-only; use the /subscription endpoint');
  }
  if (Object.hasOwn(patch, 'controllerSecret')) {
    throw new ClashProxyError('E_CONFIG_FIELD', 'controllerSecret is not editable from the panel');
  }
  const out = {};
  for (const key of EDITABLE_FIELDS) {
    if (!Object.hasOwn(patch, key)) continue;
    const value = patch[key];
    switch (key) {
      case 'mode':
        if (!MODE_VALUES.includes(value)) throw new ClashProxyError('E_CONFIG_VALUE', `mode must be one of ${MODE_VALUES.join('/')}`);
        out.mode = value;
        break;
      case 'clashMode':
        if (!CLASH_MODE_VALUES.includes(value)) throw new ClashProxyError('E_CONFIG_VALUE', `clashMode must be one of ${CLASH_MODE_VALUES.join('/')}`);
        out.clashMode = value;
        break;
      case 'failMode':
        if (!FAIL_MODE_VALUES.includes(value)) throw new ClashProxyError('E_CONFIG_VALUE', `failMode must be one of ${FAIL_MODE_VALUES.join('/')}`);
        out.failMode = value;
        break;
      case 'logLevel':
        if (!LOG_LEVEL_VALUES.includes(value)) throw new ClashProxyError('E_CONFIG_VALUE', `logLevel must be one of ${LOG_LEVEL_VALUES.join('/')}`);
        out.logLevel = value;
        break;
      case 'autoStart':
        if (typeof value !== 'boolean') throw new ClashProxyError('E_CONFIG_VALUE', 'autoStart must be a boolean');
        out.autoStart = value;
        break;
      case 'mixedPort':
        out.mixedPort = coerceInteger(value, 'mixedPort', 0, 65535);
        break;
      case 'healthIntervalMs':
        out.healthIntervalMs = coerceInteger(value, 'healthIntervalMs', 1000, 3600000);
        break;
      case 'autoUpdateProfileHours':
        out.autoUpdateProfileHours = coerceInteger(value, 'autoUpdateProfileHours', 0, 720);
        break;
      case 'externalProxyUrl': {
        const text = String(value ?? '').trim();
        out.externalProxyUrl = text === '' ? '' : parseHttpUrl(text, 'externalProxyUrl');
        break;
      }
      case 'testUrl':
        out.testUrl = parseHttpUrl(value, 'testUrl');
        break;
      case 'profilePath': {
        if (typeof value !== 'string') throw new ClashProxyError('E_CONFIG_VALUE', 'profilePath must be a string');
        const text = value.trim();
        if (text !== '' && !isAbsolute(text)) throw new ClashProxyError('E_CONFIG_VALUE', 'profilePath must be an absolute path');
        out.profilePath = text;
        break;
      }
      case 'subscriptionUserAgent':
        if (typeof value !== 'string' || value.length > 512) throw new ClashProxyError('E_CONFIG_VALUE', 'subscriptionUserAgent must be a string of at most 512 characters');
        out.subscriptionUserAgent = value;
        break;
      case 'binaryVersion':
        if (typeof value !== 'string' || !/^v\d+(\.\d+){1,2}([.-][0-9A-Za-z.-]+)?$/.test(value.trim())) {
          throw new ClashProxyError('E_CONFIG_VALUE', 'binaryVersion must look like v1.19.34');
        }
        out.binaryVersion = value.trim();
        break;
      case 'noProxyExtra': {
        if (!Array.isArray(value)) throw new ClashProxyError('E_CONFIG_VALUE', 'noProxyExtra must be an array of strings');
        const list = [];
        for (const item of value) {
          if (typeof item !== 'string') throw new ClashProxyError('E_CONFIG_VALUE', 'noProxyExtra entries must be strings');
          const entry = item.trim();
          if (entry === '') continue;
          if (entry.length > 256 || /[\s,]/.test(entry)) throw new ClashProxyError('E_CONFIG_VALUE', 'noProxyExtra entries must be single host/suffix patterns');
          list.push(entry);
        }
        out.noProxyExtra = list;
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function lastDelay(proxy) {
  const history = proxy?.history;
  if (!Array.isArray(history) || history.length === 0) return null;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const delay = history[index]?.delay;
    if (typeof delay === 'number' && delay > 0) return delay;
  }
  return null;
}

async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

export class ClashProxyService {
  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = normalizeConfig(config ?? {});
    this.paths = dataPaths();
    this.runtimeConfigPath = join(this.paths.dataDir, 'config.generated.yaml');
    this.statePath = join(this.paths.dataDir, 'state.json');

    this.state = 'stopped';
    this.mixedPort = 0;
    this.controllerPort = 0;
    this.controllerSecretCached = undefined;
    this.kernelVersion = undefined;
    this.policyDisposer = undefined;
    this.policyInstalled = false;
    this.lastError = undefined;
    this.logRing = [];
    this.subscriptionConfigured = false;
    this.lastProfileUpdatedAt = undefined;

    this.supervisor = undefined;
    this.controllerClient = undefined;
    this.binaryPath = undefined;
    this.runtimeFingerprint = undefined;
    this.stateWriteSeq = 0;
    // Last `/connections` totals used to derive the instant throughput rates
    // shown in the panel; `/traffic` itself only emits one document every ~2 s.
    this.lastTrafficSample = undefined;
    this.lastMemoryBytes = undefined;

    this.startedAt = undefined;
    this.healthFailures = 0;
    this.autoRestartAttempts = 0;
    this.healthTimer = undefined;
    this.autoUpdateTimer = undefined;
    this.restartTimer = undefined;

    this.pendingStart = undefined;
    this.stopping = false;
    this.disposed = false;

    // The config-editor entry of this plugin row; ctx.fiber.entry is what real
    // consumers (dsh-agent-default-model) pass to configEditor.edit(). A fallback
    // lookup via configEditor.entries() happens in updateConfig().
    this.entry = ctx?.fiber?.entry;
    this.logger = ctx?.logger;
  }

  // ------------------------------------------------------------------ logging

  log(level, ...parts) {
    const message = parts
      .map((part) => (typeof part === 'string' ? part : `[${errorCode(part)}] ${sanitizeMessage(part)}`))
      .join(' ');
    const line = `${new Date().toISOString()} [${level}] ${redactText(message, this.controllerSecretCached)}`;
    this.logRing.push(line);
    if (this.logRing.length > RING_SIZE) this.logRing.splice(0, this.logRing.length - RING_SIZE);
    const logger = this.logger;
    if (logger) {
      const method = typeof logger[level] === 'function' ? logger[level] : logger.info;
      try {
        if (typeof method === 'function') method.call(logger, redactText(message, this.controllerSecretCached));
      } catch {
        /* logging must never break the service */
      }
    } else if (level === 'error') {
      // eslint-disable-next-line no-console
      console.error(line);
    }
  }

  logWarn(...parts) {
    this.log('warn', ...parts);
  }

  logError(...parts) {
    this.log('error', ...parts);
  }

  // ------------------------------------------------------------ persistence

  async persistState() {
    if (this.disposed) return;
    const payload = {
      version: STATE_FILE_VERSION,
      updatedAt: Date.now(),
      state: this.state,
      mixedPort: this.mixedPort || 0,
      controllerPort: this.controllerPort || 0,
      kernelVersion: this.kernelVersion ?? null,
      startedAt: this.startedAt ?? null,
      lastProfileUpdatedAt: this.lastProfileUpdatedAt ?? null,
    };
    try {
      await mkdir(this.paths.dataDir, { recursive: true });
      // A unique suffix per write: overlapping persistState() calls must not
      // rename each other's temp file away (that surfaced as a spurious ENOENT).
      const tmp = `${this.statePath}.${process.pid}.${Date.now()}.${++this.stateWriteSeq}.tmp`;
      await writeFile(tmp, `${JSON.stringify(payload, null, 2)}\n`, { mode: 0o600 });
      await rename(tmp, this.statePath);
    } catch (error) {
      this.log('debug', 'state.json 写入失败', error);
    }
  }

  async readPersistedState() {
    try {
      const raw = await readFile(this.statePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (Number.isFinite(parsed.lastProfileUpdatedAt)) this.lastProfileUpdatedAt = parsed.lastProfileUpdatedAt;
      }
    } catch {
      /* first run or unreadable state: ignore */
    }
  }

  async ensureDataDirs() {
    for (const dir of [this.paths.dataDir, this.paths.cacheDir, this.paths.runDir]) {
      try {
        await mkdir(dir, { recursive: true });
      } catch (error) {
        throw toProxyError(error, 'E_PATH', this.controllerSecretCached);
      }
    }
  }

  // -------------------------------------------------------------- state API

  enabled() {
    return this.state === 'running' || this.state === 'starting' || this.policyInstalled;
  }

  isKernelRunning() {
    return this.state === 'running' && this.supervisor?.state === 'running' && !!this.controllerClient;
  }

  requireController() {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    if (!this.controllerClient || this.state !== 'running') {
      throw new ClashProxyError('E_NOT_RUNNING', 'Clash 内核未运行；请先启动');
    }
    return this.controllerClient;
  }

  // ---------------------------------------------------------------- lifecycle

  async init() {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    await this.ensureDataDirs().catch((error) => this.logWarn('数据目录创建失败', error));
    await this.readPersistedState();

    try {
      const url = await getSubscriptionUrl(this.ctx);
      this.subscriptionConfigured = !!url;
    } catch (error) {
      this.log('debug', '读取订阅凭据失败', error);
    }
    try {
      const secret = await getControllerSecret(this.ctx);
      this.controllerSecretCached = secret || undefined;
    } catch (error) {
      this.log('debug', '准备 controller secret 失败', error);
    }

    if (this.config.mode === 'external') {
      const proxyUrl = this.config.externalProxyUrl;
      if (!proxyUrl) {
        this.lastError = { code: 'E_CONFIG_VALUE', message: 'mode=external 需要 externalProxyUrl', at: Date.now() };
        this.state = 'error';
        this.logError('mode=external 且 externalProxyUrl 为空，保持直连');
        return this.status();
      }
      try {
        parseHttpUrl(proxyUrl, 'externalProxyUrl');
      } catch (error) {
        const wrapped = toProxyError(error, 'E_CONFIG_VALUE', this.controllerSecretCached);
        this.lastError = { code: wrapped.code, message: wrapped.message, at: Date.now() };
        this.state = 'error';
        this.logError('externalProxyUrl 非法，保持直连', error);
        return this.status();
      }
    }

    if (!this.config.autoStart) {
      this.state = 'disabled';
      this.log('info', 'autoStart=false，内核保持停止状态');
      await this.persistState();
      return this.status();
    }

    try {
      await this.start();
    } catch (error) {
      // start() already recorded lastError/state and rolled back resources.
      this.logWarn('自动启动 Clash 失败', error);
    }
    return this.status();
  }

  async start() {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    if (this.pendingStart) return this.pendingStart;
    if (this.state === 'running' && this.enabled()) return this.status();

    this.stopping = false;
    this.pendingStart = this.startInternal().finally(() => {
      this.pendingStart = undefined;
    });
    return this.pendingStart;
  }

  async startInternal() {
    this.state = 'starting';
    this.lastError = undefined;
    let supervisor;
    let policyAttempted = false;
    try {
      await this.ensureDataDirs();
      this.clearTimers();

      if (this.config.mode === 'external') {
        const proxyUrl = this.config.externalProxyUrl;
        if (!proxyUrl) throw new ClashProxyError('E_CONFIG_VALUE', 'mode=external 需要 externalProxyUrl');
        parseHttpUrl(proxyUrl, 'externalProxyUrl');
        policyAttempted = true;
        await this.applyPolicy(proxyUrl);
        this.state = 'running';
        this.startedAt = Date.now();
        this.healthFailures = 0;
        this.autoRestartAttempts = 0;
        await this.persistState();
        this.startAutoUpdateTimer();
        this.log('info', `external 代理策略已生效: ${redactUrl(proxyUrl)}`);
        return this.status();
      }

      // --- managed mihomo mode ------------------------------------------------
      if (this.config.profilePath === '' && !this.subscriptionConfigured) {
        let configured = false;
        try {
          configured = !!(await getSubscriptionUrl(this.ctx));
        } catch {
          configured = false;
        }
        this.subscriptionConfigured = configured;
        if (!configured) throw new ClashProxyError('E_NO_PROFILE', '未配置订阅或本地配置，等直连运行');
      }

      const secret = this.controllerSecretCached ?? (await getControllerSecret(this.ctx));
      if (!secret) throw new ClashProxyError('E_INTERNAL', 'controller secret 不可用');
      this.controllerSecretCached = secret;

      const source = await resolveProfileSource({ ctx: this.ctx, config: this.config, force: false });
      this.lastProfileUpdatedAt = Number.isFinite(source?.updatedAt) ? source.updatedAt : Date.now();
      this.log('info', `配置文件来源: ${source?.source ?? 'unknown'}`);

      const mixedPort = this.config.mixedPort > 0 ? this.config.mixedPort : await pickFreePort();
      const controllerPort = await pickFreePort();
      const fingerprint = createHash('sha256')
        .update(
          JSON.stringify({
            mixedPort,
            controllerPort,
            secret,
            clashMode: this.config.clashMode,
            logLevel: this.config.logLevel,
            sourceUpdatedAt: this.lastProfileUpdatedAt ?? 0,
            profileSource: source?.source ?? '',
          }),
        )
        .digest('hex');

      if (this.runtimeFingerprint !== fingerprint || !(await fileExists(this.runtimeConfigPath))) {
        const text = synthesizeRuntimeConfig(source.text, {
          mixedPort,
          controllerPort,
          controllerSecret: secret,
          mode: this.config.clashMode,
          logLevel: this.config.logLevel,
        });
        await writeRuntimeConfig({ path: this.runtimeConfigPath, text });
        this.runtimeFingerprint = fingerprint;
        this.log('debug', `运行期配置写入 ${this.runtimeConfigPath}`);
      } else {
        this.log('debug', '运行期配置命中缓存（复用现有 config.generated.yaml）');
      }

      const binary = await ensureBinary({
        version: this.config.binaryVersion,
        log: (message) => this.log('debug', message),
      });
      if (!binary?.path) throw new ClashProxyError('E_BINARY_NOT_FOUND', 'mihomo 二进制不可用');
      this.binaryPath = binary.path;

      this.mixedPort = mixedPort;
      this.controllerPort = controllerPort;

      supervisor = new MihomoSupervisor({
        ctx: this.ctx,
        binaryPath: binary.path,
        configPath: this.runtimeConfigPath,
        controllerPort,
        controllerSecret: secret,
        logLevel: this.config.logLevel,
        ringSize: RING_SIZE,
        onState: (kernelState) => this.onKernelState(kernelState),
      });
      this.supervisor = supervisor;
      this.controllerClient = new ControllerClient({ port: controllerPort, secret });
      await withTimeout(supervisor.start({ readyTimeoutMs: KERNEL_READY_TIMEOUT_MS }), KERNEL_START_TIMEOUT_MS, 'mihomo 启动超时');
      const version = await withTimeout(this.controllerClient.version(), 10000, 'controller /version 超时');
      this.kernelVersion = typeof version?.version === 'string' ? version.version : 'unknown';

      policyAttempted = true;
      await this.applyPolicy(`http://127.0.0.1:${mixedPort}`);

      this.state = 'running';
      this.startedAt = Date.now();
      this.healthFailures = 0;
      this.autoRestartAttempts = 0;
      await this.persistState();
      this.startHealthTimer();
      this.startAutoUpdateTimer();
      this.log('info', `mihomo 已启动: mixedPort=${mixedPort} controllerPort=${controllerPort} version=${this.kernelVersion}`);
      return this.status();
    } catch (error) {
      const wrapped = toProxyError(error, 'E_START_FAILED', this.controllerSecretCached);
      await this.disposePolicy({ quiet: true }).catch(() => {});
      try {
        if (supervisor) await supervisor.stop({ timeoutMs: 3000 });
      } catch {
        /* best effort */
      }
      try {
        supervisor?.dispose?.();
      } catch {
        /* best effort */
      }
      try {
        this.controllerClient?.close?.();
      } catch {
        /* best effort */
      }
      this.supervisor = undefined;
      this.controllerClient = undefined;
      this.kernelVersion = undefined;
      this.mixedPort = this.config.mixedPort > 0 ? this.config.mixedPort : 0;
      this.runtimeFingerprint = undefined;
      this.lastError = {
        code: wrapped.code,
        message: sanitizeMessage(wrapped, this.controllerSecretCached),
        at: Date.now(),
      };
      this.state = wrapped.code === 'E_NO_PROFILE' ? 'unconfigured' : 'error';
      this.policyInstalled = false;
      this.policyDisposer = undefined;
      this.clearTimers();
      await this.persistState();

      // v1 simplification per INTERFACES: failMode=closed keeps proxied egress
      // blocked while the kernel is unavailable by pointing the policy at a dead
      // loopback port; failMode=open stays direct (no policy installed).
      if (this.config.failMode === 'closed' && this.state === 'error' && policyAttempted === false) {
        try {
          await this.applyPolicy('http://127.0.0.1:9');
          this.logWarn('failMode=closed: 保持代理策略指向不可用端口，代理请求将失败');
        } catch (policyError) {
          this.logWarn('failMode=closed: 安装阻断策略失败', policyError);
        }
      }
      this.logError('启动 Clash 失败', wrapped);
      throw wrapped;
    }
  }

  async stop() {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    if (this.pendingStart) {
      try {
        await this.pendingStart;
      } catch {
        /* a failed start needs no further stop */
      }
    }
    this.stopping = true;
    if (this.state === 'stopped') {
      this.stopping = false;
      return this.status();
    }
    this.state = 'stopping';
    this.clearTimers();

    // Uninstall the proxy policy first so no request is routed to a kernel that
    // is about to go away. failMode=closed is handled on failed start / crash
    // (policy pointed at a dead port) instead of normal stop; v1 keeps normal
    // stop == direct egress (DESIGN §12 "open" semantics).
    await this.disposePolicy({ quiet: false }).catch((error) => this.logWarn('卸载代理策略失败', error));
    await this.teardownKernel({ stopKernel: true });
    this.state = 'stopped';
    this.stopping = false;
    this.startedAt = undefined;
    this.healthFailures = 0;
    this.log('info', 'Clash 已停止（代理策略已移除，直连）');
    await this.persistState();
    return this.status();
  }

  async restart() {
    await this.stop();
    return this.start();
  }

  async teardownKernel({ stopKernel = true } = {}) {
    const supervisor = this.supervisor;
    this.supervisor = undefined;
    if (supervisor) {
      if (stopKernel) {
        try {
          await withTimeout(supervisor.stop({ timeoutMs: 5000 }), 10000, '内核停止超时');
        } catch (error) {
          this.log('debug', '停止内核失败（忽略）', error);
        }
      }
      try {
        await supervisor.dispose?.();
      } catch (error) {
        this.log('debug', 'dispose 内核失败（忽略）', error);
      }
    }
    const client = this.controllerClient;
    this.controllerClient = undefined;
    try {
      client?.close?.();
    } catch {
      /* best effort */
    }
    this.runtimeFingerprint = undefined;
    this.kernelVersion = undefined;
    this.healthFailures = 0;
    this.clearTimers();
  }

  onKernelState(kernelState) {
    if (this.disposed || this.stopping) return;
    if (kernelState !== 'error') return;
    const kernelError = this.supervisor?.lastError ?? { code: 'E_KERNEL_EXITED', message: 'mihomo 进程异常退出' };
    this.lastError = {
      code: kernelError.code ?? 'E_KERNEL_EXITED',
      message: sanitizeMessage(kernelError.message ?? 'mihomo 进程异常退出', this.controllerSecretCached),
      at: Date.now(),
    };
    this.state = 'error';
    this.kernelVersion = undefined;

    if (this.config.failMode === 'open') {
      // Direct egress while the kernel is down; never leave a dangling policy.
      this.disposePolicy({ quiet: true }).catch(() => {});
    }

    if (this.autoRestartAttempts >= AUTO_RESTART_MAX) {
      this.state = 'failed';
      this.logError(`mihomo 连续退出 ${AUTO_RESTART_MAX} 次，放弃自动重启`, kernelError);
      if (this.config.failMode === 'closed') {
        this.applyPolicy('http://127.0.0.1:9').catch((error) => this.logWarn('安装阻断策略失败', error));
      }
      this.persistState().catch(() => {});
      return;
    }

    const delay = AUTO_RESTART_DELAYS[Math.min(this.autoRestartAttempts, AUTO_RESTART_DELAYS.length - 1)];
    this.autoRestartAttempts += 1;
    this.logWarn(`mihomo 意外退出，${delay}ms 后自动重启（第 ${this.autoRestartAttempts}/${AUTO_RESTART_MAX} 次）`);
    this.clearRestartTimer();
    this.restartTimer = setTimeout(() => {
      this.restartTimer = undefined;
      if (this.disposed) return;
      this.start().catch((error) => {
        this.lastError = {
          code: errorCode(error),
          message: sanitizeMessage(error, this.controllerSecretCached),
          at: Date.now(),
        };
        if (this.autoRestartAttempts >= AUTO_RESTART_MAX) this.state = 'failed';
        this.persistState().catch(() => {});
      });
    }, delay);
    this.restartTimer.unref?.();
    this.persistState().catch(() => {});
  }

  clearRestartTimer() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = undefined;
    }
  }

  clearTimers() {
    if (this.healthTimer) {
      clearInterval(this.healthTimer);
      this.healthTimer = undefined;
    }
    if (this.autoUpdateTimer) {
      clearInterval(this.autoUpdateTimer);
      this.autoUpdateTimer = undefined;
    }
    this.clearRestartTimer();
  }

  startHealthTimer() {
    if (this.healthTimer) clearInterval(this.healthTimer);
    const interval = Math.max(1000, Number(this.config.healthIntervalMs) || 60000);
    this.healthTimer = setInterval(() => {
      void this.checkHealth();
    }, interval);
    this.healthTimer.unref?.();
  }

  async checkHealth() {
    if (this.disposed || this.state !== 'running' || this.config.mode === 'external') return;
    const client = this.controllerClient;
    if (!client) return;
    try {
      const version = await withTimeout(client.version(), 8000, '健康检查超时');
      if (typeof version?.version === 'string') this.kernelVersion = version.version;
      this.healthFailures = 0;
    } catch (error) {
      this.healthFailures += 1;
      this.logWarn(`controller 健康检查失败 (${this.healthFailures}/3)`, error);
      if (this.healthFailures >= 3) {
        this.healthFailures = 0;
        this.logWarn('controller 连续不可用，尝试重启内核');
        this.restart().catch((restartError) => this.logError('自动重启失败', restartError));
      }
    }
  }

  startAutoUpdateTimer() {
    if (this.autoUpdateTimer) clearInterval(this.autoUpdateTimer);
    const hours = Number(this.config.autoUpdateProfileHours);
    if (!Number.isFinite(hours) || hours <= 0) return;
    if (this.config.profilePath !== '') return;
    this.autoUpdateTimer = setInterval(() => {
      void this.autoUpdateProfile();
    }, Math.min(hours * 3600 * 1000, 24 * 3600 * 1000));
    this.autoUpdateTimer.unref?.();
  }

  async autoUpdateProfile() {
    if (this.disposed || this.state !== 'running') return;
    if (this.config.mode !== 'mihomo') return;
    try {
      this.log('info', '自动更新订阅配置');
      await this.reloadProfile({ force: true });
    } catch (error) {
      this.logWarn('自动更新订阅失败（保留旧配置）', error);
    }
  }

  // ------------------------------------------------------------- proxy policy

  async applyPolicy(proxyUrl) {
    await this.disposePolicy({ quiet: true });
    const policy = await installProxyPolicy({
      proxyUrl,
      noProxyExtra: Array.isArray(this.config.noProxyExtra) ? this.config.noProxyExtra.slice() : [],
      report: (message) => this.log('debug', `proxy-policy: ${message}`),
    });
    if (!policy || typeof policy.dispose !== 'function') {
      throw new ClashProxyError('E_PROXY_POLICY_INSTALL', 'installProxyPolicy did not return a disposer');
    }
    this.policyDisposer = policy.dispose;
    this.policyInstalled = true;
  }

  async disposePolicy({ quiet = true } = {}) {
    const disposer = this.policyDisposer;
    this.policyDisposer = undefined;
    this.policyInstalled = false;
    if (!disposer) return;
    try {
      await disposer();
      this.log('debug', '代理策略已卸载');
    } catch (error) {
      const wrapped = toProxyError(error, 'E_PROXY_POLICY_INSTALL', this.controllerSecretCached);
      if (quiet) this.log('debug', '卸载代理策略失败（忽略）', wrapped);
      else this.logWarn('卸载代理策略失败', wrapped);
    }
  }

  // --------------------------------------------------------------- config API

  async getConfig() {
    const config = this.config;
    let subscriptionConfigured = this.subscriptionConfigured;
    try {
      subscriptionConfigured = !!(await getSubscriptionUrl(this.ctx));
    } catch {
      /* keep cached flag */
    }
    return {
      mode: config.mode,
      externalProxyUrl: config.externalProxyUrl ? redactUrl(config.externalProxyUrl) : '',
      externalProxyUrlConfigured: !!config.externalProxyUrl,
      profilePath: config.profilePath ?? '',
      subscriptionUrlConfigured: subscriptionConfigured,
      subscriptionUserAgent: config.subscriptionUserAgent ?? '',
      mixedPort: config.mixedPort ?? 0,
      clashMode: config.clashMode,
      autoStart: config.autoStart,
      failMode: config.failMode,
      noProxyExtra: Array.isArray(config.noProxyExtra) ? config.noProxyExtra.slice() : [],
      binaryVersion: config.binaryVersion,
      logLevel: config.logLevel,
      healthIntervalMs: config.healthIntervalMs,
      autoUpdateProfileHours: config.autoUpdateProfileHours,
      testUrl: config.testUrl,
      editableFields: EDITABLE_FIELDS.slice(),
      dataDir: this.paths.dataDir,
      runtimeConfigPath: this.runtimeConfigPath,
    };
  }

  async updateConfig(patch) {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    const normalizedPatch = normalizePatch(patch);
    const changedFields = Object.keys(normalizedPatch);
    if (changedFields.length === 0) {
      return { config: await this.getConfig(), applied: false, restartNeeded: false, restartFields: [] };
    }

    const editor = this.ctx?.get?.('configEditor');
    if (!editor || typeof editor.edit !== 'function') {
      throw new ClashProxyError('E_CONFIG_EDITOR', 'configuration editor is not available in this profile; change was not saved');
    }
    let entry = await this.resolveConfigEntry(editor);
    if (!entry) {
      throw new ClashProxyError('E_CONFIG_EDITOR', 'this plugin row was not found in the config editor; change was not saved');
    }

    const applyPatch = (current) => ({
      ...(typeof current === 'object' && current !== null ? current : {}),
      ...normalizedPatch,
    });
    let saved = false;
    let lastEditorError;
    for (let attempt = 0; attempt < 2 && !saved; attempt += 1) {
      try {
        await editor.edit(entry, applyPatch);
        saved = true;
        this.entry = entry;
      } catch (error) {
        lastEditorError = error;
        const stale = /no longer available|not found|unknown entry/i.test(String(error?.message ?? ''));
        if (!stale) break;
        entry = await this.resolveConfigEntry(editor);
        if (!entry) break;
      }
    }
    if (!saved) {
      throw new ClashProxyError(
        'E_CONFIG_EDITOR',
        `configuration editor rejected the change: ${sanitizeMessage(lastEditorError, this.controllerSecretCached)}`,
        lastEditorError,
      );
    }
    this.log('info', `配置已保存: ${changedFields.join(', ')}`);

    // The editor persists and reloads the plugin fiber; keep this instance's
    // config consistent so a caller observing immediately still sees the value.
    this.config = normalizeConfig({ ...this.config, ...normalizedPatch });

    const restartFields = [];
    for (const key of changedFields) {
      if (KEY_RESTART_FIELDS.includes(key)) restartFields.push(key);
    }
    if (normalizedPatch.clashMode !== undefined && this.state === 'running' && this.controllerClient) {
      try {
        await this.controllerClient.setMode(normalizedPatch.clashMode);
      } catch (error) {
        this.logWarn('clashMode 热切换失败，将随重启生效', error);
        if (!restartFields.includes('clashMode')) restartFields.push('clashMode');
      }
    }
    if (this.state === 'running') {
      if (normalizedPatch.healthIntervalMs !== undefined) this.startHealthTimer();
      if (normalizedPatch.autoUpdateProfileHours !== undefined) this.startAutoUpdateTimer();
    }

    return {
      config: await this.getConfig(),
      applied: true,
      restartNeeded: restartFields.length > 0,
      restartFields,
      changedFields,
    };
  }

  async resolveConfigEntry(editor) {
    if (this.entry) return this.entry;
    try {
      const entries = await Promise.resolve(editor.entries?.());
      if (Array.isArray(entries)) {
        const found = entries.find((candidate) => {
          const options = candidate?.options ?? {};
          return options.id === 'dsh-clash-proxy'
            || options.id === '@local/dsh-clash-proxy'
            || options.name === '@local/dsh-clash-proxy'
            || options.name === 'dsh-clash-proxy';
        });
        if (found) return found;
      }
    } catch (error) {
      this.log('debug', 'configEditor.entries() 读取失败', error);
    }
    return undefined;
  }

  // ---------------------------------------------------------- subscription API

  async getSubscriptionSummary() {
    let url;
    try {
      url = await getSubscriptionUrl(this.ctx);
    } catch (error) {
      this.log('debug', '读取订阅凭据失败', error);
    }
    this.subscriptionConfigured = !!url;
    return {
      configured: !!url,
      host: url ? redactUrl(url) : '',
      updatedAt: this.lastProfileUpdatedAt ?? null,
      profilePath: this.config.profilePath ?? '',
    };
  }

  async setSubscription(url) {
    if (typeof url !== 'string' || url.trim() === '') {
      throw new ClashProxyError('E_SUBSCRIPTION_URL', 'subscription url must be a non-empty string');
    }
    const href = parseHttpUrl(url.trim(), 'subscription url');
    await setSubscriptionUrl(this.ctx, href);
    this.subscriptionConfigured = true;
    this.log('info', `订阅 URL 已写入凭据: ${redactUrl(href)}`);
    return this.getSubscriptionSummary();
  }

  async refreshSubscription() {
    let url;
    try {
      url = await getSubscriptionUrl(this.ctx);
    } catch (error) {
      throw toProxyError(error, 'E_SUBSCRIPTION_MISSING', this.controllerSecretCached);
    }
    if (!url) throw new ClashProxyError('E_SUBSCRIPTION_MISSING', '未配置订阅 URL');
    if (this.state === 'running' && this.config.mode === 'mihomo') {
      const result = await this.reloadProfile({ force: true });
      return { ...(await this.getSubscriptionSummary()), reloaded: true, via: result.via };
    }
    // Not running: download and cache the profile for the next start.
    try {
      const source = await resolveProfileSource({ ctx: this.ctx, config: this.config, force: true });
      this.lastProfileUpdatedAt = Number.isFinite(source?.updatedAt) ? source.updatedAt : Date.now();
      await this.persistState();
    } catch (error) {
      // DESIGN §12: keep the previously cached profile when a refresh fails.
      throw toProxyError(error, 'E_SUBSCRIPTION_HTTP', this.controllerSecretCached);
    }
    return { ...(await this.getSubscriptionSummary()), reloaded: false };
  }

  // ------------------------------------------------------------------ profile

  async reloadProfile({ force = false } = {}) {
    if (this.disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
    if (this.config.mode !== 'mihomo') throw new ClashProxyError('E_STATE', 'external 模式没有 mihomo 配置可重载');
    const client = this.requireController();
    const secret = this.controllerSecretCached;
    if (!secret || !this.mixedPort || !this.controllerPort) {
      throw new ClashProxyError('E_STATE', '内核端口/secret 尚未就绪，无法重载配置');
    }
    const source = await resolveProfileSource({ ctx: this.ctx, config: this.config, force: force === true });
    const text = synthesizeRuntimeConfig(source.text, {
      mixedPort: this.mixedPort,
      controllerPort: this.controllerPort,
      controllerSecret: secret,
      mode: this.config.clashMode,
      logLevel: this.config.logLevel,
    });
    await writeRuntimeConfig({ path: this.runtimeConfigPath, text });
    this.runtimeFingerprint = undefined;
    this.lastProfileUpdatedAt = Number.isFinite(source?.updatedAt) ? source.updatedAt : Date.now();
    this.log('info', `配置已刷新 (${source?.source ?? 'unknown'})`);

    let via = 'controller';
    try {
      // mihomo: reload the running kernel from the regenerated file without a
      // process restart when the controller supports it.
      await withTimeout(client.request('PUT', '/configs?force=true', {}), 20000, 'mihomo 重载配置超时');
    } catch (error) {
      this.logWarn('controller 重载失败，回退为重启内核', error);
      await this.restart();
      via = 'restart';
    }
    await this.persistState();
    return { reloaded: true, via, source: source?.source ?? null, updatedAt: this.lastProfileUpdatedAt ?? null };
  }

  // ----------------------------------------------------------------- proxies

  async getProxies() {
    const client = this.requireController();
    let payload;
    try {
      payload = await withTimeout(client.proxies(), 20000, 'controller /proxies 超时');
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
    const proxies = payload?.proxies && typeof payload.proxies === 'object' ? payload.proxies : payload;
    const entries = new Map();
    if (proxies && typeof proxies === 'object' && !Array.isArray(proxies)) {
      for (const [name, value] of Object.entries(proxies)) entries.set(name, value);
    }
    const groups = [];
    for (const [name, proxy] of entries) {
      if (!Array.isArray(proxy?.all)) continue;
      groups.push({
        name,
        type: typeof proxy.type === 'string' ? proxy.type : 'unknown',
        now: typeof proxy.now === 'string' ? proxy.now : '',
        ...(typeof proxy.icon === 'string' && proxy.icon ? { icon: proxy.icon } : {}),
        all: proxy.all.map((nodeName) => {
          const node = entries.get(nodeName);
          return {
            name: nodeName,
            type: typeof node?.type === 'string' ? node.type : 'unknown',
            delay: lastDelay(node),
            ...(node?.udp === true ? { udp: true } : {}),
            ...(node?.xudp === true ? { xudp: true } : {}),
            ...(node?.tfo === true ? { tfo: true } : {}),
            ...(node?.mptcp === true ? { mptcp: true } : {}),
            ...(node?.smux === true ? { smux: true } : {}),
          };
        }),
      });
    }
    return { groups };
  }

  async selectNode(group, node) {
    if (typeof group !== 'string' || group.trim() === '' || typeof node !== 'string' || node.trim() === '') {
      throw new ClashProxyError('E_CONFIG_VALUE', 'group and node must be non-empty strings');
    }
    const client = this.requireController();
    try {
      await withTimeout(client.select(group.trim(), node.trim()), 15000, 'controller 选择节点超时');
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
    return { group: group.trim(), node: node.trim() };
  }

  async delayNodes(targets = [], group) {
    const client = this.requireController();
    let names = [];
    if (typeof targets === 'string') names = [targets];
    else if (Array.isArray(targets)) names = targets.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim());
    names = [...new Set(names)];
    if (names.length === 0) {
      // No explicit nodes: measure the currently selected node of each group, or
      // every node of the requested group.
      const data = await this.getProxies();
      if (typeof group === 'string' && group !== '') {
        const match = data.groups.find((candidate) => candidate.name === group);
        if (match) names = match.all.map((item) => item.name);
      } else {
        names = data.groups.map((candidate) => candidate.now).filter((value) => typeof value === 'string' && value !== '');
      }
    }
    if (names.length === 0) return { results: [] };
    const results = await mapLimit(names, 4, async (name) => {
      try {
        const result = await withTimeout(
          client.delay({ name, url: this.config.testUrl, timeout: 5000 }),
          12000,
          `delay ${name} 超时`,
        );
        return { name, delay: typeof result?.delay === 'number' ? result.delay : null };
      } catch (error) {
        return { name, delay: null, error: errorCode(error) };
      }
    });
    return { results };
  }

  // ------------------------------------------------------------- connections

  /**
   * Instantaneous traffic rates plus lifetime totals and kernel memory.
   *
   * Rates are derived from the delta between `/connections` snapshots: the
   * dedicated `/traffic` stream only flushes its first document after ~2 s,
   * which is far too slow for a 1 s UI poll, while `/connections` answers in
   * a few milliseconds.
   */
  async getTraffic() {
    const snapshot = await this.getConnections();
    const now = Date.now();
    const previous = this.lastTrafficSample;
    let up = 0;
    let down = 0;
    if (previous) {
      const elapsed = (now - previous.at) / 1000;
      if (elapsed >= 0.05) {
        up = Math.max(0, Math.round((snapshot.uploadTotal - previous.upTotal) / elapsed));
        down = Math.max(0, Math.round((snapshot.downloadTotal - previous.downTotal) / elapsed));
      }
    }
    this.lastTrafficSample = { upTotal: snapshot.uploadTotal, downTotal: snapshot.downloadTotal, at: now };
    if (Number.isFinite(Number(snapshot.memoryBytes)) && Number(snapshot.memoryBytes) > 0) {
      this.lastMemoryBytes = Number(snapshot.memoryBytes);
    }
    this.refreshMemoryInBackground();
    return {
      up,
      down,
      upTotal: snapshot.uploadTotal,
      downTotal: snapshot.downloadTotal,
      // `/connections` reports kernel memory only on some polls; the last known
      // reading is kept so the widget does not flicker between value and blank
      // (`/memory` itself parks a zero warm-up document for ~2 s, which would
      // stall a 1 s poll).
      memoryBytes: snapshot.memoryBytes ?? this.lastMemoryBytes ?? null,
      memoryLimitBytes: null,
    };
  }

  /**
   * Refresh the cached kernel memory reading in the background.
   *
   * `/memory` streams a zero warm-up document first and only reports the real
   * figure ~2 s later, so it cannot sit in the 1 s polling path; the cached
   * value is refreshed at most once every 30 s and shared by every request.
   */
  refreshMemoryInBackground() {
    const now = Date.now();
    if (this.memoryRefreshAt !== undefined && now - this.memoryRefreshAt < 30000) return;
    this.memoryRefreshAt = now;
    let client;
    try {
      client = this.requireController();
    } catch {
      return;
    }
    withTimeout(client.memory(), 8000, 'controller /memory 超时')
      .then((memory) => {
        const inuse = Number(memory?.inuse);
        if (Number.isFinite(inuse) && inuse > 0) this.lastMemoryBytes = inuse;
      })
      .catch(() => {
        // A failed memory probe only means the widget keeps its previous value.
      });
  }

  /** Active connection table (`/connections`), flattened for the panel. */
  async getConnections() {
    const client = this.requireController();
    let payload;
    try {
      payload = await withTimeout(client.connections(), 15000, 'controller /connections 超时');
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
    const count = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
    const text = (value) => (typeof value === 'string' ? value : '');
    const listed = Array.isArray(payload?.connections) ? payload.connections : [];
    return {
      uploadTotal: count(payload?.uploadTotal),
      downloadTotal: count(payload?.downloadTotal),
      memoryBytes: Number.isFinite(Number(payload?.memory)) && Number(payload.memory) > 0 ? Number(payload.memory) : null,
      connections: listed.map((item) => {
        const metadata = item && typeof item === 'object' && item.metadata && typeof item.metadata === 'object' ? item.metadata : {};
        return {
          id: text(item?.id),
          host: text(metadata.host),
          destinationIP: text(metadata.destinationIP),
          destinationPort: text(metadata.destinationPort),
          sourceIP: text(metadata.sourceIP),
          sourcePort: text(metadata.sourcePort),
          network: text(metadata.network),
          type: text(metadata.type),
          processPath: text(metadata.processPath),
          rule: text(item?.rule),
          rulePayload: text(item?.rulePayload),
          chains: Array.isArray(item?.chains) ? item.chains.filter((chain) => typeof chain === 'string') : [],
          upload: count(item?.upload),
          download: count(item?.download),
          start: text(item?.start),
        };
      }),
    };
  }

  /**
   * Close one connection by id, or every connection when `id` is empty.
   * @param {string} [id] connection id from `getConnections`.
   */
  async closeConnections(id) {
    const target = typeof id === 'string' ? id.trim() : '';
    const client = this.requireController();
    try {
      if (target !== '') await withTimeout(client.closeConnections(target), 15000, 'controller 关闭连接超时');
      else await withTimeout(client.closeConnections(), 15000, 'controller 清空连接超时');
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
    return { closed: target === '' ? 'all' : target };
  }

  // ------------------------------------------------------------------- rules

  async getRules() {
    const client = this.requireController();
    try {
      const [rules, configs] = await Promise.all([
        withTimeout(client.rules(), 20000, 'controller /rules 超时'),
        withTimeout(client.configs(), 20000, 'controller /configs 超时').catch(() => undefined),
      ]);
      const listed = Array.isArray(rules?.rules) ? rules.rules : Array.isArray(rules) ? rules : [];
      const mode = typeof configs?.mode === 'string' ? configs.mode : this.config.clashMode;
      return { mode, rules: listed };
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
  }

  async setMode(mode) {
    if (!CLASH_MODE_VALUES.includes(mode)) {
      throw new ClashProxyError('E_MODE', `mode must be one of ${CLASH_MODE_VALUES.join('/')}`);
    }
    const client = this.requireController();
    try {
      await withTimeout(client.setMode(mode), 15000, 'controller 切换模式超时');
    } catch (error) {
      throw toProxyError(error, 'E_CONTROLLER_HTTP', this.controllerSecretCached);
    }
    this.config = normalizeConfig({ ...this.config, clashMode: mode });
    this.log('info', `规则模式切换为 ${mode}`);
    return { mode };
  }

  // -------------------------------------------------------------------- logs

  getLogs(lines = 200) {
    const requested = Math.min(MAX_LOG_LINES, Math.max(1, Number.isFinite(Number(lines)) ? Math.trunc(Number(lines)) : 200));
    const kernel = typeof this.supervisor?.logs === 'function' ? this.supervisor.logs(requested) : [];
    const kernelLines = Array.isArray(kernel) ? kernel.map((line) => redactText(line, this.controllerSecretCached)) : [];
    const ownLines = this.logRing.slice(-requested).map((line) => redactText(line, this.controllerSecretCached));
    const combined = [...kernelLines, ...ownLines];
    const tail = combined.slice(-requested);
    return { lines: tail, count: tail.length };
  }

  // -------------------------------------------------------------------- test

  async testProxy() {
    if (!this.policyInstalled) {
      throw new ClashProxyError('E_NOT_RUNNING', '代理策略未安装，无法测试（请先启动）');
    }
    const started = performance.now();
    try {
      const response = await fetch(this.config.testUrl, {
        method: 'GET',
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const ms = Math.round(performance.now() - started);
      try {
        await response.body?.cancel?.();
      } catch {
        /* ignore body cancellation errors */
      }
      this.log('info', `代理测试: HTTP ${response.status} in ${ms}ms`);
      return { ok: !!response.ok, status: response.status, ms, url: this.config.testUrl };
    } catch (error) {
      throw new ClashProxyError('E_TEST_FAILED', `代理连通性测试失败: ${sanitizeMessage(error, this.controllerSecretCached)}`, error);
    }
  }

  // ---------------------------------------------------------------- diagnose

  async diagnose(lines = 200) {
    const checks = [];
    const binaryPath = this.binaryPath;
    if (binaryPath) {
      let executable = false;
      try {
        await access(binaryPath, FS.X_OK);
        executable = true;
      } catch {
        executable = false;
      }
      checks.push({ name: 'binary', ok: executable, detail: binaryPath });
    } else {
      checks.push({ name: 'binary', ok: false, detail: '未解析 mihomo 二进制（尚未启动）' });
    }
    let runtimeConfig = false;
    try {
      await access(this.runtimeConfigPath, FS.R_OK);
      runtimeConfig = true;
    } catch {
      runtimeConfig = false;
    }
    checks.push({ name: 'runtime-config', ok: runtimeConfig, detail: this.runtimeConfigPath });
    checks.push({ name: 'proxy-policy', ok: this.policyInstalled, detail: this.policyInstalled ? 'installed' : 'not installed' });
    checks.push({
      name: 'kernel',
      ok: this.isKernelRunning(),
      detail: `state=${this.state} supervisor=${this.supervisor?.state ?? 'none'} version=${this.kernelVersion ?? '-'}`,
    });
    if (this.controllerClient && this.state === 'running') {
      try {
        const version = await withTimeout(this.controllerClient.version(), 8000, 'controller 超时');
        checks.push({ name: 'controller', ok: true, detail: `version=${version?.version ?? 'unknown'}` });
      } catch (error) {
        checks.push({ name: 'controller', ok: false, detail: sanitizeMessage(error, this.controllerSecretCached) });
      }
    }
    const subscription = await this.getSubscriptionSummary();
    checks.push({ name: 'subscription', ok: subscription.configured, detail: subscription.configured ? subscription.host : 'not configured' });
    return {
      generatedAt: Date.now(),
      state: this.state,
      mode: this.config.mode,
      config: await this.getConfig(),
      checks,
      lastError: this.lastError ?? null,
      logs: this.getLogs(lines).lines,
    };
  }

  // ------------------------------------------------------------------- status

  async status() {
    let configured = this.subscriptionConfigured;
    let host = '';
    try {
      const url = await getSubscriptionUrl(this.ctx);
      configured = !!url;
      host = url ? redactUrl(url) : '';
    } catch (error) {
      this.log('debug', 'status 读取订阅凭据失败', sanitizeMessage(error, this.controllerSecretCached));
    }
    this.subscriptionConfigured = configured;
    return {
      enabled: this.enabled(),
      state: this.state,
      mixedPort: this.mixedPort || 0,
      controllerPort: this.controllerPort || 0,
      mode: this.config.mode,
      externalProxyUrlHost: this.config.externalProxyUrl ? redactUrl(this.config.externalProxyUrl) : '',
      clashMode: this.config.clashMode,
      binaryVersion: this.config.binaryVersion,
      kernelVersion: this.kernelVersion ?? null,
      subscription: { configured, host, updatedAt: this.lastProfileUpdatedAt ?? null },
      policyInstalled: this.policyInstalled,
      failMode: this.config.failMode,
      lastError: this.lastError ?? null,
      startedAt: this.startedAt ?? null,
      uptimeMs: this.startedAt ? Math.max(0, Date.now() - this.startedAt) : 0,
      autoStart: this.config.autoStart,
    };
  }

  // ------------------------------------------------------------------ dispose

  dispose() {
    if (this.disposed) return Promise.resolve();
    this.disposed = true;
    this.stopping = true;
    this.clearTimers();
    const cleanup = async () => {
      await this.disposePolicy({ quiet: true }).catch(() => {});
      await this.teardownKernel({ stopKernel: true }).catch(() => {});
    };
    return cleanup().catch((error) => {
      // eslint-disable-next-line no-console
      console.error(`[dsh-clash-proxy] dispose failed: ${sanitizeMessage(error, this.controllerSecretCached)}`);
    });
  }
}
