import assert from 'node:assert/strict';
import test from 'node:test';

import { TimerRegistry } from '../src/state/timers.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a periodic timer fires and can be cleared by name', async () => {
  const timers = new TimerRegistry();
  let ticks = 0;
  const name = timers.every(5, () => { ticks += 1; }, 'tick');
  assert.equal(name, 'tick');
  assert.equal(timers.size, 1);
  await sleep(18);
  assert.ok(ticks >= 2, `expected a couple of ticks, saw ${ticks}`);
  assert.equal(timers.clear('tick'), true);
  const seen = ticks;
  await sleep(12);
  assert.equal(ticks, seen);
  assert.equal(timers.clear('tick'), false);
});

test('a one shot timer disappears after firing', async () => {
  const timers = new TimerRegistry();
  let fired = 0;
  timers.timeout(5, () => { fired += 1; }, 'once');
  await sleep(15);
  assert.equal(fired, 1);
  assert.equal(timers.size, 0);
});

test('stopAll clears everything and reports how many it stopped', async () => {
  const timers = new TimerRegistry();
  timers.every(5, () => {}, 'a');
  timers.every(5, () => {}, 'b');
  timers.timeout(50, () => {}, 'c');
  assert.equal(timers.size, 3);
  assert.equal(timers.stopAll(), 3);
  assert.equal(timers.size, 0);
  assert.equal(timers.every(5, () => {}, 'd'), undefined);
  assert.equal(timers.timeout(5, () => {}, 'e'), undefined);
  assert.equal(timers.size, 0);
});

test('stopAll is terminal: later registrations are ignored', async () => {
  const timers = new TimerRegistry();
  let ticks = 0;
  timers.every(5, () => { ticks += 1; }, 'tick');
  timers.stopAll();
  await sleep(15);
  assert.equal(ticks, 0);
  assert.equal(timers.every(5, () => { ticks += 1; }, 'tick'), undefined);
  assert.equal(timers.timeout(5, () => { ticks += 1; }, 'once'), undefined);
  await sleep(15);
  assert.equal(ticks, 0);
  assert.equal(timers.size, 0);
});
