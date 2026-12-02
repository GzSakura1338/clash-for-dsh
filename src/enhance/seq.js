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
  const kept = current.filter((entry) => !drop.has(identity(entry, key)));
  const prepend = Array.isArray(override.prepend) ? override.prepend : [];
  const append = Array.isArray(override.append) ? override.append : [];
  const next = [...prepend, ...kept, ...append];
  return { ...config, [field]: next };
}

export function selectorIndexOf(config) {
  const groups = Array.isArray(config['proxy-groups']) ? config['proxy-groups'] : [];
  return groups.findIndex((group) => {
    const type = typeof group?.type === 'string' ? group.type.toLowerCase() : '';
    return type === 'select' || type === 'selector';
  });
}

export function reconcileProxyGroups(config, { added = [], deleted = [] } = {}) {
  const groups = config['proxy-groups'];
  if (!Array.isArray(groups)) return config;
  const drop = new Set(deleted);
  const names = added.filter((name) => typeof name === 'string' && name !== '');
  const selector = selectorIndexOf(config);
  const next = groups.map((group, index) => {
    if (!group || typeof group !== 'object') return group;
    const list = Array.isArray(group.proxies) ? group.proxies : undefined;
    if (list === undefined && index !== selector) return group;
    const cleaned = (list ?? []).filter((entry) => !(typeof entry === 'string' && drop.has(entry)));
    if (index !== selector) {
      if (list === undefined) return group;
      return { ...group, proxies: cleaned };
    }
    const merged = [...new Set([...names, ...cleaned])];
    return { ...group, proxies: merged };
  });
  return { ...config, 'proxy-groups': next };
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
