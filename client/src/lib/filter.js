export function compileMatcher(query, flags) {
  const options = flags || {};
  let pattern = String(query == null ? '' : query).trim();
  if (!pattern) return () => true;
  if (!options.regex) pattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (options.whole) pattern = `(?:^|\\W)(?:${pattern})(?=$|\\W)`;
  try {
    const regex = new RegExp(pattern, options.sensitive ? '' : 'i');
    return (value) => regex.test(String(value == null ? '' : value));
  } catch {
    return () => false;
  }
}

export function ruleFields(rule) {
  if (!rule) return [];
  return [rule.type, rule.payload, rule.proxy];
}

export function filterRules(rules, options) {
  const list = Array.isArray(rules) ? rules : [];
  const opts = options || {};
  const matches = compileMatcher(opts.query, opts.flags);
  const type = opts.type || '';
  return list.filter((rule) => {
    if (type && rule.type !== type) return false;
    return ruleFields(rule).some((field) => matches(field));
  });
}
