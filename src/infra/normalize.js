import { ClashProxyError } from './errors.js';
import { expandHomePath } from './paths.js';
import { DEFAULTS, EDITABLE_FIELDS } from './config.js';
import {
  MODE_VALUES,
  CLASH_MODE_VALUES,
  FAIL_MODE_VALUES,
  LOG_LEVEL_VALUES,
} from './values.js';

const THEME_VALUES = ['auto', 'light', 'dark'];
const LANGUAGE_VALUES = ['auto', 'zh', 'en'];
const LAYOUT_VALUES = ['table', 'list'];

const ENUMS = {
  mode: MODE_VALUES,
  clashMode: CLASH_MODE_VALUES,
  failMode: FAIL_MODE_VALUES,
  logLevel: LOG_LEVEL_VALUES,
  theme: THEME_VALUES,
  language: LANGUAGE_VALUES,
  connectionsLayout: LAYOUT_VALUES,
};

function pickEnum(key, value) {
  return typeof value === 'string' && ENUMS[key].includes(value) ? value : DEFAULTS[key];
}

function pickString(key, value) {
  return typeof value === 'string' ? value.trim() : DEFAULTS[key];
}

function pickBoolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function pickNumber(value, fallback, { min = -Infinity, max = Infinity } = {}) {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function normalizeConfig(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};

  const noProxyExtra = [];
  if (Array.isArray(source.noProxyExtra)) {
    for (const item of source.noProxyExtra) {
      const value = typeof item === 'string' ? item.trim() : '';
      if (value) noProxyExtra.push(value);
    }
  } else if (typeof source.noProxyExtra === 'string') {
    for (const item of source.noProxyExtra.split(',')) {
      const value = item.trim();
      if (value) noProxyExtra.push(value);
    }
  }

  return {
    mode: pickEnum('mode', source.mode),
    externalProxyUrl: pickString('externalProxyUrl', source.externalProxyUrl),
    profilePath: pickString('profilePath', source.profilePath),
    subscriptionUserAgent: pickString('subscriptionUserAgent', source.subscriptionUserAgent),
    mixedPort: pickNumber(source.mixedPort, DEFAULTS.mixedPort, { min: 0, max: 65535 }),
    clashMode: pickEnum('clashMode', source.clashMode),
    autoStart: typeof source.autoStart === 'boolean' ? source.autoStart : DEFAULTS.autoStart,
    failMode: pickEnum('failMode', source.failMode),
    noProxyExtra,
    binaryVersion: pickString('binaryVersion', source.binaryVersion) || DEFAULTS.binaryVersion,
    logLevel: pickEnum('logLevel', source.logLevel),
    theme: pickEnum('theme', source.theme),
    language: pickEnum('language', source.language),
    connectionsLayout: pickEnum('connectionsLayout', source.connectionsLayout),
    healthIntervalMs: pickNumber(source.healthIntervalMs, DEFAULTS.healthIntervalMs, { min: 10000 }),
    autoUpdateProfileHours: pickNumber(source.autoUpdateProfileHours, DEFAULTS.autoUpdateProfileHours, { min: 0 }),
    ipv6: pickBoolean(source.ipv6, DEFAULTS.ipv6),
    unifiedDelay: pickBoolean(source.unifiedDelay, DEFAULTS.unifiedDelay),
    testUrl: pickString('testUrl', source.testUrl) || DEFAULTS.testUrl,
  };
}

export function validatePatch(current, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new ClashProxyError('E_BAD_REQUEST', 'config patch must be an object');
  }
  const unknown = Object.keys(patch).filter((key) => !EDITABLE_FIELDS.includes(key));
  if (unknown.length) throw new ClashProxyError('E_CONFIG_FIELD', `fields are not editable: ${unknown.join(', ')}`);

  const next = normalizeConfig({ ...current, ...patch });
  for (const key of Object.keys(patch)) {
    if (key === 'profilePath' || key === 'externalProxyUrl' || key === 'testUrl' || key === 'subscriptionUserAgent') {
      continue;
    }
    const wanted = patch[key];
    const got = next[key];
    const same = Array.isArray(wanted) ? next.noProxyExtra.length === wanted.filter((x) => typeof x === 'string' && x.trim()).length : wanted === got;
    if (!same) throw new ClashProxyError('E_CONFIG_VALUE', `invalid value for ${key}`);
  }
  return next;
}

export function resolveProfilePath(config, dataDir) {
  const raw = expandHomePath(config.profilePath);
  return raw || `${dataDir}/profile.yaml`;
}
