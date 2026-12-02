// Node filtering and latency ordering, aligned with the reference
// implementation (skid/src/utils/delay.ts, skid/src/components/proxy/use-filter-sort.ts).
//
// The query box accepts three extra grammars before it falls back to a plain
// substring match:
//   delay>500      delay<=1200     delay=800
//   delay=timeout  delay=error
//   type=trojan
//
// Latency values arrive from the controller with sentinels mixed in (0 means
// "hook timeout", negatives mean "untested", -2 means "testing", >1e5 means
// "error"). Ranking them purely by number puts sentinels in the wrong place,
// which is why the state is classified first and compared second.

export const DELAY_TIMEOUT = 10000;
const TESTING = -2;
const IMPLAUSIBLE = 1e5;

export function classifyDelay(delay, timeout) {
  const limit = typeof timeout === 'number' && timeout > 0 ? timeout : DELAY_TIMEOUT;
  if (!Number.isFinite(delay)) return 'untested';
  if (delay === TESTING) return 'testing';
  if (delay < 0) return 'untested';
  if (delay > IMPLAUSIBLE) return 'error';
  if (delay === 0 || delay >= limit) return 'timeout';
  return 'measured';
}

const RANK = { measured: 0, timeout: 1, error: 2, testing: 3, untested: 4 };

export function compareDelay(a, b, timeout) {
  const left = classifyDelay(a, timeout);
  const right = classifyDelay(b, timeout);
  const diff = RANK[left] - RANK[right];
  if (diff !== 0) return diff;
  if (left !== 'measured') return 0;
  return a - b;
}

const DELAY_QUERY = /delay([=<>])(\d+|timeout|error)/i;
const TYPE_QUERY = /type=(.*)/i;

export function parseNodeQuery(query) {
  const text = String(query === undefined || query === null ? '' : query).trim();
  if (!text) return null;
  const delay = DELAY_QUERY.exec(text);
  if (delay) {
    const token = delay[2].toLowerCase();
    const value = token === 'error' ? IMPLAUSIBLE : token === 'timeout' ? 3000 : Number(token);
    return { kind: 'delay', op: delay[1], token, value };
  }
  const type = TYPE_QUERY.exec(text);
  if (type) return { kind: 'type', value: type[1].trim().toLowerCase() };
  return null;
}

export function matchNode(node, query, options) {
  const opts = options || {};
  const delayOf = typeof opts.delayOf === 'function' ? opts.delayOf : () => 0;
  const matches = typeof opts.matches === 'function' ? opts.matches : (line, needle) => String(line).includes(needle);
  const spec = parseNodeQuery(query);
  if (!spec) return matches(String((node && node.name) || ''), query);
  if (spec.kind === 'type') {
    return String((node && node.type) || '').toLowerCase().includes(spec.value);
  }
  const value = delayOf(node);
  const delay = classifyDelay(value, opts.timeout);
  if (spec.token === 'error') return spec.op === '=' ? delay === 'error' : false;
  if (spec.token === 'timeout') return spec.op === '=' ? delay === 'timeout' : false;
  if (!Number.isFinite(value) || value < 0) return false;
  if (spec.op === '=') return value === spec.value;
  if (spec.op === '<') return value <= spec.value;
  return value >= spec.value;
}
