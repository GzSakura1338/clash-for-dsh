import { checkMediaUnlock, SITE_NAMES } from '../../media/unlock.js';

export async function unlockOf(deps, { only } = {}) {
  const started = Date.now();
  const items = await checkMediaUnlock({ only });
  return { items, sites: SITE_NAMES, generatedAt: Date.now(), elapsedMs: Date.now() - started };
}
