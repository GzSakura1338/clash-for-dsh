// core.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

export let NS = 'clash-proxy';

export let PANEL_ID = 'clash-proxy';

export let API_BASE = '/dsh-clash-proxy/api';

export let NARROW_WIDTH = 720;

export let STATUS_POLL_MS = 5000;

export let LOGS_POLL_MS = 3000;

export let TRAFFIC_POLL_MS = 1000;

export let CONNECTIONS_POLL_MS = 2000;

export let FOOTER_REFRESH_MS = 5000;

export let TRAFFIC_SAMPLES = 120;

export let DEFAULT_LOG_LINES = 100;

export let TEST_CHUNK_SIZE = 20;

export let NOTICE_MS = 4500;

export let FRAMEWORK_T = null;

export let LANG = 'zh';

export let MODE_VALUES = ['rule', 'global', 'direct'];

export let MODE_LABEL_KEYS = {
  rule: 'modeRuleShort',
  global: 'modeGlobalShort',
  direct: 'modeDirectShort'
};

export let LOG_LEVEL_VALUES = ['all', 'info', 'warning', 'error'];

export let LOG_LEVEL_LABEL_KEYS = {
  all: 'logLevelAll',
  info: 'logLevelInfo',
  warning: 'logLevelWarning',
  error: 'logLevelError'
};

export let LOG_LEVEL_OPTION_KEYS = {
  silent: 'logLevelOptionSilent',
  error: 'logLevelOptionError',
  warning: 'logLevelOptionWarning',
  info: 'logLevelOptionInfo',
  debug: 'logLevelOptionDebug'
};

export let SUBGROUP_TYPES = {
  Selector: true,
  Fallback: true,
  URLTest: true,
  Relay: true,
  LoadBalance: true
};

export let NAV_ITEMS = [
  { id: 'home', labelKey: 'titleHome', icon: 'home' },
  { id: 'proxies', labelKey: 'titleProxies', icon: 'proxies' },
  { id: 'subscription', labelKey: 'titleSubscription', icon: 'profiles' },
  { id: 'connections', labelKey: 'titleConnections', icon: 'connections' },
  { id: 'rules', labelKey: 'titleRules', icon: 'rules' },
  { id: 'logs', labelKey: 'titleLogs', icon: 'logs' },
  { id: 'test', labelKey: 'titleTest', icon: 'test' },
  { id: 'unlock', labelKey: 'titleUnlock', icon: 'shield' },
  { id: 'settings', labelKey: 'titleSettings', icon: 'settings' }
];

export let PAGE_META = {
  home: { titleKey: 'pageTitleHome', subtitleKey: 'subtitleHome' },
  proxies: { titleKey: 'pageTitleProxies', subtitleKey: 'subtitleProxies' },
  subscription: { titleKey: 'pageTitleSubscription', subtitleKey: 'subtitleSubscription' },
  connections: { titleKey: 'pageTitleConnections', subtitleKey: 'subtitleConnections' },
  rules: { titleKey: 'pageTitleRules', subtitleKey: 'subtitleRules' },
  logs: { titleKey: 'pageTitleLogs', subtitleKey: 'subtitleLogs' },
  test: { titleKey: 'unlockTest', subtitleKey: 'subtitleTest' },
  unlock: { titleKey: 'pageTitleUnlock', subtitleKey: 'subtitleUnlock' },
  settings: { titleKey: 'pageTitleSettings', subtitleKey: 'subtitleSettings' }
};

// ------------------------------------------------------------- react aliases

export let LANG_OPTIONS = [{ value: 'zh', label: '中' }, { value: 'en', label: 'EN' }];

export let SUB_URL_PATTERN = /^https?:\/\/\S+$/i;

export let CONFIG_MODE_OPTIONS = [
  { value: 'mihomo', labelKey: 'settingsModeMihomo' },
  { value: 'external', labelKey: 'settingsModeExternal' }
];

export let CONFIG_FAIL_OPTIONS = [
  { value: 'open', labelKey: 'failModeOpen' },
  { value: 'closed', labelKey: 'failModeClosed' }
];

export let CONFIG_LOG_LEVEL_OPTIONS = ['silent', 'error', 'warning', 'info', 'debug'].map(function (value) {
  return { value: value, labelKey: LOG_LEVEL_OPTION_KEYS[value] };
});

export let CLASH_MODE_OPTIONS = MODE_VALUES.map(function (value) {
  return { value: value, labelKey: MODE_LABEL_KEYS[value] };
});
