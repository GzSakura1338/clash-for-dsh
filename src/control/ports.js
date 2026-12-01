import net from 'node:net';
import { ClashProxyError } from '../infra/errors.js';

const SCAN_BASE = 30000;
const SCAN_SPAN = 2000;

export function isPortFree(port, host = '127.0.0.1') {
  const value = Number(port);
  if (!Number.isInteger(value) || value <= 0 || value > 65535) return Promise.resolve(false);
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen({ port: value, host, exclusive: true });
  });
}

export async function pickFreePort(preferred = 0, { host = '127.0.0.1' } = {}) {
  if (preferred && (await isPortFree(preferred, host))) return Number(preferred);
  for (let offset = 0; offset < SCAN_SPAN; offset += 1) {
    const candidate = SCAN_BASE + offset;
    if (await isPortFree(candidate, host)) return candidate;
  }
  throw new ClashProxyError('E_CONTROLLER_PORT', 'no free port found in scan window');
}
