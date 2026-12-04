import { ClashProxyError } from '../infra/errors.js';
import { Engine } from './startup.js';
import { readConfig, writeConfig, subscriptionSummary, setSubscription, refreshSubscription } from './ops/config.js';
import * as profiles from './ops/profile.js';
import * as profileEdit from './ops/profile-edit.js';
import * as control from './ops/control.js';
import * as controlWrite from './ops/control-write.js';
import * as providersOps from './ops/providers.js';
import { logsOf, testProxy, diagnose } from './ops/diagnose.js';
import { geoUpdate } from './ops/maintenance.js';
import { tunnelsOf } from './ops/tunnels.js';
import { runtimeConfigOf } from './ops/runtime.js';
import { writeBackup } from './ops/backup.js';
import { listBackups, restoreBackupFile } from './ops/backup-files.js';
import { webdavDownload, webdavUpload, webdavList } from './ops/webdav.js';
import { setWebdavAuth, getWebdavAuth } from '../infra/webdav-credentials.js';
import * as diagnoseOps from './ops/diagnose.js';
import { unlockOf, networkOf } from './ops/media.js';
import { exportBundle, restoreBundle } from './ops/backup.js';
import { systemInfo } from './ops/system.js';

export class ClashProxyService {
  #deps;
  #engine;
  #disposed = false;
  #startFlight;

  constructor(deps) {
    this.#deps = deps;
    this.#engine = deps.engine ?? new Engine(deps);
  }

  get engine() {
    return this.#engine;
  }

  get deps() {
    return this.#deps;
  }

  async init() {
    await this.#engine.init();
    if (this.#deps.settings.autoStart) await this.#engine.start().catch(() => {});
    return this.status();
  }

  #ensureLive() {
    if (this.#disposed) throw new ClashProxyError('E_DISPOSED', 'service has been disposed');
  }

  #run(keys, body) {
    this.#ensureLive();
    return this.#deps.locks.run(keys, body);
  }

  async #ensureRunning() {
    this.#ensureLive();
    const state = this.#deps.runtime.snapshot();
    if (!this.#engine.client) throw new ClashProxyError('E_SERVICE_UNAVAILABLE', 'controller is not initialized');
    if (state.health.kernel !== 'running' && state.health.kernel !== 'external') {
      throw new ClashProxyError('E_NOT_RUNNING', `kernel is ${state.health.kernel}`);
    }
    return this.#engine;
  }

