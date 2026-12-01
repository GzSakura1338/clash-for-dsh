// guards.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

export function toInt(value) {
  if (typeof value === 'number' && isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim() !== '') {
    var parsed = Number(value.trim());
    if (isFinite(parsed)) return Math.trunc(parsed);
  }
  return null;
}

export function toNumberOrNull(value) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    var parsed = Number(value.trim());
    if (isFinite(parsed)) return parsed;
  }
  return null;
}

export function firstString() {
  for (var index = 0; index < arguments.length; index += 1) {
    var value = nonEmptyString(arguments[index]);
    if (value) return value;
  }
  return '';
}

export function firstInt() {
  for (var index = 0; index < arguments.length; index += 1) {
    var value = toInt(arguments[index]);
    if (value !== null) return value;
  }
  return null;
}
