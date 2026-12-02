import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { ClashProxyError } from '../infra/errors.js';

const STDIO_PREFIX = { 1: 'stdout', 2: 'stderr' };

export class Supervisor {
  #binaryPath;
  #args;
  #runDir;
  #log;
  #onExit;
  #child;
  #stopping = false;

  constructor({ binaryPath, args = [], runDir, log, onExit } = {}) {
    this.#binaryPath = binaryPath;
    this.#args = args;
    this.#runDir = runDir;
    this.#log = log;
    this.#onExit = onExit;
  }

  get pid() {
    return this.#child?.pid;
  }

  get running() {
    return Boolean(this.#child);
  }

  spawn() {
    if (this.#child) throw new ClashProxyError('E_STATE', 'kernel is already running');
    if (!this.#binaryPath || !fs.existsSync(this.#binaryPath)) {
      throw new ClashProxyError('E_BINARY_RESOLVE', 'kernel binary is missing');
    }
    let child;
    try {
      child = spawn(this.#binaryPath, this.#args, {
        cwd: this.#runDir,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      throw new ClashProxyError('E_KERNEL_SPAWN', 'kernel spawn failed', err);
    }
    this.#child = child;
    this.#stopping = false;
    this.#pipes(child);
    child.on('error', (err) => {
      this.#log?.error?.('kernel', `spawn error: ${err.message}`);
      this.#child = undefined;
      this.#onExit?.({ code: null, signal: null, pid: undefined, error: err.message });
    });
    child.on('exit', (code, signal) => {
      const pid = child.pid;
      this.#child = undefined;
      if (this.#stopping) return;
      this.#log?.warn?.('kernel', `exited code=${code} signal=${signal} pid=${pid}`);
      this.#onExit?.({ code, signal, pid });
    });
    this.#log?.info?.('kernel', `spawned pid=${child.pid} args=${this.#args.join(' ')}`);
    return { pid: child.pid };
  }

  #pipes(child) {
    for (const stream of [child.stdout, child.stderr]) {
      if (!stream) continue;
      stream.setEncoding?.('utf8');
      stream.on('data', (chunk) => {
        const scope = stream === child.stdout ? STDIO_PREFIX[1] : STDIO_PREFIX[2];
        for (const line of String(chunk).split(/\r?\n/)) {
          if (line.trim()) this.#log?.debug?.(scope, line);
        }
      });
    }
  }

  async stop({ graceMs = 5000 } = {}) {
    const child = this.#child;
    if (!child) return false;
    try {
      return await this.#stopChild(child, graceMs);
    } catch (err) {
      throw err instanceof ClashProxyError ? err : new ClashProxyError('E_KERNEL_STOP', 'kernel stop failed', err);
    }
  }

  async #stopChild(child, graceMs) {
    this.#stopping = true;
    const exited = new Promise((resolve) => child.once('exit', resolve));
    signal(child, 'SIGTERM');
    const timer = setTimeout(() => signal(child, 'SIGKILL'), graceMs);
    timer.unref?.();
    await exited;
    clearTimeout(timer);
    this.#child = undefined;
    this.#stopping = false;
    return true;
  }

  dispose() {
    return this.stop({ graceMs: 2000 }).catch(() => false);
  }
}

function signal(child, name) {
  try {
    if (process.platform !== 'win32' && child.pid) {
      process.kill(-child.pid, name);
      return;
    }
    child.kill(name);
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // process already gone
    }
  }
}
