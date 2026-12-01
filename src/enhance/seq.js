import { ClashProxyError } from '../infra/errors.js';
import { parseYaml } from '../infra/yaml.js';

const SEQ_FIELDS = Object.freeze({ rules: 'rules', proxies: 'proxies', groups: 'proxy-groups' });

function fieldOf(key) {
  const field = SEQ_FIELDS[key];
  if (!field) throw new ClashProxyError('E_PROFILE_ENHANCE', `unsupported sequence key: ${key}`);
  return field;
}

function identity(entry, key) {
  if (typeof entry === 'string') return key === 'rules' ? entry.trim().split(/\s+/).slice(0, 3).join('|') : entry.trim();
  if (!entry || typeof entry !== 'object') return '';
  return String(entry.name ?? entry.id ?? '');
}

export function applySequence(config, key, override) {
  const field = fieldOf(key);
  if (!override || typeof override !== 'object') return config;
  const current = Array.isArray(config[field]) ? config[field] : [];
  const drop = new Set(Array.isArray(override.delete) ? override.delete.map((entry) => identity(entry, key)) : []);
  const seen = new Set(current.filter((entry) => !drop.has(identity(entry, key))).map((entry) => identity(entry, key)));
  let next = current.filter((entry) => !drop.has(identity(entry, key)));

  for (const entry of Array.isArray(override.prepend) ? override.prepend : []) {
    const id = identity(entry, key);
    if (seen.has(id)) continue;
    seen.add(id);
    next = [entry, ...next];
  }
  for (const entry of Array.isArray(override.append) ? override.append : []) {
    const id = identity(entry, key);
    if (seen.has(id)) continue;
    seen.add(id);
    next = [...next, entry];
  }
  return { ...config, [field]: next };
}

export function parseSequenceText(text, key) {
  let parsed;
  try {
    parsed = parseYaml(text);
  } catch (err) {
    throw new ClashProxyError('E_PROFILE_YAML', `sequence ${key} is not valid YAML`, err);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ClashProxyError('E_PROFILE_YAML', `sequence ${key} must be a mapping`);
  }
  const shape = {
    prepend: Array.isArray(parsed.prepend) ? parsed.prepend : [],
    append: Array.isArray(parsed.append) ? parsed.append : [],
    delete: Array.isArray(parsed.delete) ? parsed.delete : [],
  };
  return shape;
}
