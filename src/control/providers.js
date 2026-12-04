import { ClashProxyError } from '../infra/errors.js';

function providerEntry(name, raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    name: source.name || name,
    type: source.vehicleType || source.type || '',
    behavior: source.behavior || '',
    format: source.format || '',
    count: Number(source.ruleCount || 0) || 0,
    updatedAt: source.updatedAt || '',
  };
}

function trafficOf(info) {
  if (!info || typeof info !== 'object') return null;
  const upload = Number(info.Upload ?? info.upload ?? 0) || 0;
  const download = Number(info.Download ?? info.download ?? 0) || 0;
  const total = Number(info.Total ?? info.total ?? 0) || 0;
  const expire = Number(info.Expire ?? info.expire ?? 0) || 0;
  if (!upload && !download && !total && !expire) return null;
  return { upload, download, total, expire };
}

function proxyProviderEntry(name, raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const proxies = Array.isArray(source.proxies) ? source.proxies : [];
  return {
    name: source.name || name,
    type: source.vehicleType || source.type || '',
    count: proxies.length,
    updatedAt: source.updatedAt || '',
    traffic: trafficOf(source.subscriptionInfo),
  };
}

export async function getRuleProviders(client) {
  const data = await client.get('/providers/rules');
  const providers = data && data.providers && typeof data.providers === 'object' ? data.providers : {};
  return { items: Object.keys(providers).map((name) => providerEntry(name, providers[name])) };
}

export async function updateRuleProvider(client, name) {
  const provider = String(name || '').trim();
  if (!provider) throw new ClashProxyError('E_CONFIG_VALUE', 'rule provider name is required');
  await client.put(`/providers/rules/${encodeURIComponent(provider)}`, {});
  return { name: provider };
}

export async function getProxyProviders(client) {
  const data = await client.get('/providers/proxies');
  const providers = data && data.providers && typeof data.providers === 'object' ? data.providers : {};
  return { items: Object.keys(providers).map((name) => proxyProviderEntry(name, providers[name])) };
}

export async function updateProxyProvider(client, name) {
  const provider = String(name || '').trim();
  if (!provider) throw new ClashProxyError('E_CONFIG_VALUE', 'proxy provider name is required');
  await client.put(`/providers/proxies/${encodeURIComponent(provider)}`, {});
  return { name: provider };
}
