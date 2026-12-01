import { getVersion } from '../../control/version.js';
import { getProxies } from '../../control/proxies.js';
import { getRules } from '../../control/rules.js';
import { getConnections } from '../../control/connections.js';
import { getTraffic } from '../../control/traffic.js';
import { subscriptionSummary } from './config.js';

export async function statusOf(deps, engine) {
  const state = deps.runtime.snapshot();
  let binaryVersion = state.kernel.version;
  if (engine.client && state.health.kernel === 'running') {
    try {
      const version = await getVersion(engine.client);
      binaryVersion = version.version;
      state.health.controller = 'ready';
    } catch {
      state.health.controller = 'down';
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
    clashMode: deps.settings.clashMode,
    failMode: deps.settings.failMode,
    policyInstalled: Boolean(engine.policyHandle),
    profile: current ? current.name : '',
    uptime: startedAt ? Math.max(0, Date.now() - startedAt) : 0,
    subscription: { configured: subscription.configured, host: subscription.host },
    labels: deps.labels || {},
  };
}

export function proxiesOf(engine) {
  return getProxies(engine.client);
}

export function trafficOf(engine) {
  return getTraffic(engine.client);
}
export function connectionsOf(engine) {
  return getConnections(engine.client);
}
export function rulesOf(engine) {
  return getRules(engine.client);
}
