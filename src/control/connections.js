import { ClashProxyError } from '../infra/errors.js';

export function attachRates(items, previous, nowMs) {
  if (!previous || !previous.at) return { items: items.map((entry) => ({ ...entry, upSpeed: null, downSpeed: null })), at: nowMs };
  const seconds = Math.max(0.001, (nowMs - previous.at) / 1000);
  const prior = previous.byId;
  const enriched = items.map((entry) => {
    const before = prior.get(entry.id);
    if (!before) return { ...entry, upSpeed: null, downSpeed: null };
    const up = Math.max(0, entry.upload - before.upload) / seconds;
    const down = Math.max(0, entry.download - before.download) / seconds;
    return { ...entry, upSpeed: up, downSpeed: down };
  });
  return { items: enriched, at: nowMs };
}

export async function getConnections(client) {
  const data = await client.get('/connections');
  const raw = Array.isArray(data?.connections) ? data.connections : [];
  const items = raw.map((entry) => {
    const meta = entry.metadata && typeof entry.metadata === 'object' ? entry.metadata : {};
    return {
      id: String(entry.id || ''),
      host: String(meta.host || meta.destinationIP || ''),
      rule: String(entry.rule || ''),
      rulePayload: entry.rulePayload === undefined || entry.rulePayload === null ? '' : String(entry.rulePayload),
      chains: Array.isArray(entry.chains) ? entry.chains.map(String) : [],
      download: Number(entry.download || 0),
      upload: Number(entry.upload || 0),
      start: String(entry.start || ''),
      network: String(meta.network || ''),
      type: String(meta.type || ''),
      sourceIP: String(meta.sourceIP || ''),
      sourcePort: Number(meta.sourcePort || 0),
      destinationIP: String(meta.destinationIP || ''),
      destinationPort: Number(meta.destinationPort || 0),
      processPath: String(meta.processPath || ''),
    };
  });
  return { total: items.length, items };
}

export async function closeConnections(client, ids) {
  const wanted = Array.isArray(ids) ? ids.filter(Boolean) : [];
  if (!wanted.length) throw new ClashProxyError('E_BAD_REQUEST', 'no connection ids');
  const { items } = await getConnections(client);
  const known = new Set(items.map((entry) => entry.id));
  let closed = 0;
  for (const id of wanted) {
    if (!known.has(id)) continue;
    await client.delete(`/connections/${encodeURIComponent(id)}`);
    closed += 1;
  }
  if (!closed) throw new ClashProxyError('E_CONNECTION_NOT_FOUND', 'no matching connections');
  return { closed };
}

export async function closeConnection(client, id) {
  const { items } = await getConnections(client);
  if (!id) {
    for (const entry of items) await client.delete(`/connections/${encodeURIComponent(entry.id)}`);
    return { closed: items.length };
  }
  if (!items.some((entry) => entry.id === id)) throw new ClashProxyError('E_CONNECTION_NOT_FOUND', `connection not found: ${id}`);
  await client.delete(`/connections/${encodeURIComponent(id)}`);
  return { id };
}
