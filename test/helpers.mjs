import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { dataPaths, ensureDirs } from '../src/infra/paths.js';
import { Logger } from '../src/infra/log.js';

export async function tmpPaths() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-clash-test-'));
  const paths = dataPaths(home);
  await ensureDirs(paths);
  return paths;
}

export function quietLog() {
  return new Logger({ level: 'error' });
}

export function stubEngine() {
  const calls = [];
  return {
    calls,
    client: undefined,
    async start() {
      calls.push('start');
      return { pid: 1 };
    },
    async stop() {
      calls.push('stop');
      return { stopped: true };
    },
    async restart() {
      calls.push('restart');
      return { pid: 2 };
    },
    async dispose() {
      calls.push('dispose');
      return { disposed: true };
    },
  };
}
