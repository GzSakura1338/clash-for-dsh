import os from 'node:os';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

export function expandHomePath(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text) return '';
  if (text === '~') return os.homedir();
  if (text.startsWith('~/') || text.startsWith(`~${path.sep}`)) return path.join(os.homedir(), text.slice(2));
  return text;
}

export function dshHome() {
  const env = process.env.DSH_HOME;
  if (typeof env === 'string' && env.trim()) return path.resolve(expandHomePath(env.trim()));
  return path.join(os.homedir(), '.dsh');
}

export function dataPaths(home = dshHome()) {
  const dataDir = path.join(home, 'data', 'clash-proxy');
  return Object.freeze({
    home,
    dataDir,
    cacheDir: path.join(home, 'cache', 'clash-proxy'),
    runDir: dataDir,
    logPath: path.join(dataDir, 'logs', 'clash-proxy.log'),
    configPath: path.join(dataDir, 'config.yaml'),
    statePath: path.join(dataDir, 'state.json'),
    runtimePath: path.join(dataDir, 'config.generated.yaml'),
    profilesPath: path.join(dataDir, 'profiles.yaml'),
    profilesDir: path.join(dataDir, 'profiles'),
    subscriptionPath: path.join(dataDir, 'subscription.yaml'),
    subscriptionMetaPath: path.join(dataDir, 'subscription.meta.json'),
  });
}

export async function ensureDirs(paths) {
  for (const dir of [paths.dataDir, paths.cacheDir, paths.profilesDir, path.dirname(paths.logPath)]) {
    await mkdir(dir, { recursive: true });
  }
}
