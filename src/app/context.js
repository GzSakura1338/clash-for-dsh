import { Logger } from '../infra/log.js';
import { dataPaths, ensureDirs } from '../infra/paths.js';
import { getControllerSecret } from '../infra/controller-secret.js';
import { ProfileStore } from '../profile/store.js';
import { ProfileUpdater } from '../profile/update.js';
import { RuntimeState } from '../state/runtime.js';
import { LockTable } from '../state/locks.js';
import { TimerRegistry } from '../state/timers.js';

export function createContext({ ctx, settings, log = new Logger({ level: settings.logLevel }), paths = dataPaths() } = {}) {
  const runtime = new RuntimeState({ version: settings.binaryVersion });
  const store = new ProfileStore({ paths, log });
  const locks = new LockTable({ log });
  const timers = new TimerRegistry();
  const deps = {
    ctx,
    settings,
    log,
    paths,
    store,
    runtime,
    locks,
    timers,
    controllerSecret: () => '',
  };
  deps.updater = new ProfileUpdater({
    store,
    paths,
    settings,
    ctx,
    onApplied: ({ uid, fetchedAt }) => runtime.set({ profile: { current: uid, updatedAt: fetchedAt } }),
  });
  deps.controllerSecret = () => controllerSecretCache.value;
  return deps;
}

export async function prepareDirs(deps) {
  await ensureDirs(deps.paths);
  const secret = await getControllerSecret(deps.ctx).catch(() => '');
  controllerSecretCache.value = secret;
  return deps;
}

const controllerSecretCache = { value: '' };

export function setControllerSecret(value) {
  controllerSecretCache.value = String(value || '');
}
