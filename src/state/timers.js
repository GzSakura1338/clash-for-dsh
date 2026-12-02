export class TimerRegistry {
  #timers = new Map();
  #stopped = false;

  get size() {
    return this.#timers.size;
  }

  every(ms, fn, name = `every:${this.#timers.size}`) {
    if (this.#stopped) return undefined;
    return this.#register(name, setInterval(fn, ms), false);
  }

  timeout(ms, fn, name = `timeout:${this.#timers.size}`) {
    if (this.#stopped) return undefined;
    // a fired one-shot must leave the map, otherwise every restart leaks an entry
    const wrapped = () => {
      this.#timers.delete(name);
      fn();
    };
    return this.#register(name, setTimeout(wrapped, ms), true);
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
    const cleared = this.#timers.size;
    this.#stopped = true;
    for (const entry of this.#timers.values()) {
      clearTimeout(entry.timer);
      clearInterval(entry.timer);
    }
    this.#timers.clear();
    return cleared;
  }

  reopen() {
    this.#stopped = false;
  }
}
