/**
 * Credential helpers over `ctx.credentials` (the harness credential seam).
 *
 * Real seam facts (dsh-credentials `lib/types/index.d.ts` + `lib/index.ts`):
 * - keys are `credentialKey(scope, id)` — a lowercase hyphenated `<scope>/<id>`
 *   string. `credentialKey` only wraps the string in a compile-time brand;
 *   `brandString` is the identity function, and the local provider keys its
 *   record map by the raw string, so a plain `scope/id` string is a valid key at
 *   runtime (we therefore do not need to import the (optional) package).
 * - records are `ApiKeyRecord { kind:'api-key', key?, env? }` or
 *   `GrantRecord { kind:'grant', payload: unknown }` (payload must survive JSON).
 *   There is no `kind:'secret'` record kind (DESIGN §6.2's sketch is outdated).
 * - the only write path is `modifyRecord(key, mutate)`, which resolves to the
 *   record after the write (or the current record when `mutate` declines);
 *   `deleteRecord` clears.
 *
 * This module stores the subscription URL as
 * `GrantRecord.payload = { type:'subscription-url', url }` and the controller
 * secret as `GrantRecord.payload = { type:'controller-secret', secret }`.
 */
import { randomBytes } from 'node:crypto'
import { ClashProxyError, redactUrl, urlHost } from './errors.js'

export { redactUrl, urlHost }

/** Scope segment of the record keys this plugin owns. */
export const CREDENTIAL_SCOPE = 'dsh-clash-proxy'
/** Id segments this plugin owns. */
export const CREDENTIAL_IDS = Object.freeze({
  subscription: 'subscription',
  controllerSecret: 'controller-secret',
})

const SUBSCRIPTION_PAYLOAD_TYPE = 'subscription-url'
const CONTROLLER_SECRET_PAYLOAD_TYPE = 'controller-secret'

/** In-process cache of the generated controller secret. */
let cachedControllerSecret

/**
 * Record key for one of our ids. Plain string is intentional: the brand is
 * compile-time only and the provider keys records by the raw string.
 * @param {string} id
 * @returns {string}
 */
function keyFor(id) {
  return `${CREDENTIAL_SCOPE}/${id}`
}

/**
 * Resolve the credentials service, or `undefined` when the harness does not
 * ship one (bare Node tests, degraded host). Read paths degrade gracefully;
 * write paths throw so the caller can report a real configuration error.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
function findCredentialsService(ctx) {
  const service = ctx && typeof ctx.get === 'function' ? ctx.get('credentials') : undefined
  if (!service || typeof service.modifyRecord !== 'function' || typeof service.readRecord !== 'function') return undefined
  return service
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {{ readRecord: Function, modifyRecord: Function, deleteRecord?: Function, describeRecord?: Function }}
 * @throws ClashProxyError('E_CREDENTIALS_UNAVAILABLE')
 */
function requireCredentialsService(ctx) {
  const service = findCredentialsService(ctx)
  if (!service) {
    throw new ClashProxyError('E_CREDENTIALS_UNAVAILABLE', 'credentials service (@deepseek-ai/dsh-credentials) is not available')
  }
  return service
}

/**
 * Coerce one stored record to a plain payload object we wrote ourselves.
 * Accepts our own GrantRecord and, defensively, an api-key record carrying a URL
 * so a hand-written value still works.
 */
function recordToSubscription(record) {
  if (!record || typeof record !== 'object') return undefined
  if (record.kind === 'grant') return record.payload && typeof record.payload === 'object' ? record.payload : undefined
  if (record.kind === 'api-key' && typeof record.key === 'string' && record.key) return { type: SUBSCRIPTION_PAYLOAD_TYPE, url: record.key }
  return undefined
}

function recordToSecret(record) {
  if (!record || typeof record !== 'object') return undefined
  if (record.kind === 'grant' && record.payload && typeof record.payload === 'object' && typeof record.payload.secret === 'string') {
    return record.payload.secret || undefined
  }
  return undefined
}

