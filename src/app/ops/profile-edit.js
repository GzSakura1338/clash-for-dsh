import { ClashProxyError } from '../../infra/errors.js';

export async function selectProfile(deps, uid) {
  const result = await deps.store.setCurrent(uid);
  await deps.engine.restart();
  return result;
}

export async function reorderProfiles(deps, uids) {
  await deps.store.reorder(uids);
  return deps.store.snapshot();
}

export async function readProfileFile(deps, uid) {
  const text = await deps.store.readFile(uid);
  return { uid, text };
}

export async function writeProfileFile(deps, uid, text) {
  if (typeof text !== 'string') throw new ClashProxyError('E_BAD_REQUEST', 'profile content must be text');
  const result = await deps.store.writeFile(uid, text);
  return result;
}

export async function refreshProfile(deps, uid) {
  const result = await deps.updater.refreshProfile(uid);
  if (deps.store.snapshot().current === uid) await deps.engine.restart();
  return result;
}
