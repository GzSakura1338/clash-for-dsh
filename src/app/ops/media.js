import { checkMediaUnlock, probeNetwork, SITE_NAMES } from '../../media/unlock.js';

export async function unlockOf(deps, { only } = {}) {
  const started = Date.now();
  const items = await checkMediaUnlock({ only });
  return { items, sites: SITE_NAMES, generatedAt: Date.now(), elapsedMs: Date.now() - started };
}

export async function networkOf(deps, options = {}) {
  try {
    return await probeNetwork(options);
  } catch (err) {
    throw err;
  }
}
