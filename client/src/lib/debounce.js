// Debouncer used by the proxy filter box, aligned with the reference
// implementation (skid/src/components/proxy/proxy-group-tools.tsx), which wraps
// the head-state write in `useDebounceFn({ wait: 600 })` and flushes it when the
// filter mode closes or the component unmounts.
//
// The scheduler is injectable so tests can drive it without real timers, and the
// last value is retained so `flush()` cannot lose a pending keystroke.

export const FILTER_DEBOUNCE_MS = 600;

export function createDebouncer(options) {
  const opts = options || {};
  const wait = typeof opts.wait === 'number' && opts.wait >= 0 ? opts.wait : FILTER_DEBOUNCE_MS;
  const schedule = typeof opts.schedule === 'function' ? opts.schedule : setTimeout;
  const cancel = typeof opts.cancel === 'function' ? opts.cancel : clearTimeout;
  const onRun = typeof opts.onRun === 'function' ? opts.onRun : () => {};

  let timer = null;
  let held = null;

  function fire() {
    timer = null;
    const value = held;
    held = null;
    if (value !== null) onRun(value);
  }

  return {
    run(value) {
      held = value;
      if (timer !== null) cancel(timer);
      timer = schedule(fire, wait);
    },
    flush() {
      if (timer === null) return false;
      cancel(timer);
      fire();
      return true;
    },
    cancel() {
      if (timer !== null) cancel(timer);
      timer = null;
      held = null;
    },
    pending() {
      return timer !== null;
    },
  };
}
