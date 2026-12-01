export const mediaRoutes = [
  {
    method: 'POST',
    path: 'media/unlock',
    timeoutMs: 60000,
    handler: ({ service, body }) => service.mediaUnlock({ only: Array.isArray(body.only) ? body.only : undefined }),
  },
];
