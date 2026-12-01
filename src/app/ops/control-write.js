import { selectProxy, getDelay } from '../../control/proxies.js';
import { closeConnection } from '../../control/connections.js';
import { setMode } from '../../control/rules.js';

export function selectNode(engine, group, node) {
  return selectProxy(engine.client, group, node);
}

export function delayOf(engine, { name, url, timeout }) {
  return getDelay(engine.client, { name, url, timeout: timeout || 5000 });
}

export function closeConnectionOf(engine, id) {
  return closeConnection(engine.client, id);
}

export function modeOf(engine, mode) {
  return setMode(engine.client, mode);
}
