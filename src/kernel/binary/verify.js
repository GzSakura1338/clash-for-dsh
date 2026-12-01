import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { ClashProxyError } from '../../infra/errors.js';

export async function verifyBinary(file, { expectedSha256 = '', checkExecutable = true } = {}) {
  let stat;
  try {
    stat = await fs.stat(file);
  } catch (err) {
    throw new ClashProxyError('E_BINARY_VERIFY', `binary not readable: ${file}`, err);
  }
  if (!stat.isFile() || stat.size === 0) throw new ClashProxyError('E_BINARY_VERIFY', `binary is not a file: ${file}`);
  if (checkExecutable && process.platform !== 'win32') {
    try {
      await fs.access(file, fs.constants.X_OK);
    } catch (err) {
      throw new ClashProxyError('E_BINARY_VERIFY', `binary is not executable: ${file}`, err);
    }
  }
  if (expectedSha256) {
    const digest = createHash('sha256').update(await fs.readFile(file)).digest('hex');
    if (digest !== expectedSha256) throw new ClashProxyError('E_BINARY_VERIFY', 'binary sha256 mismatch');
  }
  return true;
}
