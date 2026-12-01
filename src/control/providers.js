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
