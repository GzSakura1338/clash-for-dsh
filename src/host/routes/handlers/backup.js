export const backupRoutes = [
  { method: 'POST', path: 'backup', timeoutMs: 30000, handler: ({ service }) => service.createBackup() },
  {
    method: 'GET',
    path: 'backup',
    timeoutMs: 30000,
    handler: ({ service }) => service.exportBackup(),
  },
  {
    method: 'POST',
    path: 'backup/restore',
    timeoutMs: 60000,
    handler: ({ service, body }) => service.importBackup(body),
  },
];
