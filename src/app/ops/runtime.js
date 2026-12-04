import { stat } from 'node:fs/promises';
import { readText } from '../../infra/fs-atomic.js';

// Read-only view of the config the kernel actually loaded, the same thing the
// reference shows in `profile-viewer` (it re-renders `config.generated.yaml`).
export async function runtimeConfigOf(deps) {
  const file = deps.paths.runtimePath;
  const text = await readText(file);
  if (typeof text !== 'string') return { path: file, text: '', bytes: 0, lines: 0, exists: false };
  let updatedAt = '';
  try {
    updatedAt = (await stat(file)).mtime.toISOString();
  } catch {
    updatedAt = '';
  }
  return {
    path: file,
    text,
    bytes: text.length,
    lines: text ? text.split('\n').length : 0,
    updatedAt,
    exists: true,
  };
}
