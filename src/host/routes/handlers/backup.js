export const backupRoutes = [
  { method: 'POST', path: 'backup', timeoutMs: 30000, handler: ({ service }) => service.createBackup() },
  { method: 'GET', path: 'backups', timeoutMs: 10000, handler: ({ service }) => service.listBackups() },
  { method: 'POST', path: 'backups/restore', timeoutMs: 30000, handler: ({ service, body }) => service.restoreBackup(body.name) },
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
  { method: 'GET', path: 'webdav/auth', timeoutMs: 10000, handler: ({ service }) => service.webdavCredentials() },
  {
    method: 'POST',
    path: 'webdav/auth',
    timeoutMs: 10000,
    handler: ({ service, body }) => service.setWebdavCredentials(body || {}),
  },
  { method: 'GET', path: 'webdav/backups', timeoutMs: 30000, handler: ({ service }) => service.listWebdavBackups() },
  {
    method: 'POST',
    path: 'backup/webdav',
    timeoutMs: 60000,
    handler: ({ service, body }) => service.uploadWebdavBackup(body || {}),
  },
  {
    method: 'POST',
    path: 'backup/webdav/restore',
    timeoutMs: 60000,
    handler: ({ service, body }) => service.restoreWebdavBackup(body || {}),
  },
];
