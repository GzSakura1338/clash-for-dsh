import fs from 'node:fs';
import path from 'node:path';
import { ClashProxyError } from '../../infra/errors.js';
import { recordedBinary } from './record.js';

export function binaryName(platform = process.platform) {
  return platform === 'win32' ? 'mihomo.exe' : 'mihomo';
}

export async function resolveBinary({ version, cacheDir, overridePath, dataDir }) {
  if (overridePath) {
    if (!fs.existsSync(overridePath)) throw new ClashProxyError('E_BINARY_RESOLVE', `binary override missing: ${overridePath}`);
    return overridePath;
  }
  if (!version) throw new ClashProxyError('E_BINARY_RESOLVE', 'binary version is empty');
  const candidate = path.join(cacheDir, 'mihomo', version, binaryName());
  if (fs.existsSync(candidate)) return candidate;
  const recorded = await recordedBinary(dataDir, version);
  if (recorded) return recorded;
  throw new ClashProxyError('E_BINARY_RESOLVE', `binary ${version} is not installed at ${candidate}`);
}
