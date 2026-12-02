import { ClashProxyError } from '../../infra/errors.js';
import { getSubscriptionUrl, setSubscriptionUrl, clearSubscription } from '../../infra/credentials.js';
import { urlHost } from '../../infra/log.js';
import { EDITABLE_FIELDS } from '../../infra/config.js';
import { KEY_RESTART_FIELDS } from '../../infra/values.js';
import { validatePatch } from '../../infra/normalize.js';
import { binaryRecordSummary } from '../../kernel/binary/record.js';

export async function readConfig(deps) {
  const settings = deps.settings;
  const editable = {};
  for (const field of EDITABLE_FIELDS) editable[field] = settings[field];
  const subscription = await subscriptionSummary(deps);
  const binaryRecord = await binaryRecordSummary(deps.paths.dataDir);
  return {
    ...editable,
    externalProxyUrlConfigured: Boolean(settings.externalProxyUrl),
    subscriptionUrlConfigured: Boolean(subscription.configured),
    editableFields: EDITABLE_FIELDS,
    restartFields: KEY_RESTART_FIELDS,
    dataDir: deps.paths.dataDir,
    cacheDir: deps.paths.cacheDir,
    profilesDir: deps.paths.profilesDir,
    logPath: deps.paths.logPath,
    runtimeConfigPath: deps.paths.runtimePath,
    subscription,
    binaryRecord,
  };
}

export async function writeConfig(deps, patch) {
  try {
    return await applyConfigPatch(deps, patch);
  } catch (err) {
    if (err instanceof ClashProxyError) throw err;
    throw new ClashProxyError('E_CONFIG_WRITE', 'failed to persist the configuration', err);
  }
}

async function applyConfigPatch(deps, patch) {
  const next = validatePatch(deps.settings, patch);
  Object.assign(deps.settings, next);
  if (KEY_RESTART_FIELDS.some((field) => field in patch)) {
    await deps.engine.restart();
  }
  return readConfig(deps);
}

const SUB_URL_TTL_MS = 10000;
const SUB_URL_CACHE = new WeakMap();

async function cachedSubscriptionUrl(ctx) {
  const hit = SUB_URL_CACHE.get(ctx);
  if (hit && Date.now() - hit.at < SUB_URL_TTL_MS) return hit.url;
  const url = await getSubscriptionUrl(ctx).catch(() => '');
  SUB_URL_CACHE.set(ctx, { url, at: Date.now() });
  return url;
}

export async function subscriptionSummary(deps) {
  const url = await cachedSubscriptionUrl(deps.ctx);
  const index = deps.store.snapshot();
  const active = index.items.find((item) => item.uid === index.current);
  return {
    configured: Boolean(url),
    host: url ? urlHost(url) : '',
    cachePath: deps.paths.subscriptionPath,
    updatedAt: deps.runtime.snapshot().profile.updatedAt,
    defaultUserAgent: deps.settings.subscriptionUserAgent || '',
    extra: active && active.extra ? { ...active.extra } : undefined,
  };
}

export async function setSubscription(deps, url) {
  SUB_URL_CACHE.delete(deps.ctx);
  if (!url) {
    await clearSubscription(deps.ctx);
    return subscriptionSummary(deps);
  }
  await setSubscriptionUrl(deps.ctx, url);
  return subscriptionSummary(deps);
}

export async function refreshSubscription(deps) {
  const result = await deps.updater.refreshSubscription();
  const current = deps.store.snapshot().current;
  if (current) await deps.store.replaceFile(current, result.text);
  await deps.engine.restart();
  return { ...result, text: undefined };
}

export function assertConfigPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new ClashProxyError('E_BAD_REQUEST', 'config patch must be a mapping');
  }
  return patch;
}