  async status() {
    this.#ensureLive();
    return control.statusOf(this.#deps, this.#engine);
  }

  start() {
    this.#ensureLive();
    if (!this.#startFlight) {
      this.#startFlight = Promise.resolve(this.#engine.start()).finally(() => {
        this.#startFlight = undefined;
      });
    }
    return this.#startFlight;
  }

  stop() {
    this.#ensureLive();
    return this.#engine.stop();
  }

  restart() {
    this.#ensureLive();
    return this.#engine.restart();
  }

  getConfig() {
    return readConfig(this.#deps);
  }

  updateConfig(patch) {
    return this.#run(['config'], () => writeConfig({ ...this.#deps, engine: this.#engine }, patch));
  }

  getSubscription() {
    return subscriptionSummary(this.#deps);
  }

  setSubscription(url) {
    return this.#run(['config'], () => setSubscription(this.#deps, url));
  }

  refreshSubscription() {
    return this.#run(['profile', 'config'], () => refreshSubscription({ ...this.#deps, engine: this.#engine }));
  }

  listProfiles() {
    return profiles.listProfiles(this.#deps);
  }

  createProfile(body) {
    return this.#run(['profile'], () => profiles.createProfile(this.#deps, body));
  }

  patchProfile(uid, body) {
    return this.#run(['profile'], () => profiles.patchProfile(this.#deps, uid, body));
  }

  deleteProfile(uid) {
    return this.#run(['profile'], () => profiles.removeProfile(this.#deps, uid));
  }

  selectProfile(uid) {
    return this.#run(['profile', 'kernel'], () => profileEdit.selectProfile({ ...this.#deps, engine: this.#engine }, uid));
  }

  readProfileFile(uid) {
    return profileEdit.readProfileFile(this.#deps, uid);
  }

  writeProfileFile(uid, text) {
    return this.#run(['profile'], () => profileEdit.writeProfileFile(this.#deps, uid, text));
  }

  reorderProfiles(uids) {
    return this.#run(['profile'], () => profileEdit.reorderProfiles(this.#deps, uids));
  }

  refreshProfile(uid) {
    return this.#run(['profile', 'kernel'], () => profileEdit.refreshProfile({ ...this.#deps, engine: this.#engine }, uid));
  }

  async getProxies() {
    return control.proxiesOf(await this.#ensureRunning());
  }

  async selectProxy(group, node) {
    return controlWrite.selectNode(await this.#ensureRunning(), group, node);
  }

  async delayNodes(body) {
    return controlWrite.delayOf(await this.#ensureRunning(), body);
  }

  async getTraffic() {
    return control.trafficOf(await this.#ensureRunning());
  }

  async getConnections() {
    return control.connectionsOf(await this.#ensureRunning());
  }

  async closeConnections(id, ids) {
    if (Array.isArray(ids) && ids.length) {
      return controlWrite.closeSelectedOf(await this.#ensureRunning(), ids);
    }
    return controlWrite.closeConnectionOf(await this.#ensureRunning(), id);
  }

  async getRules() {
    return control.rulesOf(await this.#ensureRunning());
  }

  async updateCore() {
    return this.#run(['kernel'], () => diagnoseOps.coreUpdate(this.#deps));
  }

  async getRuleProviders() {
    return providersOps.ruleProvidersOf(await this.#ensureRunning());
  }

  async updateRuleProvider(name) {
    return providersOps.updateProviderOf(await this.#ensureRunning(), name);
  }

  async getProxyProviders() {
    return providersOps.proxyProvidersOf(await this.#ensureRunning());
  }

  async updateProxyProvider(name) {
    return providersOps.updateProxyProviderOf(await this.#ensureRunning(), name);
  }

  async setMode(mode) {
    const result = await controlWrite.modeOf(await this.#ensureRunning(), mode);
    this.#deps.settings.clashMode = mode;
    return result;
  }

  getLogs(options) {
    return logsOf(this.#deps, options);
  }

  exportBackup() {
    return exportBundle(this.#deps);
  }

  importBackup(body) {
    return this.#run(['profile', 'config'], () => restoreBundle(this.#deps, body));
  }

  mediaUnlock(body = {}) {
    return unlockOf(this.#deps, body);
  }

  networkIp() {
    return networkOf(this.#deps);
  }

  systemInfo() {
    return systemInfo();
  }

  async updateGeo() {
    return this.#run(['kernel'], () => geoUpdate(this.#deps, this.#engine));
  }

  async checkEgress() {
    this.#ensureLive();
    const aligned = await this.#engine.refreshEgress();
    return { aligned, drift: Boolean(this.#engine.egressDrift), detail: this.#engine.egressDetail || '', changes: this.#engine.egressChanges || [] };
  }

  async createBackup() {
    return this.#run(['profile'], () => writeBackup(this.#deps));
  }

  async listBackups() {
    return listBackups(this.#deps);
  }

  webdavCredentials() {
    return getWebdavAuth(this.#deps.ctx);
  }

  async setWebdavCredentials(body = {}) {
    return setWebdavAuth(this.#deps.ctx, body);
  }

  listWebdavBackups() {
    return webdavList(this.#deps);
  }

  async uploadWebdavBackup(body = {}) {
    return this.#run(['profile'], () => webdavUpload(this.#deps, body));
  }

  async restoreWebdavBackup(body = {}) {
    return this.#run(['profile'], () => webdavDownload(this.#deps, body));
  }

  async restoreBackup(name) {
    return this.#run(['profile'], () => restoreBackupFile({ ...this.#deps, engine: this.#engine }, name));
  }

  async getTunnels() {
    return tunnelsOf(this.#deps);
  }

  async getRuntimeConfig() {
    return runtimeConfigOf(this.#deps);
  }

  async testProxy(body) {
    return testProxy(this.#deps, await this.#ensureRunning(), body);
  }

  diagnose(options) {
    return diagnose(this.#deps, this.#engine, options);
  }

  async dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    await this.#engine.dispose();
  }
}
