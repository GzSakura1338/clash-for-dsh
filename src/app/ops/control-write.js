import { selectProxy, getDelay } from '../../control/proxies.js';
import { closeConnection, closeConnections } from '../../control/connections.js';
import { setMode } from '../../control/rules.js';
import { updateRuleProvider } from '../../control/providers.js';
import { ClashProxyError } from '../../infra/errors.js';

export function selectNode(engine, group, node) {
  return selectProxy(engine.client, group, node);
}

export async function delayOf(engine, { name, nodes, url, timeout } = {}) {
  const timeoutMs = timeout || 5000;
  const batch = Array.isArray(nodes) && nodes.length ? nodes : name ? [name] : [];
  if (!batch.length) throw new ClashProxyError('E_PROXY_NODE', 'delay needs a node name or a node list');
  const results = {};
  await Promise.all(
    batch.map(async (entry) => {
      try {
        results[entry] = await getDelay(engine.client, { name: entry, url, timeout: timeoutMs });
      } catch (error) {
        results[entry] = { delay: 0, alive: false, error: error.message || String(error) };
      }
    }),
  );
  return results;
}

export function closeConnectionOf(engine, id) {
  return closeConnection(engine.client, id);
}

export function closeSelectedOf(engine, ids) {
  return closeConnections(engine.client, ids);
}

export function updateProviderOf(engine, name) {
  return updateRuleProvider(engine.client, name);
}

export function modeOf(engine, mode) {
  return setMode(engine.client, mode);
}
