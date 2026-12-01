import { ClashProxyError } from './errors.js';

export function findCredentialsService(ctx) {
  const service = ctx && typeof ctx.get === 'function' ? ctx.get('credentials') : undefined;
  if (!service || typeof service.modifyRecord !== 'function' || typeof service.readRecord !== 'function') return undefined;
  return service;
}

export function requireCredentialsService(ctx) {
  const service = findCredentialsService(ctx);
  if (!service) throw new ClashProxyError('E_CREDENTIALS_UNAVAILABLE', 'credentials service is not available');
  return service;
}

