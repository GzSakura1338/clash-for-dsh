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
const PAGE_VALUES = ['home', 'proxies', 'subscription', 'connections', 'rules', 'logs', 'test', 'unlock', 'settings'];

const ENUMS = {
  mode: MODE_VALUES,
  clashMode: CLASH_MODE_VALUES,
  failMode: FAIL_MODE_VALUES,
  logLevel: LOG_LEVEL_VALUES,
  theme: THEME_VALUES,
  language: LANGUAGE_VALUES,
  connectionsLayout: LAYOUT_VALUES,
  startPage: PAGE_VALUES,
};

function pickEnum(key, value) {
  return typeof value === 'string' && ENUMS[key].includes(value) ? value : DEFAULTS[key];
}

function pickString(key, value) {
  return typeof value === 'string' ? value.trim() : DEFAULTS[key];
}

const MAX_BACKUP_HOURS = 720;
const ACCENT_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function pickAccent(value) {
  return typeof value === 'string' && ACCENT_RE.test(value.trim()) ? value.trim().toLowerCase() : '';
}

function pickHours(value) {
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < 0) return null;
  return Math.min(Math.floor(hours), MAX_BACKUP_HOURS);
}

function pickWebdavUrl(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return '';
  return /^https?:\/\//i.test(text) ? text : DEFAULTS.webdavUrl;
}

function pickWebdavDir(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  const cleaned = text.replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned.includes('..')) return DEFAULTS.webdavDir;
  return cleaned.slice(0, 80);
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
    startPage: pickEnum('startPage', source.startPage),
    startupScript: pickString('startupScript', source.startupScript, ''),
    accentColor: pickAccent(source.accentColor),
    railCollapsed: pickBoolean(source.railCollapsed, DEFAULTS.railCollapsed),
    webdavUrl: pickWebdavUrl(source.webdavUrl),
    webdavDir: pickWebdavDir(source.webdavDir),
    autoBackupHours: pickHours(source.autoBackupHours) ?? DEFAULTS.autoBackupHours,
    healthIntervalMs: pickNumber(source.healthIntervalMs, DEFAULTS.healthIntervalMs, { min: 10000 }),
    scriptTimeoutMs: pickNumber(source.scriptTimeoutMs, DEFAULTS.scriptTimeoutMs, { min: 1, max: 10000 }),
    autoUpdateProfileHours: pickNumber(source.autoUpdateProfileHours, DEFAULTS.autoUpdateProfileHours, { min: 0 }),
    ipv6: pickBoolean(source.ipv6, DEFAULTS.ipv6),
    unifiedDelay: pickBoolean(source.unifiedDelay, DEFAULTS.unifiedDelay),
    testUrl: pickString('testUrl', source.testUrl) || DEFAULTS.testUrl,
    testSites: pickSites(source.testSites),
  };
}

const MAX_TEST_SITES = 12;

function pickSites(value) {
  if (!Array.isArray(value)) return [...DEFAULTS.testSites];
  const sites = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    const url = typeof entry.url === 'string' ? entry.url.trim() : '';
    if (!name || !/^https?:\/\//i.test(url)) continue;
    sites.push({ name: name.slice(0, 40), url });
    if (sites.length >= MAX_TEST_SITES) break;
  }
  return sites.length ? sites : [...DEFAULTS.testSites];
}

export function assertTestSites(value) {
  if (!Array.isArray(value)) throw new ClashProxyError('E_CONFIG_VALUE', 'testSites must be an array');
  if (!value.length) throw new ClashProxyError('E_CONFIG_VALUE', 'testSites must not be empty');
  if (value.length > MAX_TEST_SITES) throw new ClashProxyError('E_CONFIG_VALUE', `testSites accepts at most ${MAX_TEST_SITES} entries`);
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ClashProxyError('E_CONFIG_VALUE', 'testSites entries must be objects');
    }
    if (typeof entry.name !== 'string' || !entry.name.trim()) {
      throw new ClashProxyError('E_CONFIG_VALUE', 'testSites entries need a name');
    }
    if (typeof entry.url !== 'string' || !/^https?:\/\//i.test(entry.url.trim())) {
      throw new ClashProxyError('E_CONFIG_VALUE', 'testSites entries need an http url');
    }
  }
}

export function validatePatch(current, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new ClashProxyError('E_BAD_REQUEST', 'config patch must be an object');
  }
  const unknown = Object.keys(patch).filter((key) => !EDITABLE_FIELDS.includes(key));
  if (unknown.length) throw new ClashProxyError('E_CONFIG_FIELD', `fields are not editable: ${unknown.join(', ')}`);
  if ('testSites' in patch) assertTestSites(patch.testSites);
  if ('accentColor' in patch && typeof patch.accentColor === 'string' && patch.accentColor.trim() && !ACCENT_RE.test(patch.accentColor.trim())) {
    throw new ClashProxyError('E_CONFIG_VALUE', 'accentColor must be a hex colour');
  }
  if ('webdavUrl' in patch && typeof patch.webdavUrl === 'string' && patch.webdavUrl.trim() && !/^https?:\/\//i.test(patch.webdavUrl.trim())) {
    throw new ClashProxyError('E_CONFIG_VALUE', 'webdavUrl must be an http(s) url');
  }

  const next = normalizeConfig({ ...current, ...patch });
  for (const key of Object.keys(patch)) {
    if (key === 'profilePath' || key === 'externalProxyUrl' || key === 'testUrl' || key === 'subscriptionUserAgent' || key === 'startupScript' || key === 'accentColor' || key === 'webdavUrl' || key === 'webdavDir') {
      continue;
    }
    if (key === 'testSites') {
      const names = next.testSites.map((site) => site.name).join('|');
      if (names !== patch.testSites.map((site) => site.name.trim()).join('|')) {
        throw new ClashProxyError('E_CONFIG_VALUE', 'invalid value for testSites');
      }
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
