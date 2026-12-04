import { ClashProxyError } from '../../../infra/errors.js';
import { requireString } from '../body.js';

export const proxyRoutes = [
  { method: 'GET', path: 'proxies', timeoutMs: 30000, handler: ({ service }) => service.getProxies() },
  {
    method: 'POST',
    path: 'proxies/select',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => service.selectProxy(requireString(body.group, 'group'), requireString(body.node, 'node')),
  },
  {
    method: 'POST',
    path: 'proxies/delay',
    write: true,
    timeoutMs: 60000,
    handler: ({ service, body }) => {
      let nodes = body.nodes;
      if (nodes === undefined || nodes === null) nodes = [];
      else if (typeof nodes === 'string') nodes = [nodes];
      else if (!Array.isArray(nodes) || nodes.some((node) => typeof node !== 'string')) {
        throw new ClashProxyError('E_CONFIG_VALUE', '"nodes" must be an array of node names');
      }
      let url;
      if (typeof body.url === 'string' && body.url.trim()) {
        url = body.url.trim();
        if (!/^http[s]?:\/\/.*/.test(url)) {
          throw new ClashProxyError('E_CONFIG_VALUE', '"url" must be an http(s) URL');
        }
      }
      return service.delayNodes({ nodes, group: typeof body.group === 'string' ? body.group.trim() : undefined, url });
    },
  },

  { method: 'GET', path: 'traffic', timeoutMs: 15000, handler: ({ service }) => service.getTraffic() },
  { method: 'GET', path: 'connections', timeoutMs: 20000, handler: ({ service }) => service.getConnections() },
  {
    method: 'POST',
    path: 'connections/close',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => {
      const id = body?.id;
      if (id !== undefined && id !== null && typeof id !== 'string') {
        throw new ClashProxyError('E_CONFIG_VALUE', '"id" must be a string when present');
      }
      return service.closeConnections(
        typeof id === 'string' && id.trim() ? id.trim() : undefined,
        Array.isArray(body.ids) ? body.ids : undefined,
      );
    },
  },

  { method: 'GET', path: 'proxies/providers', timeoutMs: 30000, handler: ({ service }) => service.getProxyProviders() },
  {
    method: 'PUT',
    path: 'proxies/providers/:name',
    write: true,
    timeoutMs: 30000,
    handler: ({ service, params }) => service.updateProxyProvider(params.name),
  },
  { method: 'GET', path: 'rules', timeoutMs: 30000, handler: ({ service }) => service.getRules() },
  { method: 'GET', path: 'rules/providers', timeoutMs: 30000, handler: ({ service }) => service.getRuleProviders() },
  {
    method: 'PUT',
    path: 'rules/providers/:name',
    write: true,
    timeoutMs: 30000,
    handler: ({ service, params }) => service.updateRuleProvider(params.name),
  },
  {
    method: 'POST',
    path: 'rules/mode',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => service.setMode(requireString(body.mode, 'mode', 'E_MODE')),
  },

  {
    method: 'POST',
    path: 'test',
    write: true,
    timeoutMs: 60000,
    handler: async ({ service, body }) => {
      if (typeof body.group === 'string' && body.group.trim() && typeof body.node === 'string' && body.node.trim()) {
        await service.selectProxy(body.group.trim(), body.node.trim());
      }
      return service.testProxy({ name: body.name, url: body.url, timeout: body.timeout });
    },
  },
];

export const geoRoutes = [
  { method: 'POST', path: 'geo/update', timeoutMs: 60000, handler: ({ service }) => service.updateGeo() },
  { method: 'POST', path: 'egress/check', timeoutMs: 15000, handler: ({ service }) => service.checkEgress() }
];

export const tunnelRoutes = [
  { method: 'GET', path: 'tunnels', timeoutMs: 10000, handler: ({ service }) => service.getTunnels() },
  { method: 'GET', path: 'runtime/config', timeoutMs: 10000, handler: ({ service }) => service.getRuntimeConfig() },
];
