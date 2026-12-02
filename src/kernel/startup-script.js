import { execFile } from 'node:child_process';

export const STARTUP_TIMEOUT_MS = 30000;

export async function runStartupScript({ path, log, timeoutMs = STARTUP_TIMEOUT_MS, runner = execFile }) {
  const file = String(path || '').trim();
  if (!file) return { ran: false };
  return new Promise((resolve) => {
    runner(file, [], { timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        log.warn('startup', `startup script failed: ${error.code || error.message}`);
        resolve({ ran: true, ok: false, error: String(error.code || error.message) });
        return;
      }
      const output = String(stdout || '').trim();
      if (output) log.info('startup', `startup script output: ${output.slice(0, 400)}`);
      if (String(stderr || '').trim()) log.debug('startup', `startup script stderr: ${String(stderr).trim().slice(0, 400)}`);
      resolve({ ran: true, ok: true });
    });
  });
}
