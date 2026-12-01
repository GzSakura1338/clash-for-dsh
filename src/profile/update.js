import { ClashProxyError } from '../infra/errors.js';
import { getSubscriptionUrl } from '../infra/credentials.js';
import { fetchSubscription } from './fetch.js';
import { readLocalProfile } from './local.js';

const UPDATE_FLOOR_MS = 60 * 60 * 1000;

function currentUid(store) {
  return store.snapshot().current || '';
}

export class ProfileUpdater {
  #store;
  #paths;
  #settings;
  #ctx;
  #onApplied;

  constructor({ store, paths, settings, ctx, onApplied } = {}) {
    this.#store = store;
    this.#paths = paths;
    this.#settings = settings || {};
    this.#ctx = ctx;
    this.#onApplied = onApplied;
  }

  async #fetch() {
    const url = await getSubscriptionUrl(this.#ctx);
    if (!url) throw new ClashProxyError('E_SUBSCRIPTION_URL', 'subscription url is not configured');
    return fetchSubscription({
      url,
      userAgent: this.#settings.subscriptionUserAgent || '',
      cachePath: this.#paths.subscriptionPath,
      metaPath: this.#paths.subscriptionMetaPath,
    });
  }

  async refreshSubscription() {
    let result;
    try {
      result = await this.#fetch();
    } catch (err) {
      throw err instanceof ClashProxyError ? err : new ClashProxyError('E_SUBSCRIPTION_FETCH', 'subscription refresh failed', err);
    }
    await this.#recordExtra(currentUid(this.#store), result.userInfo);
    return result;
  }

  async refreshProfile(uid) {
    const item = this.#store.find(uid);
    if (item.type === 'remote') {
      const result = await this.refreshSubscription();
      await this.#store.replaceFile(uid, result.text);
      await this.#recordExtra(uid, result.userInfo);
      await this.#onApplied?.({ uid, fetchedAt: result.fetchedAt });
      return { uid, bytes: result.bytes, reused: result.reused };
    }
    if (item.type === 'local') {
      const text = await readLocalProfile(item.file);
      await this.#onApplied?.({ uid, fetchedAt: Date.now() });
      return { uid, bytes: text.length, reused: false };
    }
    throw new ClashProxyError('E_PROFILE_TYPE', `profile type ${item.type} cannot be refreshed`);
  }

  async #recordExtra(uid, userInfo) {
    if (!uid || !userInfo) return;
    try {
      await this.#store.patch(uid, { extra: userInfo });
    } catch {
      // usage counters are cosmetic: a failed write must not fail the refresh
    }
  }

  async tickAutoUpdate() {
    const results = [];
    for (const item of this.#store.snapshot().items) {
      const option = item.option || {};
      if (item.type !== 'remote' || !option.allowAutoUpdate) continue;
      const hours = Number(option.updateIntervalHours || 0);
      if (!hours || hours <= 0) continue;
      const elapsed = Date.now() - Number(item.updated || 0);
      if (elapsed < Math.max(hours * 3600000, UPDATE_FLOOR_MS)) continue;
      results.push(await this.refreshProfile(item.uid).catch((err) => ({ uid: item.uid, error: err.message })));
    }
    return results;
  }

  async resolveCurrent() {
    const { current } = this.#store.snapshot();
    if (current) return { uid: current, text: await this.#store.readFile(current) };
    const profilePath = this.#settings.profilePath;
    if (profilePath) return { uid: '', text: await readLocalProfile(profilePath) };
    throw new ClashProxyError('E_PROFILE_NOT_FOUND', 'no current profile and no profilePath configured');
  }
}
