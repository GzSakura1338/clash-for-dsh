import { ClashProxyError } from '../infra/errors.js';

export const LOCK_ORDER = Object.freeze(['profile', 'config', 'kernel', 'egress']);

export class LockTable {
  #log;
  #held = new Set();
  #queue = [];
  #grants = 0;

  constructor({ log } = {}) {
    this.#log = log;
  }

  get busy() {
    return [...this.#held];
  }

  stats() {
    return { held: this.busy, waiting: this.#queue.length, grants: this.#grants };
  }

  async run(keys, fn) {
    const list = normalize(keys);
    assertOrder(list);
    this.#guardHeld(list);
    await this.#reserve(list);
    try {
      return await fn();
    } finally {
      this.#release(list);
    }
  }

  #guardHeld(list) {
    const firstHeld = this.#held.size > 0 ? LOCK_ORDER.findIndex((key) => this.#held.has(key)) : -1;
    if (firstHeld === -1) return;
    for (const key of list) {
      if (LOCK_ORDER.indexOf(key) < firstHeld) {
        this.#log?.warn?.('lock', `lock-order-violation: holding ${this.busy.join(',')} while acquiring ${key}`);
        throw new ClashProxyError('E_PROFILE_LOCKED', `lock ${key} cannot be taken while ${this.busy.join(',')} is held`);
      }
    }
  }

  #reserve(list) {
    if (list.every((key) => !this.#held.has(key))) {
      for (const key of list) this.#held.add(key);
      this.#grants += 1;
      return;
    }
    return new Promise((resolve) => {
      this.#queue.push({ keys: list, grant: resolve });
      this.#drain();
    });
  }

  #drain() {
    const blocked = new Set(this.#held);
    for (const ticket of [...this.#queue]) {
      if (ticket.keys.some((key) => blocked.has(key))) continue;
      this.#queue.splice(this.#queue.indexOf(ticket), 1);
      for (const key of ticket.keys) blocked.add(key);
      this.#grants += 1;
      ticket.grant();
    }
  }

  #release(list) {
    for (const key of list) this.#held.delete(key);
    this.#drain();
  }
}

function normalize(keys) {
  const list = Array.isArray(keys) ? keys : [keys];
  if (list.length === 0) throw new ClashProxyError('E_STATE', 'at least one lock key is required');
  return [...new Set(list.map((key) => String(key)))];
}

function assertOrder(list) {
  let last = -1;
  for (const key of list) {
    const position = LOCK_ORDER.indexOf(key);
    if (position === -1) throw new ClashProxyError('E_STATE', `unknown lock key: ${key}`);
    if (position <= last) {
      throw new ClashProxyError('E_PROFILE_LOCKED', `lock order must follow ${LOCK_ORDER.join(' -> ')}`);
    }
    last = position;
  }
}
