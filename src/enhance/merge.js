export function mergeDeep(base, patch) {
  if (Array.isArray(patch)) return patch.map((entry) => (entry && typeof entry === 'object' ? mergeDeep({}, entry) : entry));
  if (!isMapping(patch)) return patch;
  if (!isMapping(base)) return mergeDeep({}, patch);
  const next = { ...base };
  for (const key of Object.keys(patch)) {
    const value = patch[key];
    if (value === null) {
      next[key] = null;
      continue;
    }
    next[key] = isMapping(value) && isMapping(next[key]) ? mergeDeep(next[key], value) : mergeDeep(undefined, value);
  }
  return next;
}

export function isMapping(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
