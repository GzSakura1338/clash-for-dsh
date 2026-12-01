import { ClashProxyError } from '../infra/errors.js';
import { readText } from '../infra/fs-atomic.js';

export async function readLocalProfile(file) {
  if (!file) throw new ClashProxyError('E_PROFILE_NOT_FOUND', 'local profile has no path');
  try {
    return await readText(file);
  } catch (err) {
    if (err.code === 'ENOENT') throw new ClashProxyError('E_PROFILE_NOT_FOUND', `local profile missing: ${file}`);
    throw new ClashProxyError('E_PROFILE_INDEX', `local profile unreadable: ${file}`, err);
  }
}
