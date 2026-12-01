import z from '@deepseek-ai/schemastery';

export const DEFAULTS = Object.freeze({
  mode: 'mihomo',
  externalProxyUrl: '',
  profilePath: '',
  subscriptionUserAgent: '',
  mixedPort: 0,
  clashMode: 'rule',
  autoStart: true,
  failMode: 'open',
  noProxyExtra: Object.freeze([]),
  binaryVersion: 'v1.19.34',
  logLevel: 'info',
  healthIntervalMs: 60000,
  autoUpdateProfileHours: 12,
  testUrl: 'https://www.gstatic.com/generate_204',
});

export const Config = z.object({
  mode: z.union([z.const('mihomo'), z.const('external')]).default(DEFAULTS.mode),
  externalProxyUrl: z.string().default(DEFAULTS.externalProxyUrl),
  profilePath: z.string().default(DEFAULTS.profilePath),
  subscriptionUserAgent: z.string().default(DEFAULTS.subscriptionUserAgent),
  mixedPort: z.natural().max(65535).default(DEFAULTS.mixedPort),
  clashMode: z.union([z.const('rule'), z.const('global'), z.const('direct')]).default(DEFAULTS.clashMode),
  autoStart: z.boolean().default(DEFAULTS.autoStart),
  failMode: z.union([z.const('open'), z.const('closed')]).default(DEFAULTS.failMode),
  noProxyExtra: z.array(z.string()).default([]),
  binaryVersion: z.string().default(DEFAULTS.binaryVersion),
  logLevel: z.union([z.const('info'), z.const('debug')]).default(DEFAULTS.logLevel),
  healthIntervalMs: z.natural().min(1).default(DEFAULTS.healthIntervalMs),
  autoUpdateProfileHours: z.natural().default(DEFAULTS.autoUpdateProfileHours),
  testUrl: z.string().default(DEFAULTS.testUrl),
});

export const EDITABLE_FIELDS = Object.freeze([
  'mode',
  'externalProxyUrl',
  'profilePath',
  'subscriptionUserAgent',
  'mixedPort',
  'clashMode',
  'autoStart',
  'failMode',
  'noProxyExtra',
  'binaryVersion',
  'logLevel',
  'healthIntervalMs',
  'autoUpdateProfileHours',
  'testUrl',
]);
