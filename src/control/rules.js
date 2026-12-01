import { ClashProxyError } from '../infra/errors.js';

const MODES = Object.freeze(['rule', 'global', 'direct']);

export async function getRules(client) {
  const data = await client.get('/rules');
  const items = Array.isArray(data?.rules) ? data.rules : [];
  return { items: items.map((rule) => ({ type: rule.type || '', payload: rule.payload || '', proxy: rule.proxy || '' })) };
}

export async function setMode(client, mode) {
  if (!MODES.includes(mode)) throw new ClashProxyError('E_MODE', `unsupported clash mode: ${mode}`);
  await client.patch('/configs', { mode });
  return { mode };
}
