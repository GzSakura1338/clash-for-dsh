import { newUid, UID_RE } from '../infra/ids.js';
import { ClashProxyError } from '../infra/errors.js';
import { urlHost } from '../infra/log.js';

export const TYPES = Object.freeze(['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups']);

export const OPTION_FIELDS = Object.freeze({
  userAgent: '',
  updateIntervalHours: 12,
  allowAutoUpdate: false,
  merge: '',
  script: '',
  rules: '',
  proxies: '',
  groups: '',
});

export function assertType(type) {
  if (!TYPES.includes(type)) throw new ClashProxyError('E_PROFILE_TYPE', `unknown profile type: ${type}`);
  return type;
}

export function assertUid(uid) {
  if (typeof uid !== 'string' || !UID_RE.test(uid)) {
    throw new ClashProxyError('E_PROFILE_UID', `invalid profile uid: ${String(uid)}`);
  }
  return uid;
}

export function newItem({ type, name = '', url = '', file = '' } = {}) {
  const uid = newUid(assertType(type));
  return {
    uid,
    type,
    name: String(name || type),
    file: file || `${uid}.yaml`,
    url: String(url || ''),
    updated: Date.now(),
    option: { ...OPTION_FIELDS },
  };
}

export function publicItem(item, { full = true } = {}) {
  if (!item) return item;
  const base = { uid: item.uid, type: item.type, name: item.name, updated: item.updated };
  if (item.url) base.urlHost = urlHost(item.url);
  if (item.extra) base.extra = { ...item.extra };
  if (!full) return base;
  const option = { ...(item.option || OPTION_FIELDS) };
  delete option.userAgent;
  return { ...base, option };
}
