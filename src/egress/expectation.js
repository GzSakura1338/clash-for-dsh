export function expectation({ mode, generation, ports } = {}) {
  return Object.freeze({
    mode: mode || 'mihomo',
    generation: Number(generation || 0),
    mixed: Number(ports?.mixed || 0),
    controller: Number(ports?.controller || 0),
  });
}

export function matches(current, expected) {
  if (!current || !expected) return false;
  return current.mode === expected.mode
    && current.generation === expected.generation
    && current.mixed === expected.mixed
    && current.controller === expected.controller;
}

export function staleError(expected, current) {
  return {
    code: 'E_EGRESS_EXPECTATION',
    message: `egress expectation drifted (expected ${describe(expected)}, current ${describe(current)})`,
  };
}

function describe(value) {
  if (!value) return 'none';
  return `${value.mode}#${value.generation} mixed=${value.mixed} ctrl=${value.controller}`;
}
