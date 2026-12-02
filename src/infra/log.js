import { createWriteStream, existsSync, mkdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { dirname } from 'node:path';

const USERINFO_RE = /(\b[a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@]+)@/g;
const QUERY_SECRET_RE =
  /([?&](?:token|auth|key|api[-_]?key|secret|access[-_]?token|password|passwd|sign|signature|sig|uid)\s*=\s*)[^&\s#'"]+/gi;
const BEARER_RE = /(\b(?:bearer|authorization:\s*bearer)\s+)[^\s'"]+/gi;

export function redact(text, secrets) {
  let out = text === null || text === undefined ? '' : typeof text === 'string' ? text : String(text);
  if (Array.isArray(secrets)) {
    for (const secret of secrets) {
      if (typeof secret !== 'string' || secret.length < 4) continue;
      while (out.includes(secret)) out = out.split(secret).join('***');
    }
  }
  out = out.replace(BEARER_RE, '$1***').replace(USERINFO_RE, '$1***@').replace(QUERY_SECRET_RE, '$1***');
  return out.length > 400 ? `${out.slice(0, 400)}…` : out;
}

export function redactUrl(url) {
  if (typeof url !== 'string' || !url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return `${parsed.protocol}//${parsed.host}`;
    return `${parsed.protocol}//***`;
  } catch {
    return '***';
  }
}

export function urlHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const RING = 400;
const ROTATE_BYTES = 5 * 1024 * 1024;
const ROTATE_FILES = 3;

export class Logger {
  constructor({ path, level = 'info', secrets = [] } = {}) {
    this.path = path ?? '';
    this.level = level;
    this.secrets = secrets;
    this.ring = [];
    this.stream = null;
    this.bytes = 0;
    if (this.path) {
      mkdirSync(dirname(this.path), { recursive: true });
      this._open();
    }
  }

  setLevel(level) {
    if (level in LEVELS) this.level = level;
  }

  setSecrets(secrets) {
    this.secrets = Array.isArray(secrets) ? secrets : [];
  }

  _open() {
    try {
      this.bytes = existsSync(this.path) ? statSync(this.path).size : 0;
      this.stream = createWriteStream(this.path, { flags: 'a' });
    } catch {
      this.stream = null;
    }
  }

  _rotate() {
    try {
      this.stream?.end();
      for (let i = ROTATE_FILES - 1; i >= 1; i -= 1) {
        const from = `${this.path}.${i}`;
        const to = `${this.path}.${i + 1}`;
        if (existsSync(from)) {
          if (existsSync(to)) unlinkSync(to);
          renameSync(from, to);
        }
      }
      if (existsSync(this.path)) renameSync(this.path, `${this.path}.1`);
    } catch {
      /* rotation is best-effort */
    }
    this.bytes = 0;
    this._open();
  }

  log(level, scope, message, ctx) {
    if (LEVELS[level] < LEVELS[this.level]) return;
    const line = { time: new Date().toISOString(), level, scope, msg: redact(message, this.secrets) };
    if (ctx && typeof ctx === 'object') {
      const safe = {};
      for (const key of Object.keys(ctx)) safe[key] = typeof ctx[key] === 'string' ? redact(ctx[key], this.secrets) : ctx[key];
      line.ctx = safe;
    }
    const text = `${JSON.stringify(line)}\n`;
    this.ring.push(line);
    if (this.ring.length > RING) this.ring.shift();
    if (!this.stream) return;
    this.bytes += text.length;
    if (this.bytes > ROTATE_BYTES) this._rotate();
    this.stream.write(text);
  }

  debug(scope, message, ctx) {
    this.log('debug', scope, message, ctx);
  }
  info(scope, message, ctx) {
    this.log('info', scope, message, ctx);
  }
  warn(scope, message, ctx) {
    this.log('warn', scope, message, ctx);
  }
  error(scope, message, ctx) {
    this.log('error', scope, message, ctx);
  }

  tailEntries(lines) {
    const n = Math.max(0, Number(lines) || 0) || RING;
    return this.ring.slice(-n).map((line) => ({ time: line.time, level: line.level, scope: line.scope, message: line.msg }));
  }

  tail(lines) {
    const n = Number.isFinite(lines) ? Math.max(1, Math.min(RING, Math.trunc(lines))) : 100;
    return this.ring.slice(-n).map((line) => `${line.time} ${line.level.toUpperCase()} [${line.scope}] ${line.msg}`);
  }

  flush() {
    return new Promise((resolve) => {
      if (!this.stream) return resolve();
      this.stream.end(() => resolve());
      this.stream = null;
    });
  }
}
