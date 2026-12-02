export class HealthMonitor {
  #probe;
  #intervalMs;
  #failures;
  #restarts;
  #onRestart;
  #onGiveUp;
  #log;
  #clock;
  #timer;
  #failCount = 0;
  #restartCount = 0;
  #stopped = true;

  constructor({ probe, intervalMs = 60000, failures = 3, restarts = [1000, 2000, 5000], onRestart, onGiveUp, log, clock } = {}) {
    if (typeof probe !== 'function') throw new TypeError('probe must be a function');
    this.#probe = probe;
    this.#intervalMs = intervalMs;
    this.#failures = failures;
    this.#restarts = restarts;
    this.#onRestart = onRestart;
    this.#onGiveUp = onGiveUp;
    this.#log = log;
    this.#clock = clock || { setTimeout, clearTimeout, now: Date.now };
  }

  get stops() {
    return this.#stopped;
  }

  start() {
    if (!this.#stopped) return;
    this.#stopped = false;
    this.#failCount = 0;
    this.#restartCount = 0;
    this.#schedule(this.#intervalMs);
  }

  stop() {
    this.#stopped = true;
    if (this.#timer) this.#clock.clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #schedule(delay) {
    this.#timer = this.#clock.setTimeout(() => {
      this.#timer = undefined;
      this.#tick().catch((err) => this.#log?.warn?.('health', `tick failed: ${err.message}`));
    }, delay);
    this.#timer.unref?.();
  }

  async #tick() {
    if (this.#stopped) return;
    const ok = await this.#probe().catch(() => false);
    if (this.#stopped) return;
    if (ok) {
      this.#failCount = 0;
      this.#restartCount = 0;
      this.#schedule(this.#intervalMs);
      return;
    }
    this.#failCount += 1;
    if (this.#failCount < this.#failures) {
      this.#schedule(this.#intervalMs);
      return;
    }
    this.#failCount = 0;
    const delay = this.#restarts[this.#restartCount];
    this.#restartCount += 1;
    if (delay === undefined) {
      this.#stopped = true;
      this.#timer = undefined;
      await this.#onGiveUp?.();
      return;
    }
    this.#log?.warn?.('health', `restarting kernel after ${this.#failures} failed probes, backoff ${delay}ms`);
    try {
      await this.#onRestart?.();
    } catch (err) {
      // a failing restart must not kill the monitor: keep probing.
      this.#log?.warn?.('health', `restart failed: ${err && err.message ? err.message : err}`);
    }
    if (this.#stopped) return;
    this.#schedule(delay);
  }
}
