import { ClashProxyError } from '../infra/errors.js';

export const CONTROL_PLANE = Object.freeze([
  'mixed-port',
  'external-controller',
  'secret',
  'mode',
  'log-level',
  'allow-lan',
  'bind-address',
  'ipv6',
  'unified-delay',
  'port',
  'socks-port',
  'redir-port',
  'tproxy-port',
  'tun',
  'profile',
]);

export function capture(settings = {}, ports = {}) {
  const mode = settings.clashMode || settings.mode || 'rule';
  if (!['rule', 'global', 'direct'].includes(mode)) {
    throw new ClashProxyError('E_MODE', `unsupported clash mode: ${mode}`);
  }
  const controllerPort = Number(ports.controller || 0);
  return {
    'mixed-port': Number(ports.mixed || settings.mixedPort || 0),
    'external-controller': controllerPort > 0 ? `127.0.0.1:${controllerPort}` : '',
    'secret': ports.controllerSecret || '',
    'mode': mode,
    'log-level': settings.logLevel || 'info',
    'allow-lan': false,
    'bind-address': '127.0.0.1',
    'ipv6': Boolean(settings.ipv6),
    'unified-delay': Boolean(settings.unifiedDelay),
  };
}

export function enforce(config, captured) {
  if (!config || typeof config !== 'object') throw new ClashProxyError('E_PROFILE_ENHANCE', 'config must be a mapping');
  const next = { ...config };
  for (const key of Object.keys(captured)) {
    if (key === 'external-controller' && captured[key] === '') {
      next[key] = '';
      continue;
    }
    next[key] = captured[key];
  }
  return next;
}
