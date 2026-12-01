export const DEFAULT_SUBSCRIPTION_UA = 'clash.meta/v1.19.34';

export const MODE_VALUES = ['mihomo', 'external'];
export const CLASH_MODE_VALUES = ['rule', 'global', 'direct'];
export const FAIL_MODE_VALUES = ['open', 'closed'];
export const LOG_LEVEL_VALUES = ['info', 'debug'];

export const KEY_RESTART_FIELDS = Object.freeze([
  'mode',
  'externalProxyUrl',
  'profilePath',
  'mixedPort',
  'clashMode',
  'failMode',
  'noProxyExtra',
  'binaryVersion',
  'ipv6',
  'unifiedDelay',
]);
