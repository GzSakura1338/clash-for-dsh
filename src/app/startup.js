import fs from 'node:fs/promises';
import { ClashProxyError } from '../infra/errors.js';
import { stringifyYaml } from '../infra/yaml.js';
import { writeAtomic } from '../infra/fs-atomic.js';
import { buildArgs } from '../kernel/args.js';
import { runStartupScript } from '../kernel/startup-script.js';
import { tickAutoBackup } from './ops/backup.js';
import { Supervisor } from '../kernel/supervisor.js';
import { waitReady } from '../kernel/readiness.js';
import { HealthMonitor } from '../kernel/health.js';
import { resolveBinary } from '../kernel/binary/resolve.js';
import { verifyBinary } from '../kernel/binary/verify.js';
import { ControllerClient } from '../control/client.js';
import { getVersion } from '../control/version.js';
import { setMode } from '../control/rules.js';
import { pickFreePort } from '../control/ports.js';
import { installPolicy, restorePolicy } from '../egress/policy.js';
import { diffExpectation, expectation, matches, staleError } from '../egress/expectation.js';
import { composeBase } from '../profile/compose.js';
import { enhance } from '../enhance/pipeline.js';
import { capture } from '../enhance/authoritative.js';
import { loadPersistedState, savePersistedState } from '../state/persist.js';

const KERNEL_START_TIMEOUT_MS = 90000;

export class Engine {
  #deps;
  #supervisor;
  #client;
  #policy;
  #observed;
  #lastDrift = '';
  #lastDriftChanges = [];
  #disposed = false;
  #drifted = false;
  #health;
  #starting;

  #seams;

