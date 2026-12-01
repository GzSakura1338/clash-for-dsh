import fs from 'node:fs';
import path from 'node:path';
import { ClashProxyError } from '../../infra/errors.js';

export function binaryName(platform = process.platform) {
  return platform === 'win32' ? 'mihomo.exe' : 'mihomo';
}

export function resolveBinary({ version, cacheDir, overridePath }) {
  if (overridePath) {
    if (!fs.existsSync(overridePath)) throw new ClashProxyError('E_BINARY_RESOLVE', `binary override missing: ${overridePath}`);
    return overridePath;
  }
  if (!version) throw new ClashProxyError('E_BINARY_RESOLVE', 'binary version is empty');
  const candidate = path.join(cacheDir, `mihomo-${version}`, binaryName());
  if (!fs.existsSync(candidate)) {
    throw new ClashProxyError('E_BINARY_RESOLVE', `binary ${version} is not installed at ${candidate}`);
  }
  return candidate;
}
