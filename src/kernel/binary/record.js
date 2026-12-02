import fs from 'node:fs';
import path from 'node:path';

import { readJson, writeJson } from '../../infra/fs-atomic.js';


const RECORD_FILE = 'binary.json';

function recordPath(dataDir) {
  return path.join(dataDir, RECORD_FILE);
}

export async function readBinaryRecord(dataDir) {
  if (!dataDir) return {};
  const record = await readJson(recordPath(dataDir)).catch(() => undefined);
  if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
  return record;
}

export async function writeBinaryRecord(dataDir, entry) {
  if (!dataDir || !entry || !entry.version) return false;
  const current = await readBinaryRecord(dataDir);
  const next = { ...current, [entry.version]: entry, updatedAt: new Date().toISOString() };
  try {
    await writeJson(recordPath(dataDir), next);
    return true;
  } catch {
    return false;
  }
}

export async function recordedBinary(dataDir, version) {
  const record = await readBinaryRecord(dataDir);
  const entry = version ? record[version] : undefined;
  if (!entry || !entry.path) return undefined;
  try {
    return fs.existsSync(entry.path) ? entry.path : undefined;
  } catch {
    return undefined;
  }
}

export async function binaryRecordSummary(dataDir) {
  const record = await readBinaryRecord(dataDir);
  const versions = Object.keys(record).filter((key) => key !== 'updatedAt');
  return { versions, updatedAt: record.updatedAt || null };
}
