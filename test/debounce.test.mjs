import assert from 'node:assert/strict';
import test from 'node:test';

import { createDebouncer, FILTER_DEBOUNCE_MS } from '../client/src/lib/debounce.js';

function harness() {
  const queue = [];
  const cancelled = [];
  const seen = [];
  const debouncer = createDebouncer({
    wait: 600,
    schedule: (fn, ms) => {
      const entry = { fn, ms, fired: false };
      queue.push(entry);
      return entry;
    },
    cancel: (entry) => {
      entry.fired = true;
      cancelled.push(entry);
    },
    onRun: (value) => seen.push(value),
  });
  const tick = () => {
    const entry = queue.find((item) => !item.fired);
    if (!entry) return false;
    entry.fired = true;
    entry.fn();
    return true;
  };
  return { debouncer, queue, cancelled, seen, tick };
}

test('only the last keystroke reaches the consumer', () => {
  const { debouncer, queue, seen, tick } = harness();
  debouncer.run('j');
  debouncer.run('jp');
  debouncer.run('jpn');
  assert.equal(queue.length, 3);
  assert.equal(debouncer.pending(), true);
  assert.equal(tick(), true);
  assert.deepEqual(seen, ['jpn']);
  assert.equal(debouncer.pending(), false);
});

test('flush applies the pending value without waiting', () => {
  const { debouncer, seen, queue } = harness();
  debouncer.run('hk');
  assert.equal(debouncer.flush(), true);
  assert.deepEqual(seen, ['hk']);
  assert.equal(debouncer.pending(), false);
  assert.equal(queue[0].fired, true);
  assert.equal(debouncer.flush(), false);
});

test('cancel drops the pending value so nothing fires', () => {
  const { debouncer, seen, tick } = harness();
  debouncer.run('x');
  debouncer.cancel();
  assert.equal(debouncer.pending(), false);
  assert.equal(tick(), false);
  assert.deepEqual(seen, []);
});

test('defaults follow the reference wait and use real timers', () => {
  assert.equal(FILTER_DEBOUNCE_MS, 600);
  const debouncer = createDebouncer({ wait: 600, onRun: () => {} });
  debouncer.run('a');
  assert.equal(debouncer.pending(), true);
  debouncer.cancel();
  assert.equal(debouncer.pending(), false);
});
