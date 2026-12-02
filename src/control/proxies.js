import { ClashProxyError } from '../infra/errors.js';

export async function getProxies(client) {
  const data = await client.get('/proxies');
  const raw = data?.proxies && typeof data.proxies === 'object' ? data.proxies : {};
  const groups = [];
  const nodes = {};
  for (const [name, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== 'object') continue;
    if (Array.isArray(entry.all)) {
      groups.push({ name, type: entry.type || '', now: entry.now || '', all: entry.all.map(String) });
      continue;
    }
    const node = {
      type: entry.type || '',
      delay: Number(entry.history?.at?.(-1)?.delay || 0) || undefined,
      udp: Boolean(entry.udp),
      xudp: Boolean(entry.xudp),
      tfo: Boolean(entry.tfo),
      mptcp: Boolean(entry.mptcp),
      smux: Boolean(entry.smux),
    };
    nodes[name] = node;
  }
  return { groups, nodes };
}

export async function selectProxy(client, group, node) {
  const { groups } = await getProxies(client);
  const entry = groups.find((candidate) => candidate.name === group);
  if (!entry) throw new ClashProxyError('E_PROXY_GROUP', `proxy group not found: ${group}`);
  if (!entry.all.includes(node)) throw new ClashProxyError('E_PROXY_NODE', `node ${node} is not in group ${group}`);
  await client.put(`/proxies/${encodeURIComponent(group)}`, { name: node });
  return { group, node };
}

export async function getDelay(client, { name, url, timeout = 5000 } = {}) {
  if (!name) throw new ClashProxyError('E_PROXY_NODE', 'delay probe needs a proxy name');
  const query = new URLSearchParams({ timeout: String(timeout) });
  if (url) query.set('url', url);
  const data = await client.get(`/proxies/${encodeURIComponent(name)}/delay?${query.toString()}`);
  const delay = Number(data?.delay || 0);
  return { delay, alive: delay > 0 };
}
