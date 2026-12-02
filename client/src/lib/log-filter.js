export const LEVEL_ALIAS = { warning: 'warn' };

export function hiddenCounts(cleared) {
  const map = new Map();
  for (const line of Array.isArray(cleared) ? cleared : []) {
    map.set(line, (map.get(line) || 0) + 1);
  }
  return map;
}

export function clearLines(lines, cleared) {
  const hidden = hiddenCounts(cleared);
  const kept = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const count = hidden.get(line) || 0;
    if (count > 0) {
      hidden.set(line, count - 1);
      continue;
    }
    kept.push(line);
  }
  return kept;
}

export function levelMatch(entryLevel, selected) {
  if (!selected || selected === 'all') return true;
  return entryLevel === (LEVEL_ALIAS[selected] || selected);
}

export function filterLogEntries(lines, options) {
  const opts = options || {};
  const matches = typeof opts.matches === 'function' ? opts.matches : () => true;
  const kept = clearLines(lines, opts.cleared);
  const parsed = typeof opts.parse === 'function' ? kept.map((line) => opts.parse(line)) : kept;
  const scoped = opts.scope || '';
  const entries = parsed.filter((entry) => {
    if (!levelMatch(entry.level, opts.level)) return false;
    if (!matches(entry.message)) return false;
    if (scoped && entry.scope !== scoped) return false;
    return true;
  });
  return opts.newestFirst ? entries.slice().reverse() : entries;
}
