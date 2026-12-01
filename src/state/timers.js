export class TimerRegistry {
  #timers = new Map();
  #stopped = false;

  get size() {
    return this.#timers.size;
  }

  every(ms, fn, name = `every:${this.#timers.size}`) {
    return this.#register(name, setInterval(fn, ms), false);
  }

  timeout(ms, fn, name = `timeout:${this.#timers.size}`) {
    return this.#register(name, setTimeout(fn, ms), true);
  }

  #register(name, timer, once) {
    if (this.#stopped) {
      clearTimeout(timer);
      clearInterval(timer);
      return undefined;
    }
    this.clear(name);
    timer.unref?.();
    this.#timers.set(name, { timer, once });
    return name;
  }

  clear(name) {
    const entry = this.#timers.get(name);
    if (!entry) return false;
    clearTimeout(entry.timer);
    clearInterval(entry.timer);
    this.#timers.delete(name);
    return true;
  }

  stopAll() {
    this.#stopped = true;
    for (const entry of this.#timers.values()) {
      clearTimeout(entry.timer);
      clearInterval(entry.timer);
    }
    this.#timers.clear();
    return this.size;
  }

  reopen() {
    this.#stopped = false;
  }
}
