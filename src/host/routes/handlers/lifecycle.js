import { parseLines, requireString } from '../body.js';

export const lifecycleRoutes = [
  { method: 'GET', path: 'status', timeoutMs: 15000, handler: ({ service }) => service.status() },
  { method: 'POST', path: 'start', write: true, timeoutMs: 180000, handler: ({ service }) => service.start() },
  { method: 'POST', path: 'stop', write: true, timeoutMs: 30000, handler: ({ service }) => service.stop() },
  { method: 'POST', path: 'restart', write: true, timeoutMs: 180000, handler: ({ service }) => service.restart() },

  { method: 'GET', path: 'config', timeoutMs: 15000, handler: ({ service }) => service.getConfig() },
  { method: 'POST', path: 'config', write: true, timeoutMs: 30000, handler: ({ service, body }) => service.updateConfig(body) },

  { method: 'GET', path: 'subscription', timeoutMs: 15000, handler: ({ service }) => service.getSubscription() },
  {
    method: 'POST',
    path: 'subscription',
    write: true,
    timeoutMs: 15000,
    handler: ({ service, body }) => service.setSubscription(requireString(body.url, 'url', 'E_SUBSCRIPTION_URL')),
  },
  { method: 'POST', path: 'subscription/refresh', write: true, timeoutMs: 120000, handler: ({ service }) => service.refreshSubscription() },

  { method: 'GET', path: 'logs', timeoutMs: 10000, handler: ({ service, url }) => service.getLogs({ limit: parseLines(url) }) },
  {
    method: 'POST',
    path: 'core/update',
    timeoutMs: 120000,
    handler: ({ service }) => service.updateCore(),
  },
  { method: 'GET', path: 'diagnose', timeoutMs: 30000, handler: ({ service, url }) => service.diagnose({ limit: parseLines(url) }) },
];
