import { ClashProxyError } from '../infra/errors.js';

export async function waitReady({
  probe,
  timeoutMs = 30000,
  intervalMs = 100,
  probeTimeoutMs = 400,
  sleep = defaultSleep,
  now = Date.now,
} = {}) {
  const deadline = now() + timeoutMs;
  let lastError = '';
  while (now() < deadline) {
    try {
      const ok = await withTimeout(probe(), probeTimeoutMs, sleep);
      if (ok) return true;
    } catch (err) {
      lastError = err.message;
    }
    await sleep(intervalMs);
  }
  throw new ClashProxyError('E_KERNEL_TIMEOUT', `kernel did not become ready in ${timeoutMs}ms${lastError ? `: ${lastError}` : ''}`);
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

async function withTimeout(promise, timeoutMs, sleep) {
  let timer;
  const gate = new Promise((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
    timer.unref?.();
  });
  try {
    const result = await Promise.race([promise, gate]);
    return result === true;
  } finally {
    clearTimeout(timer);
  }
}
