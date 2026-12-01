const HEALTH_DEFAULTS = Object.freeze({ kernel: 'stopped', controller: 'unknown' });

export class RuntimeState {
  #state;

  constructor({ version = 'v1.19.34' } = {}) {
    this.#state = {
      mode: 'mihomo',
      health: { ...HEALTH_DEFAULTS },
      ports: { mixed: 0, controller: 0 },
      kernel: { version, pid: undefined, startedAt: undefined },
      profile: { current: '', updatedAt: undefined },
      controllerSecretPresent: false,
      lastError: undefined,
      generation: 0,
      rev: 0,
    };
  }

  snapshot() {
    return JSON.parse(JSON.stringify(this.#state));
  }

  set(patch = {}) {
    this.#state = { ...this.#state, ...patch, rev: this.#state.rev + 1 };
    return this.snapshot();
  }

  merge(key, patch) {
    this.#state = { ...this.#state, [key]: { ...this.#state[key], ...patch }, rev: this.#state.rev + 1 };
    return this.snapshot();
  }

  bumpGeneration() {
    this.#state = { ...this.#state, generation: this.#state.generation + 1, rev: this.#state.rev + 1 };
    return this.#state.generation;
  }

  markKernel(patch = {}) {
    return this.merge('kernel', patch);
  }

  setHealth(patch = {}) {
    return this.merge('health', patch);
  }

  setPorts(patch = {}) {
    return this.merge('ports', patch);
  }

  setLastError(error) {
    const lastError = error ? { code: error.code || 'E_INTERNAL', message: error.message, at: Date.now() } : undefined;
    return this.set({ lastError });
  }
}