  constructor(deps) {
    this.#deps = deps;
    this.#seams = {
      resolveBinary,
      verifyBinary,
      waitReady,
      installPolicy,
      restorePolicy,
      setMode,
      supervisorFactory: (options) => new Supervisor(options),
      ...(deps.startup || {}),
    };
  }

  get supervisor() {
    return this.#supervisor;
  }

  get client() {
    return this.#client;
  }

  get policyHandle() {
    return this.#policy;
  }

  async refreshEgress() {
    return this.verifyEgress().catch(() => false);
  }

  get egressDetail() {
    return this.#lastDrift || '';
  }

  get egressChanges() {
    return this.#lastDriftChanges.slice();
  }

  get egressDrift() {
    return this.#drifted;
  }

  get expectation() {
    const state = this.#deps.runtime.snapshot();
    return expectation({ mode: state.mode, generation: state.generation, ports: state.ports });
  }

  async verifyEgress() {
    const state = this.#deps.runtime.snapshot();
    const current = {
      mode: state.mode,
      generation: state.generation,
      mixed: state.ports.mixed,
      controller: state.ports.controller,
    };
    if (!this.#observed) {
      this.#observed = current;
      this.#drifted = false;
      return true;
    }
    if (matches(current, this.#observed)) { this.#drifted = false; this.#lastDrift = ''; this.#lastDriftChanges = []; return true; }
    this.#drifted = true;
    this.#lastDrift = staleError(this.#observed, current).message;
    this.#lastDriftChanges = diffExpectation(this.#observed, current);
    this.#deps.log.warn('egress', this.#lastDrift);
    this.#observed = current;
    if (current.mixed > 0 && current.mode !== 'external') {
      await this.#seams.restorePolicy(this.#policy).catch(() => {});
      this.#policy = await installPolicy({
        proxyUrl: `http://127.0.0.1:${current.mixed}`,
        noProxyExtra: this.#deps.settings.noProxyExtra,
        log: this.#deps.log,
      }).catch(() => undefined);
    }
    return false;
  }

  async init() {
    const { paths, runtime, store, settings, log } = this.#deps;
    const persisted = await loadPersistedState(paths);
    if (persisted) {
      runtime.set({ mode: persisted.mode || settings.mode, ports: persisted.ports || { mixed: 0, controller: 0 } });
      runtime.markKernel({ version: persisted.kernel?.version || settings.binaryVersion });
    }
    await store.load();
    const mixed = Number(settings.mixedPort) > 0 ? settings.mixedPort : await pickFreePort(0);
    const controller = runtime.snapshot().ports.controller || await pickFreePort(0);
    runtime.setPorts({ mixed: Number(mixed), controller: Number(controller) });
    this.#client = new ControllerClient({ baseUrl: `http://127.0.0.1:${controller}`, secret: this.#deps.controllerSecret() });
    log.info('engine', `ports mixed=${mixed} controller=${controller}`);
  }

  async start() {
    this.#ensureLive();
    if (this.#starting) return this.#starting;
    this.#starting = this.#startOnce().finally(() => {
      this.#starting = undefined;
    });
    return this.#starting;
  }

  async #startOnce() {
    const { runtime, settings } = this.#deps;
    if (settings.mode === 'external') {
      runtime.setHealth({ kernel: 'external' });
      await runStartupScript({ path: settings.startupScript, log: this.#deps.log });
      return { mode: 'external' };
    }
    if (this.#supervisor?.running) return { pid: this.#supervisor.pid };
    runtime.setHealth({ kernel: 'starting' });

    let policy;
    try {
      const config = await this.#buildRuntimeConfig();
      const binary = await this.#resolveBinary();
      const supervisor = this.#seams.supervisorFactory({
        binaryPath: binary,
        args: buildArgs({
          runtimePath: this.#deps.paths.runtimePath,
          dataDir: this.#deps.paths.dataDir,
          controllerPort: runtime.snapshot().ports.controller,
          logLevel: settings.logLevel,
        }),
        runDir: this.#deps.paths.dataDir,
        log: this.#deps.log,
        onExit: (event) => this.#onKernelExit(event),
      });
      supervisor.spawn();
      this.#supervisor = supervisor;
      runtime.markKernel({ pid: supervisor.pid, startedAt: Date.now() });
      await this.#seams.waitReady({
        probe: () => getVersion(this.#client).then(() => true, () => false),
        timeoutMs: KERNEL_START_TIMEOUT_MS,
      });
      policy = await this.#installEgress(config);
      await this.#seams.setMode(this.#client, capture(settings, { ...runtime.snapshot().ports, controllerSecret: this.#deps.controllerSecret() }).mode);
      this.#observed = undefined;
      await this.verifyEgress().catch(() => {});
      this.#startMonitors();
      await this.#persist();
      runtime.setHealth({ kernel: 'running', controller: 'ready' });
      await runStartupScript({ path: settings.startupScript, log: this.#deps.log });
      return { pid: supervisor.pid };
    } catch (err) {
      await this.#rollback(policy, err);
      this.#deps.runtime.setHealth({ kernel: 'failed', controller: 'down' });
      throw err instanceof ClashProxyError ? err : new ClashProxyError('E_KERNEL_START', 'kernel start failed', err);
    }
  }

  async #buildRuntimeConfig() {
    const { settings, store, runtime, log } = this.#deps;
    const resolved = await this.#deps.updater.resolveCurrent();
    const base = composeBase({ settings, profileText: resolved.text });
    const ports = { ...runtime.snapshot().ports, controllerSecret: this.#deps.controllerSecret() };
    const result = await enhance({ base, settings, store, ports, scriptTimeoutMs: settings.scriptTimeoutMs });
    for (const error of result.errors) log.warn('enhance', `${error.step} ${error.uid || ''} ${error.message}`);
    await writeAtomic(this.#deps.paths.runtimePath, stringifyYaml(result.config));
    return result.config;
  }

  async #resolveBinary() {
    const { paths, settings, log } = this.#deps;
    const binary = await this.#seams.resolveBinary({
      version: settings.binaryVersion,
      cacheDir: paths.cacheDir,
      dataDir: paths.dataDir,
      overridePath: undefined,
    });
    await this.#seams.verifyBinary(binary);
    log.info('engine', `binary ${binary}`);
    try {
      await fs.access(paths.runtimePath);
    } catch (err) {
      throw new ClashProxyError('E_RUNTIME_WRITE', 'runtime config missing after enhance', err);
    }
    return binary;
  }

  async #installEgress(config) {
    const { settings, runtime, log } = this.#deps;
    const mixed = Number(config['mixed-port'] || runtime.snapshot().ports.mixed || 0);
    if (mixed <= 0) return undefined;
    const handle = await this.#seams.installPolicy({ proxyUrl: `http://127.0.0.1:${mixed}`, noProxyExtra: settings.noProxyExtra, log });
    this.#policy = handle;
    runtime.set({ controllerSecretPresent: Boolean(this.#deps.controllerSecret()) });
    log.info('engine', `egress policy installed on mixed-port ${mixed}`);
    return handle;
  }

  #startMonitors() {
    const { settings, runtime, timers, log } = this.#deps;
    this.#health?.stop();
    this.#health = new HealthMonitor({
      probe: () => getVersion(this.#client).then(async () => {
        await this.verifyEgress().catch(() => {});
        return true;
      }, () => false),
      intervalMs: settings.healthIntervalMs,
      onRestart: () => this.restart(),
      onGiveUp: () => runtime.setHealth({ kernel: 'failed' }),
      log,
    });
    this.#health.start();
    timers.every(30 * 1000, () => this.#deps.updater.tickAutoUpdate().catch(() => {}), 'profile-auto-update');
    if ((Number(settings.autoBackupHours) || 0) > 0) {
      timers.every(30 * 60 * 1000, () => tickAutoBackup(this.#deps).catch(() => {}), 'auto-backup');
    }
  }

  #onKernelExit(event) {
    const detail = event.error
      ? `spawn error: ${event.error}`
      : `exited code=${event.code} signal=${event.signal}`;
    this.#deps.log.warn('engine', `kernel ${detail}`);
    this.#deps.runtime.setHealth({ kernel: event.error ? 'failed' : 'exited', controller: 'down' });
    this.#deps.runtime.setLastError(
      new ClashProxyError(event.error ? 'E_KERNEL_SPAWN' : 'E_KERNEL_EXITED', `kernel ${detail}`),
    );
    this.#observed = undefined;
    this.#lastDrift = '';
    this.#lastDriftChanges = [];
    this.#dropEgress();
  }

  #dropEgress() {
    const handle = this.#policy;
    this.#policy = undefined;
    if (!handle) return;
    Promise.resolve(this.#seams.restorePolicy(handle))
      .catch((err) => this.#deps.log.warn('egress', `policy restore failed: ${err && err.message ? err.message : err}`));
  }

  async #rollback(policy, err) {
    const handle = policy ?? this.#policy;
    this.#policy = undefined;
    this.#observed = undefined;
    this.#lastDrift = '';
    this.#lastDriftChanges = [];
    if (handle) await this.#seams.restorePolicy(handle).catch(() => {});
    await this.#supervisor?.stop().catch(() => {});
    this.#supervisor = undefined;
    this.#deps.runtime.setLastError(err);
    this.#deps.runtime.markKernel({ pid: undefined });
  }

  async stop() {
    this.#ensureLive();
    const { timers, runtime, log } = this.#deps;
    this.#starting = undefined;
    this.#observed = undefined;
    this.#drifted = false;
    this.#health?.stop();
    // stop() must leave the registry open: a later start() re-registers the monitors.
    timers.clear('profile-auto-update');
    timers.clear('auto-backup');
    try {
      if (this.#policy) await this.#seams.restorePolicy(this.#policy);
    } catch (err) {
      log.warn('egress', `policy restore failed: ${err && err.message ? err.message : err}`);
      runtime.setLastError(new ClashProxyError('E_POLICY_RESTORE', 'policy restore failed', err));
    }
    this.#policy = undefined;
    if (this.#supervisor) {
      runtime.setHealth({ kernel: 'stopping' });
      await this.#supervisor.stop();
      this.#supervisor = undefined;
    }
    runtime.setHealth({ kernel: 'stopped', controller: 'unknown' });
    runtime.markKernel({ pid: undefined });
    await this.#persist();
    return { stopped: true };
  }

  async restart() {
    this.#ensureLive();
    await this.stop();
    return this.start();
  }

  async #persist() {
    const { paths, runtime } = this.#deps;
    await savePersistedState(paths, { ...runtime.snapshot(), version: 2 });
  }

  #ensureLive() {
    if (this.#disposed) throw new ClashProxyError('E_DISPOSED', 'engine has been disposed');
  }

  async dispose() {
    await this.stop().catch(() => {});
    this.#disposed = true;
    this.#deps.timers.stopAll();
    await this.#deps.log.flush?.();
  }
}
