import { randomBytes } from 'node:crypto';

export const UID_PREFIX = Object.freeze({
  remote: 'r',
  local: 'l',
  merge: 'm',
  script: 's',
  rules: 'o',
  proxies: 'p',
  groups: 'g',
});

export const UID_RE = /^[a-z][0-9a-z]{3,31}$/;

export function prefixFor(type) {
  return UID_PREFIX[type] ?? 'x';
}

export function newUid(type) {
  return `${prefixFor(type)}${randomBytes(4).toString('hex')}`;
}

export function isUid(value) {
  return typeof value === 'string' && UID_RE.test(value);
}
