import { ClashProxyError } from './errors.js';
import { CREDENTIAL_SCOPE } from './credentials.js';
import { findCredentialsService, requireCredentialsService } from './credential-service.js';

const IDS = Object.freeze({ username: 'webdav-username', password: 'webdav-password' });

function keyFor(id) {
  return `${CREDENTIAL_SCOPE}/${id}`;
}

function payloadOf(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.kind === 'grant' && record.payload && typeof record.payload === 'object') {
    return typeof record.payload.value === 'string' ? record.payload.value : '';
  }
  if (record.kind === 'api-key' && typeof record.key === 'string') return record.key;
  return '';
}

async function readValue(service, id) {
  const record = await service.readRecord(keyFor(id));
  return payloadOf(record);
}

export async function getWebdavAuth(ctx) {
  const service = findCredentialsService(ctx);
  if (!service) return { username: '', password: '' };
  return { username: await readValue(service, IDS.username), password: await readValue(service, IDS.password) };
}

export async function setWebdavAuth(ctx, auth) {
  const service = requireCredentialsService(ctx);
  const username = typeof auth?.username === 'string' ? auth.username.trim() : '';
  const password = typeof auth?.password === 'string' ? auth.password : '';
  if (!username && password) throw new ClashProxyError('E_CREDENTIAL_INVALID', 'a webdav password needs a username');
  for (const [id, value] of [[IDS.username, username], [IDS.password, password]]) {
    if (!value) {
      await service.deleteRecord(keyFor(id));
      continue;
    }
    await service.modifyRecord(keyFor(id), async () => ({
      kind: 'grant',
      payload: { type: 'webdav-credential', value, updatedAt: new Date().toISOString() },
    }));
  }
  return { username, hasPassword: Boolean(password) };
}

export async function clearWebdavAuth(ctx) {
  const service = findCredentialsService(ctx);
  if (!service) return { cleared: 0 };
  await service.deleteRecord(keyFor(IDS.username));
  await service.deleteRecord(keyFor(IDS.password));
  return { cleared: 2 };
}
