import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';

export async function writeAtomic(target, data, { mode = 0o600 } = {}) {
  await mkdir(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    await writeFile(tmp, data, { mode });
    await rename(tmp, target);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}

export async function readText(target) {
  try {
    return await readFile(target, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return undefined;
    throw err;
  }
}

export async function readJson(target) {
  const text = await readText(target);
  if (text === undefined) return undefined;
  return JSON.parse(text);
}

export async function writeJson(target, value) {
  await writeAtomic(target, `${JSON.stringify(value, null, 2)}\n`);
}

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}
