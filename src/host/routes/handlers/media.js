export const mediaRoutes = [
  {
    method: 'GET',
    path: 'system',
    timeoutMs: 5000,
    handler: ({ service }) => service.systemInfo(),
  },
  {
    method: 'GET',
    path: 'network/ip',
    timeoutMs: 20000,
    handler: ({ service }) => service.networkIp(),
  },
  {
    method: 'POST',
    path: 'media/unlock',
    timeoutMs: 60000,
    handler: ({ service, body }) => service.mediaUnlock({ only: Array.isArray(body.only) ? body.only : undefined }),
  },
];
