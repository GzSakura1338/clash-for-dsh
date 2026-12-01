import { ClashProxyError } from './errors.js';
import { redactUrl, urlHost } from './log.js';
import { findCredentialsService, requireCredentialsService } from './credential-service.js';

export const CREDENTIAL_SCOPE = 'dsh-clash-proxy';
export const CREDENTIAL_IDS = Object.freeze({
  subscription: 'subscription',
  controllerSecret: 'controller-secret',
});

const SUBSCRIPTION_PAYLOAD_TYPE = 'subscription-url';
function keyFor(id) {
  return `${CREDENTIAL_SCOPE}/${id}`;
}

function recordToSubscription(record) {
  if (!record || typeof record !== 'object') return undefined;
  if (record.kind === 'grant') return record.payload && typeof record.payload === 'object' ? record.payload : undefined;
  if (record.kind === 'api-key' && typeof record.key === 'string' && record.key) {
    return { type: SUBSCRIPTION_PAYLOAD_TYPE, url: record.key };
  }
  return undefined;
}

export function assertHttpUrl(url) {
  const text = typeof url === 'string' ? url.trim() : '';
  if (!text) throw new ClashProxyError('E_SUBSCRIPTION_URL', 'subscription URL is empty');
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new ClashProxyError('E_SUBSCRIPTION_URL', `subscription URL is not a valid URL (${redactUrl(text)})`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ClashProxyError('E_SUBSCRIPTION_URL', `subscription URL scheme must be http(s), got ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new ClashProxyError('E_SUBSCRIPTION_URL', 'subscription URL must not carry inline credentials');
  }
  return text;
}

export async function getSubscriptionUrl(ctx) {
  const service = findCredentialsService(ctx);
  if (!service) return undefined;
  const record = await service.readRecord(keyFor(CREDENTIAL_IDS.subscription));
  const payload = recordToSubscription(record);
  return payload && typeof payload.url === 'string' && payload.url ? payload.url : undefined;
}

export async function setSubscriptionUrl(ctx, url) {
  const service = requireCredentialsService(ctx);
  const normalized = assertHttpUrl(url);
  await service.modifyRecord(keyFor(CREDENTIAL_IDS.subscription), async () => ({
    kind: 'grant',
    payload: { type: SUBSCRIPTION_PAYLOAD_TYPE, url: normalized, updatedAt: new Date().toISOString() },
  }));
  return { urlHost: urlHost(normalized) };
}

export async function clearSubscription(ctx) {
  await requireCredentialsService(ctx).deleteRecord(keyFor(CREDENTIAL_IDS.subscription));
}
