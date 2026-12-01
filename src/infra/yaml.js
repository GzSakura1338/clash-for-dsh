import YAML from 'yaml';
import { ClashProxyError } from './errors.js';

export function parseYaml(text, label = 'yaml') {
  try {
    return YAML.parse(text);
  } catch (err) {
    throw new ClashProxyError('E_PROFILE_YAML', `${label} is not valid YAML: ${err?.message ?? err}`);
  }
}

export function stringifyYaml(value) {
  return YAML.stringify(value, { lineWidth: 0 });
}

export function parseYamlOr(text, fallback, label) {
  const value = parseYaml(text, label);
  return value === null || value === undefined ? fallback : value;
}
