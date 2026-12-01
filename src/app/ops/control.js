import { getVersion } from '../../control/version.js';
import { getProxies } from '../../control/proxies.js';
import { getRules } from '../../control/rules.js';
import { getConnections } from '../../control/connections.js';
import { getTraffic } from '../../control/traffic.js';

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
  return {
    ...state,
    running: state.health.kernel === 'running' || state.health.kernel === 'external',
    binaryVersion,
    mixedPort: state.ports.mixed,
    controllerPort: state.ports.controller,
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
