import { getVersion } from '../../control/version.js';
import { getProxies } from '../../control/proxies.js';
import { getRules } from '../../control/rules.js';
import { getRuleProviders } from '../../control/providers.js';
import { attachRates, getConnections } from '../../control/connections.js';
import { getTraffic } from '../../control/traffic.js';
import { urlHost } from '../../infra/log.js';
import { subscriptionSummary } from './config.js';

const VERSION_TTL_MS = 5000;
const VERSION_MEMO = new WeakMap();

export async function statusOf(deps, engine) {
  if (engine?.running && typeof engine.refreshEgress === 'function') {
    await engine.refreshEgress().catch(() => {});
  }
  const state = deps.runtime.snapshot();
  let binaryVersion = state.kernel.version;
  if (engine.client && state.health.kernel === 'running') {
    const cached = VERSION_MEMO.get(engine.client);
    if (cached && Date.now() - cached.at < VERSION_TTL_MS) {
      binaryVersion = cached.version;
      state.health.controller = 'ready';
    } else {
      try {
        const version = await getVersion(engine.client);
        binaryVersion = version.version;
        VERSION_MEMO.set(engine.client, { version: version.version, at: Date.now() });
        state.health.controller = 'ready';
      } catch {
        VERSION_MEMO.delete(engine.client);
        state.health.controller = 'down';
      }
    }
  }
  const index = deps.store.snapshot();
  const current = index.items.find((item) => item.uid === index.current);
  const subscription = await subscriptionSummary(deps).catch(() => ({ configured: false, host: '' }));
  const health = state.health.kernel;
  const startedAt = state.kernel.startedAt ? new Date(state.kernel.startedAt).getTime() : 0;
  return {
    ...state,
    running: health === 'running' || health === 'external',
    state: health === 'external' ? 'external' : health === 'running' ? 'running' : health === 'starting' ? 'starting' : 'stopped',
    binaryVersion,
    coreVersion: binaryVersion,
    mixedPort: state.ports.mixed,
    controllerPort: state.ports.controller,
    mode: deps.settings.mode,
    externalProxyUrlHost: deps.settings.externalProxyUrl ? urlHost(deps.settings.externalProxyUrl) : '',
    clashMode: deps.settings.clashMode,
    failMode: deps.settings.failMode,
    autoStart: deps.settings.autoStart,
    kernelVersion: binaryVersion,
    policyInstalled: Boolean(engine.policyHandle),
    egressDrift: Boolean(engine.egressDrift),
    egressDetail: engine.egressDetail || '',
    profile: current ? current.name : '',
    startedAt,
    uptimeMs: startedAt ? Math.max(0, Date.now() - startedAt) : 0,
    uptime: startedAt ? Math.max(0, Date.now() - startedAt) : 0,
    lastError: state.lastError || null,
    subscription: {
      configured: subscription.configured,
      host: subscription.host,
      updatedAt: subscription.updatedAt !== undefined ? subscription.updatedAt : null,
      extra: subscription.extra,
    },
    labels: deps.labels || {},
  };
}

export function proxiesOf(engine) {
  return getProxies(engine.client);
}

export function trafficOf(engine) {
  return getTraffic(engine.client);
}
const RATE_MEMO = new WeakMap();

export async function connectionsOf(engine) {
  const snapshot = await getConnections(engine.client);
  const previous = RATE_MEMO.get(engine);
  const now = Date.now();
  const byId = new Map(snapshot.items.map((entry) => [entry.id, { upload: entry.upload, download: entry.download }]));
  const { items } = attachRates(snapshot.items, previous, now);
  RATE_MEMO.set(engine, { at: now, byId });
  return { ...snapshot, items };
}
export function ruleProvidersOf(engine) {
  return getRuleProviders(engine.client);
}

export function rulesOf(engine) {
  return getRules(engine.client);
}
