import fs from 'node:fs/promises';
import { readJson, writeAtomic, writeJson } from '../infra/fs-atomic.js';

const STATE_VERSION = 2;

export async function loadPersistedState(paths) {
  let raw;
  try {
    raw = await readJson(paths.statePath);
  } catch {
    return undefined;
  }
  if (!raw || typeof raw !== 'object') return undefined;
  if (Number(raw.version) === STATE_VERSION) return raw;
  if (Number(raw.version) === 1) {
    await fs.copyFile(paths.statePath, `${paths.statePath}.bak`).catch(() => {});
    const migrated = migrateV1(raw);
    await savePersistedState(paths, migrated);
    return migrated;
  }
  return undefined;
}

function migrateV1(raw) {
  return {
    version: STATE_VERSION,
    mode: raw.mode || 'mihomo',
    ports: {
      mixed: Number(raw.mixedPort || 0),
      controller: Number(raw.controllerPort || 0),
    },
    kernel: { version: raw.binaryVersion || 'v1.19.34', pid: undefined, startedAt: undefined },
    profile: { current: raw.currentProfile || '', updatedAt: raw.profileUpdatedAt },
    health: { kernel: 'stopped', controller: 'unknown' },
    generation: 0,
  };
}

export async function savePersistedState(paths, state) {
  if (!state || typeof state !== 'object') return undefined;
  const payload = { ...state, version: STATE_VERSION };
  await writeAtomic(paths.statePath, JSON.stringify(payload, null, 2));
  return payload;
}

export async function clearPersistedState(paths) {
  await fs.rm(paths.statePath, { force: true });
  return writeJson(`${paths.statePath}.bak`, { clearedAt: Date.now() });
}
