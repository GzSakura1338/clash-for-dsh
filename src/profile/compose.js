import { ClashProxyError } from '../infra/errors.js';
import { parseYaml } from '../infra/yaml.js';

const LISTENER_KEYS = [
  'port',
  'socks-port',
  'redir-port',
  'tproxy-port',
  'mixed-port',
  'external-controller',
  'secret',
  'allow-lan',
  'bind-address',
];

export function composeBase({ settings = {}, profileText = '', subscriptionText = '' } = {}) {
  const text = profileText || subscriptionText;
  if (!text) throw new ClashProxyError('E_SUBSCRIPTION_EMPTY', 'no profile content to compose from');
  let parsed;
  try {
    parsed = parseYaml(text);
  } catch (err) {
    throw new ClashProxyError('E_PROFILE_YAML', 'profile content is not valid YAML', err);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ClashProxyError('E_PROFILE_YAML', 'profile content is not a mapping');
  }
  const base = { ...parsed };
  for (const key of LISTENER_KEYS) delete base[key];
  for (const key of ['proxy-groups', 'proxyGroups', 'proxy-providers', 'rules']) {
    if (key === 'proxyGroups' && base['proxy-groups'] === undefined && base.proxyGroups !== undefined) {
      base['proxy-groups'] = base.proxyGroups;
      delete base.proxyGroups;
    }
  }
  const proxies = base.proxies;
  if ((!Array.isArray(proxies) || proxies.length === 0) && !base['proxy-providers']) {
    throw new ClashProxyError('E_SUBSCRIPTION_EMPTY', 'profile has no proxies or proxy-providers');
  }
  base['port'] = 0;
  base['socks-port'] = 0;
  base['redir-port'] = 0;
  base['tproxy-port'] = 0;
  base['allow-lan'] = false;
  base['bind-address'] = '127.0.0.1';
  if (settings.mode && typeof base.mode !== 'string') base.mode = settings.clashMode;
  return base;
}
