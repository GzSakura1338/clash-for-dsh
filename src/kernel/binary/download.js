import fs from 'node:fs/promises';
import path from 'node:path';
import { ClashProxyError } from '../../infra/errors.js';
import { sha256, writeAtomic } from '../../infra/fs-atomic.js';
import { resolveBinary, binaryName } from './resolve.js';
import { verifyBinary } from './verify.js';
import { writeBinaryRecord } from './record.js';

const RELEASE_BASE = 'https://github.com/MetaCubeX/mihomo/releases/download';

export function assetName(version, platform = process.platform, arch = process.arch) {
  const map = {
    'darwin-arm64': 'darwin-arm64',
    'darwin-x64': 'darwin-amd64',
    'linux-x64': 'linux-amd64',
    'linux-arm64': 'linux-arm64',
    'win32-x64': 'windows-amd64',
  };
  const target = map[`${platform}-${arch}`];
  if (!target) throw new ClashProxyError('E_BINARY_DOWNLOAD', `unsupported platform ${platform}-${arch}`);
  return { file: `mihomo-${target}-${version}.gz`, target };
}

export async function ensureBinary({ version, cacheDir, dataDir, fetchImpl = fetch, platform, arch } = {}) {
  try {
    return await resolveBinary({ version, cacheDir, dataDir });
  } catch {
    // missing on disk; fall through to download
  }
  const asset = assetName(version, platform, arch);
  const url = `${RELEASE_BASE}/${version}/${asset.file}`;
  let response;
  try {
    response = await fetchImpl(url, { redirect: 'follow' });
  } catch (err) {
    throw new ClashProxyError('E_BINARY_DOWNLOAD', `binary download failed: ${url}`, err);
  }
  if (!response.ok) throw new ClashProxyError('E_BINARY_DOWNLOAD', `binary download responded ${response.status}`);

  const dir = path.join(cacheDir, 'mihomo', version);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const target = path.join(dir, binaryName(platform));
  const gz = Buffer.from(await response.arrayBuffer());
  const { gunzipSync } = await import('node:zlib');
  const plain = gunzipSync(gz);
  await writeAtomic(target, plain, { mode: 0o700 });
  await verifyBinary(target, { checkExecutable: false });
  if (dataDir) {
    await writeBinaryRecord(dataDir, {
      version,
      arch: `${platform || process.platform}-${arch || process.arch}`,
      path: target,
      sha256: await sha256(target),
      executable: true,
    });
  }
  await verifyBinary(target);
  return target;
}
