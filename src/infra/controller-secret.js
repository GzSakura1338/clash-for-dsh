import { randomBytes } from 'node:crypto';
import { ClashProxyError } from './errors.js';
import { CREDENTIAL_SCOPE, CREDENTIAL_IDS } from './credentials.js';
import { requireCredentialsService } from './credential-service.js';

const CONTROLLER_SECRET_PAYLOAD_TYPE = 'controller-secret';

let cachedControllerSecret;

function keyFor(id) {
  return `${CREDENTIAL_SCOPE}/${id}`;
}

function recordToSecret(record) {
  if (!record || typeof record !== 'object') return undefined;
  if (record.kind === 'grant' && record.payload && typeof record.payload === 'object' && typeof record.payload.secret === 'string') {
    return record.payload.secret || undefined;
  }
  return undefined;
}

export async function getControllerSecret(ctx) {
  if (typeof cachedControllerSecret === 'string' && cachedControllerSecret) return cachedControllerSecret;
  const service = requireCredentialsService(ctx);
  const key = keyFor(CREDENTIAL_IDS.controllerSecret);
  let secret;
  const record = await service.modifyRecord(key, async (current) => {
    const existing = recordToSecret(current);
    if (existing) {
      secret = existing;
      return undefined;
    }
    secret = randomBytes(32).toString('hex');
    return { kind: 'grant', payload: { type: CONTROLLER_SECRET_PAYLOAD_TYPE, secret } };
  });
  if (!secret) secret = recordToSecret(record);
  if (!secret) throw new ClashProxyError('E_CREDENTIALS_UNAVAILABLE', 'controller secret could not be read or written');
  cachedControllerSecret = secret;
  return secret;
}

export function resetControllerSecretCache() {
  cachedControllerSecret = undefined;
}