/**
 * @param {unknown} url
 * @returns {string} trimmed url
 * @throws ClashProxyError('E_CREDENTIAL_INVALID') when not an http(s) URL.
 */
export function assertHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    throw new ClashProxyError('E_CREDENTIAL_INVALID', 'subscription URL is empty')
  }
  let parsed
  try {
    parsed = new URL(url.trim())
  } catch {
    throw new ClashProxyError('E_CREDENTIAL_INVALID', `subscription URL is not a valid URL (${redactUrl(url)})`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ClashProxyError('E_CREDENTIAL_INVALID', `subscription URL scheme must be http(s), got ${parsed.protocol}`)
  }
  return url.trim()
}

/**
 * Stored subscription URL, if any. Missing service -> `undefined` (the caller
 * can still fall back to `config.subscriptionUrl`).
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {Promise<string | undefined>}
 */
export async function getSubscriptionUrl(ctx) {
  const service = findCredentialsService(ctx)
  if (!service) return undefined
  const record = await service.readRecord(keyFor(CREDENTIAL_IDS.subscription))
  const payload = recordToSubscription(record)
  return payload && typeof payload.url === 'string' && payload.url ? payload.url : undefined
}

/**
 * Persist a subscription URL in the credential store (never in config).
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {string} url
 * @returns {Promise<{ urlHost: string }>} host-only echo for UI.
 */
export async function setSubscriptionUrl(ctx, url) {
  const service = requireCredentialsService(ctx)
  const normalized = assertHttpUrl(url)
  await service.modifyRecord(keyFor(CREDENTIAL_IDS.subscription), async () => ({
    kind: 'grant',
    payload: { type: SUBSCRIPTION_PAYLOAD_TYPE, url: normalized, updatedAt: new Date().toISOString() },
  }))
  return { urlHost: urlHost(normalized) }
}

/** Remove the subscription record; absent record is a no-op. */
export async function clearSubscription(ctx) {
  const service = requireCredentialsService(ctx)
  await service.deleteRecord(keyFor(CREDENTIAL_IDS.subscription))
}

/**
 * Controller secret: read from the store, else generate 32 random bytes (hex),
 * persist, and cache for the process lifetime so restarts of the kernel keep the
 * same secret.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {Promise<string>}
 */
export async function getControllerSecret(ctx) {
  if (typeof cachedControllerSecret === 'string' && cachedControllerSecret) return cachedControllerSecret
  const service = requireCredentialsService(ctx)
  const key = keyFor(CREDENTIAL_IDS.controllerSecret)
  let secret
  const record = await service.modifyRecord(key, async (current) => {
    const existing = recordToSecret(current)
    if (existing) {
      secret = existing
      return undefined // leave the existing record untouched
    }
    secret = randomBytes(32).toString('hex')
    return { kind: 'grant', payload: { type: CONTROLLER_SECRET_PAYLOAD_TYPE, secret } }
  })
  if (!secret) secret = recordToSecret(record)
  if (!secret) {
    throw new ClashProxyError('E_CREDENTIALS_UNAVAILABLE', 'controller secret could not be read or written')
  }
  cachedControllerSecret = secret
  return secret
}

/** Drop the controller secret from the store and from the process cache. */
export async function clearControllerSecret(ctx) {
  cachedControllerSecret = undefined
  const service = requireCredentialsService(ctx)
  await service.deleteRecord(keyFor(CREDENTIAL_IDS.controllerSecret))
}

/**
 * Presence facts for the UI, values excluded.
 * @returns {Promise<{ subscription: unknown, controllerSecret: unknown }>}
 */
export async function describeRecords(ctx) {
  const service = requireCredentialsService(ctx)
  const [subscription, controllerSecret] = await Promise.all([
    service.describeRecord(keyFor(CREDENTIAL_IDS.subscription)),
    service.describeRecord(keyFor(CREDENTIAL_IDS.controllerSecret)),
  ])
  return { subscription, controllerSecret }
}
