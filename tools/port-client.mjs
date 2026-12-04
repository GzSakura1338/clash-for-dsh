// Ports the legacy single-file bundle (client/legacy/client.js) into the
// module tree under client/src by mechanical slicing: every top-level unit is
// moved verbatim into the module that owns it, and cross-module references
// become explicit imports. Regenerate with `node tools/port-client.mjs`.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEGACY = path.join(ROOT, 'client', 'legacy', 'client.js');
const SRC = path.join(ROOT, 'client', 'src');

const GROUPS = {
  react: ['createElement', 'Fragment', 'useState', 'useEffect', 'useMemo', 'useRef', 'useCallback', 'useLayoutEffect'],
  core: [
    'NS', 'PANEL_ID', 'API_BASE', 'NARROW_WIDTH', 'STATUS_POLL_MS', 'LOGS_POLL_MS', 'TRAFFIC_POLL_MS',
    'CONNECTIONS_POLL_MS', 'FOOTER_REFRESH_MS', 'TRAFFIC_SAMPLES', 'DEFAULT_LOG_LINES', 'TEST_CHUNK_SIZE',
    'NOTICE_MS', 'FRAMEWORK_T', 'LANG', 'MODE_VALUES', 'MODE_LABEL_KEYS', 'LOG_LEVEL_VALUES',
    'LOG_LEVEL_LABEL_KEYS', 'LOG_LEVEL_OPTION_KEYS', 'SUBGROUP_TYPES', 'NAV_ITEMS', 'PAGE_META',
    'LANG_OPTIONS', 'SUB_URL_PATTERN', 'CONFIG_MODE_OPTIONS', 'CONFIG_FAIL_OPTIONS',
    'CONFIG_LOG_LEVEL_OPTIONS', 'CLASH_MODE_OPTIONS',
  ],
  messages: ['MESSAGES', 'messagesFor', 'makeT', 'resolveT', 'setPanelLang'],
  glyphs: ['ICON_SPECS', 'renderIconSpec', 'MATERIAL_PATHS', 'Glyph', 'NAV_PATHS', 'NavIcon', 'VergeBrandIcon', 'ClashPanelIcon', 'failedGroupIcons'],
  text: [
    'sanitizeLabel', 'plainLabel', 'formatBytes', 'formatRate', 'formatMemory', 'timestampMs', 'formatAge',
    'formatDuration', 'formatNumber', 'formatTime', 'formatUptime', 'delayTone', 'delayText',
    'formatDelayClass', 'logLevelKind', 'padClock', 'shortLogTime', 'parseLogLine',
    'RI_BASE', 'RI_LIMIT', 'isRegionalIndicator', 'isPictograph', 'codePointAt', 'fromCodePoint',
  ],
  normalize: [
    'normalizeError', 'normalizeStatus', 'normalizeSubscription', 'normalizeConfig', 'normalizeProxies',
    'normalizeRules', 'normalizeDelays', 'normalizeTestResult', 'normalizeDiagnose', 'normalizeLogs',
    'checkLabelKey', 'statusIsOn', 'stateLabelKey', 'stateTone', 'normalizeTraffic', 'destinationText',
    'normalizeConnections',
  ],
  groups: [
    'groupsByName', 'isSubGroupEntry', 'groupChildren', 'groupPlainNodes', 'nodeChips', 'minOf', 'maxOf',
    'averageOf', 'chunkList', 'includesText', 'sparklinePoints',
  ],
  guards: ['isObject', 'nonEmptyString', 'toInt', 'toNumberOrNull', 'firstString', 'firstInt'],
  transport: ['failure', 'apiRequest', 'apiGet', 'apiPost'],
  hooks: [
    'cx', 'noop', 'isThenable', 'useNarrow', 'useResource', 'useNotice', 'useStatusPolling',
    'emptyTrafficSample', 'useTraffic', 'useVisibilityPolling', 'useInterval', 'useNowStamp',
    'useHydratedRef', 'scrollToRef',
  ],
  css: ['PANEL_CSS', 'detectHostZoom', 'ensureStyles'],
  primitives: [
    'LabelText', 'Card', 'Row', 'KV', 'kValue', 'Segmented', 'Button', 'Switch', 'Input', 'Textarea',
    'Select', 'StatusDot', 'Chip', 'DelayPill', 'MonoPath', 'Loading', 'EmptyState', 'Banner',
    'CardError', 'Notice',
  ],
  charts: ['trafficSeries', 'TrafficGraph', 'TrafficReading', 'TrafficWidget'],
  'tabs/home': ['currentNodes', 'kernelActions', 'HomePage'],
  'tabs/proxies': ['groupNodeDelay', 'ProxyGroupIcon', 'ProxiesPage'],
  'tabs/profile': ['SubscriptionPage'],
  'tabs/connections': ['connectionChainText', 'ConnectionsPage', 'SearchFilter', 'filterMatcher', 'InboxState'],
  'tabs/rules': ['RulesPage'],
  'tabs/logs': ['LogsPage'],
  'tabs/test': ['TestPage'],
  'tabs/settings': ['formFromConfig', 'splitNoProxyList', 'SettingsPage'],
  panel: ['ClashProxyPage'],
  entry: ['apply'],
};

const FILE_OF = new Map();
for (const [file, names] of Object.entries(GROUPS)) {
  for (const name of names) FILE_OF.set(name, file);
}

// Strips literals and comments so brace counting and identifier scans only see code.
function strip(text, state) {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (state.block) {
      if (char === '*' && next === '/') {
        state.block = false;
        i += 1;
      }
      continue;
    }
    if (state.quote) {
      if (char === '\\') i += 1;
      else if (char === state.quote) state.quote = '';
      continue;
    }
    if (char === '/' && next === '*') {
      state.block = true;
      i += 1;
      continue;
    }
    if (char === '/' && next === '/') {
      const newline = text.indexOf('\n', i);
      if (newline === -1) break;
      i = newline;
      out += '\n';
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      state.quote = char;
      continue;
    }
    out += char;
  }
  return out;
}

function readUnits() {
  const source = fs.readFileSync(LEGACY, 'utf8');
  const lines = source.split('\n');
  const start = lines.findIndex((line) => line.includes('factory: function (require) {'));
  const end = lines.findIndex((line, index) => index > start && /^    return \{$/.test(line));

  // Top-level units sit at exactly four spaces of indentation; nested
  // declarations are deeper. Slicing at the next four-space declaration is
  // exact and needs no brace counting, which literals make unreliable here.
  const DECL = /^    (function|var|const|let|class)\s+([A-Za-z0-9_]+)/;
  const boundaries = [];
  for (let i = start + 2; i < end; i += 1) {
    const declared = DECL.exec(lines[i]);
    if (declared) boundaries.push({ index: i, kind: declared[1], name: declared[2] });
  }

  const units = [];
  for (let n = 0; n < boundaries.length; n += 1) {
    const unit = boundaries[n];
    const next = boundaries[n + 1] ? boundaries[n + 1].index : end;
    const text = lines
      .slice(unit.index, next)
      .map((line) => (line.startsWith('    ') ? line.slice(4) : line))
      .join('\n')
      .replace(/\n+$/, '');
    if (unit.name === 'React') continue;
    units.push({ kind: unit.kind, name: unit.name, text });
  }
  return units;
}

const units = readUnits();
const seen = new Set();
const missingGroup = units.filter((unit) => !FILE_OF.has(unit.name)).map((unit) => unit.name);
const duplicated = units.filter((unit) => {
  if (seen.has(unit.name)) return true;
  seen.add(unit.name);
  return false;
}).map((unit) => unit.name);
if (missingGroup.length || duplicated.length) {
  throw new Error(`grouping incomplete: ungrouped=${missingGroup.join(',')} duplicated=${duplicated.join(',')}`);
}

// Only files this script generated are removed; hand-written modules (the
// profile library and friends) live beside them and must survive a re-port.
const MANIFEST = path.join(SRC, '.generated.json');
if (fs.existsSync(MANIFEST)) {
  const previous = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  for (const file of previous) fs.rmSync(path.join(SRC, file), { force: true });
}
fs.mkdirSync(SRC, { recursive: true });

const DECL_RE = /(?:^|\n)(?:export\s+)?(?:const|let|var|function|class)\s+([A-Za-z0-9_]+)/g;

function identify(text) {
  const stripped = strip(text, { block: false, quote: '' });
  const used = new Set();
  for (const [name, file] of FILE_OF) {
    if (new RegExp(`\\b${name}\\b`).test(stripped)) used.add(name);
  }
  if (/\bReact\b/.test(stripped)) used.add('React');
  return used;
}

function withExports(unit) {
  if (unit.kind === 'function') return `export ${unit.text.replace(/^function/, 'function')}`;
  if (unit.kind === 'class') return `export ${unit.text}`;
  if (unit.kind === 'var') return unit.text.replace(/^var\s+/, 'export let ');
  return unit.text.replace(/^(const|let)\s+/, (m) => `export ${m}`);
}

const fileOrder = Object.keys(GROUPS);
const written = new Map();

for (const file of fileOrder) {
  const own = units.filter((unit) => FILE_OF.get(unit.name) === file);
  const used = new Set();
  for (const unit of own) for (const name of identify(unit.text)) if (FILE_OF.get(name) !== file) used.add(name);

  const imports = [];
  if (used.has('React')) imports.push(`import React from 'react';`);
  const wanted = new Set();
  for (const name of used) {
    const owner = FILE_OF.get(name);
    if (!owner || owner === file) continue;
    if (name === 'React') continue;
    wanted.add(owner);
  }
  for (const owner of [...wanted].sort()) {
    const names = [...used].filter((name) => FILE_OF.get(name) === owner).sort();
    const spec = relativeSpec(file, owner);
    imports.push(`import { ${names.join(', ')} } from '${spec}';`);
  }

  if (process.env.PORT_DEBUG) console.log(file, [...used].join(','));
  const body = own.map(withExports).join('\n\n');
  const header = `// ${file}.js — ported verbatim from the legacy bundle; keep the rendering\n// structure intact. Cross-module references are resolved through imports.\n`;
  const content = [header, imports.join('\n'), '', body, ''].filter((chunk) => chunk !== '').join('\n') + '\n';
  written.set(file, content);
}

function relativeSpec(from, to) {
  const fromDir = path.posix.dirname(from);
  const target = path.posix.join('', to);
  let spec = path.posix.relative(fromDir === '.' ? '' : fromDir, target);
  if (!spec.startsWith('.')) spec = `./${spec}`;
  return `${spec}.js`;
}

for (const [file, content] of written) {
  const target = path.join(SRC, `${file}.js`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

// The activation entry is generated rather than ported: it re-exports the
// plugin descriptor the host loader expects.
const entry = `// index.js — plugin entry: registers the panel in the DSH sidebar and mounts
// the console page. Generated by tools/port-client.mjs.
import { apply as activate } from './entry.js';

export const name = 'dsh-clash-proxy';
export const inject = ['slots', 'locale'];
export const apply = activate;
`;
fs.writeFileSync(path.join(SRC, 'entry.js'), written.get('entry'));
fs.writeFileSync(path.join(SRC, 'index.js'), entry);

// The subscription tab is replaced by a hand-written profile library that also
// carries the subscription source card; the ported page stays available for
// reference through its own module.
let panel = fs.readFileSync(path.join(SRC, 'panel.js'), 'utf8');
panel = panel.replace(
  "import { SubscriptionPage } from './tabs/profile.js';",
  "import { ProfileLibraryPage } from './tabs/profile-library.js';",
);
panel = panel.replace('createElement(SubscriptionPage, pageProps)', 'createElement(ProfileLibraryPage, pageProps)');

// The unlock tab is hand-written too; the ported bundle has no such page.
panel = panel.replace(
  "import { ProfileLibraryPage } from './tabs/profile-library.js';",
  "import { ProfileLibraryPage } from './tabs/profile-library.js';\nimport { UnlockPage } from './tabs/unlock.js';",
);
panel = panel.replace(
  "else if (page === 'settings') pageNode = createElement(SettingsPage, pageProps);",
  "else if (page === 'settings') pageNode = createElement(SettingsPage, pageProps);\n  else if (page === 'unlock') pageNode = createElement(UnlockPage, pageProps);",
);
panel = panel.replace(
  "  var [page, setPage] = useState('home');",
  "  var [page, setPage] = useState(props.initialPage || 'home');",
);
fs.writeFileSync(path.join(SRC, 'panel.js'), panel);

// Appearance (language, theme) is persisted in the plugin config so a reload
// keeps the choice, like Verge keeps it in verge.yaml.
let appearancePanel = fs.readFileSync(path.join(SRC, 'panel.js'), 'utf8');
appearancePanel = appearancePanel.replace(
  "    setTheme(value);\n    try { localStorage.setItem('clash-proxy-theme', value); } catch (error) {}",
  "    setTheme(value);\n    try { localStorage.setItem('clash-proxy-theme', value); } catch (error) {}\n    saveAppearance({ theme: value === 'system' ? 'auto' : value });",
);
appearancePanel = appearancePanel.replace(
  "  function changeLang(next) {",
  `  function saveAppearance(patch) {
    apiPost('/config', patch).then(function () {}).catch(function () {});
  }
  function changeLang(next) {`,
);
appearancePanel = appearancePanel.replace(
  "    setLang(next);\n    setPanelLang(next);",
  "    setLang(next);\n    setPanelLang(next);\n    saveAppearance({ language: next });",
);
appearancePanel = appearancePanel.replace(
  "  useEffect(function () {\n    setPanelLang(lang);\n  }, [lang]);",
  `  useEffect(function () {
    setPanelLang(lang);
  }, [lang]);

  useEffect(function () {
    apiGet('/config').then(function (result) {
      if (!result || !result.ok || !result.data) return;
      var config = result.data;
      if (config.language === 'zh' || config.language === 'en') setLang(config.language);
      if (config.theme === 'light' || config.theme === 'dark') setTheme(config.theme);
      else if (config.theme === 'auto') setTheme('system');
    }).catch(function () {});
  }, []);`,
);
fs.writeFileSync(path.join(SRC, 'panel.js'), appearancePanel);

// The proxies page gains the Verge header that summarises the selected node of
// every selector or auto group.
const proxiesHeadPath = path.join(SRC, 'tabs/proxies.js');
let proxiesHead = fs.readFileSync(proxiesHeadPath, 'utf8');
proxiesHead = proxiesHead.replace(
  "import { apiGet, apiPost } from '../transport.js';",
  "import { apiGet, apiPost } from '../transport.js';\nimport { ProxyHead } from './proxy-head.js';",
);
proxiesHead = proxiesHead.replace(
  "  return createElement(Fragment, null,\n    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),",
  "  return createElement(Fragment, null,\n    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),\n    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),",
);
fs.writeFileSync(proxiesHeadPath, proxiesHead);

// Per group "hide unavailable nodes", mirroring Verge's hideUnavailableProxies.
let proxiesHide = fs.readFileSync(proxiesHeadPath, 'utf8');
proxiesHide = proxiesHide.replace(
  "var [sortGroups, setSortGroups] = useState({});",
  "var [sortGroups, setSortGroups] = useState({});\n  var [hideUnavailable, setHideUnavailable] = useState({});",
);
proxiesHide = proxiesHide.replace(
  "    var busy = !!testing[group.name];",
  `    if (hideUnavailable[group.name]) {
      nodes = nodes.filter(function (node) { return (groupNodeDelay(overlay, group.name, node) || 0) > 0; });
    }
    var busy = !!testing[group.name];`,
);
proxiesHide = proxiesHide.replace(
  "          createElement(Button, { icon: 'broadcast', iconOnly: true, label: 'UDP', disabled: true }),",
  `          createElement(Button, { icon: 'eyeOff', iconOnly: true, label: t('hideUnavailable'),
            onClick: function () {
              setHideUnavailable(Object.assign({}, hideUnavailable, { [group.name]: !hideUnavailable[group.name] }));
              if (!expanded) toggleGroup(group.name);
            } }),
          createElement(Button, { icon: 'broadcast', iconOnly: true, label: 'UDP', disabled: true }),`,
);
proxiesHide = proxiesHide.replace(
  "          createElement('span', { className: 'clash-proxy-group-badge' }, String(nodeCount)),",
  "          createElement('span', { className: 'clash-proxy-group-badge' }, nodes.length === nodeCount ? String(nodeCount) : nodes.length + ' / ' + nodeCount),",
);
fs.writeFileSync(proxiesHeadPath, proxiesHide);

let hideGlyphs = fs.readFileSync(path.join(SRC, 'glyphs.js'), 'utf8');
hideGlyphs = hideGlyphs.replace(
  "  eye: [",
  `  eyeOff: ['M12 5c-7.35 0-10 7-10 7.0 2.73 4.39 4.92 6.5 7 7.94l1.44 1.44 9.62 9.62 1.27-1.27-2.6-2.6C21.27 15.89 22 12 22 12c-1.44-3.5-4.9-7-10-7m0 2c3.79 0 7.17 2.13 8.82 5.5-.65 1.32-1.5 2.44-2.5 3.36l-1.5-1.5c1.09-.9 1.9-2.05 2.28-3.36-.9-1.79-2.43-3.3-4.33-4.1l-1.4 1.41c-.5-.2-1.05-.31-1.62-.31m-2.61 1.05C7.9 6.1 6.28 7.6 5.32 9.5c.66 1.31 1.5 2.44 2.5 3.36l1.5-1.5c-1.09-.9-1.9-2.05-2.28-3.36C9 7.53 10.5 6 12 6'],
  eye: [`,
);
fs.writeFileSync(path.join(SRC, 'glyphs.js'), hideGlyphs);

let hideMessages = fs.readFileSync(path.join(SRC, 'messages.js'), 'utf8');
hideMessages = hideMessages.replace('    "groupCollapse": "收起",', '    "groupCollapse": "收起",\n    "hideUnavailable": "隐藏不可用节点",');
hideMessages = hideMessages.replace('    "groupCollapse": "Collapse",', '    "groupCollapse": "Collapse",\n    "hideUnavailable": "Hide unavailable",');
fs.writeFileSync(path.join(SRC, 'messages.js'), hideMessages);

// The external controller and web UI buttons copy the loopback endpoints
// instead of being decorative no-ops.
let settingsActions = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
settingsActions = settingsActions.replace(
  "          createElement(Row, { key: 'external', settings: true, label: t('externalController'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: function () {} }) }),",
  `          createElement(Row, { key: 'external', settings: true, label: t('externalController'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: props.status && props.status.controllerPort ? 'http://127.0.0.1:' + props.status.controllerPort : t('configure'), onClick: function () { copyEndpoint(props, t, props.status && props.status.controllerPort, props.lang); } }) }),`,
);
settingsActions = settingsActions.replace(
  "          createElement(Row, { key: 'webui', settings: true, label: t('webInterface'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: function () {} }) }),",
  `          createElement(Row, { key: 'webui', settings: true, label: t('webInterface'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: 'http://127.0.0.1:' + ((props.status && props.status.mixedPort) || 0), onClick: function () { copyEndpoint(props, t, (props.status && props.status.mixedPort) || 0, props.lang); } }) }),`,
);
settingsActions = settingsActions.replace(
  "export function SettingsPage(props) {",
  `export function copyEndpoint(props, t, port, lang) {
  var url = port ? 'http://127.0.0.1:' + port : '';
  if (!url) { if (props.notice) props.notice('warning', lang === 'zh' ? '端口尚未分配' : 'port not assigned'); return; }
  var label = lang === 'zh' ? '已复制 ' + url : 'copied ' + url;
  try {
    if (navigator && navigator.clipboard) navigator.clipboard.writeText(url);
  } catch (error) {}
  if (props.notice) props.notice('success', label);
}

export function SettingsPage(props) {`,
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), settingsActions);

let copyGlyphs = fs.readFileSync(path.join(SRC, 'glyphs.js'), 'utf8');
copyGlyphs = copyGlyphs.replace(
  "  eyeOff: [",
  "  copy: ['M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2m0 16H8V7h11z'],\n  eyeOff: [",
);
fs.writeFileSync(path.join(SRC, 'glyphs.js'), copyGlyphs);

// Directories and the backup entry get real actions: copy the resolved path or
// jump to the profile library where export/import lives.
let dirActions = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
dirActions = dirActions.replace(
  "export function copyEndpoint(props, t, port, lang) {",
  `export function copyPath(props, config, kind, t) {
  var dir = '';
  if (config) {
    if (kind === 'config') dir = config.dataDir || '';
    else if (kind === 'logs') dir = (config.dataDir || '') + '/logs';
    else if (kind === 'core') dir = (config.dataDir || '') + '/../cache/clash-proxy';
  }
  if (!dir) { if (props.notice) props.notice('warning', t('configure')); return; }
  try {
    if (navigator && navigator.clipboard) navigator.clipboard.writeText(dir);
  } catch (error) {}
  if (props.notice) props.notice('success', dir);
}

export function copyEndpoint(props, t, port, lang) {`,
);
dirActions = dirActions.replace(
  "createElement(Row, { key: 'backup', settings: true, label: t('backupSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) }),",
  "createElement(Row, { key: 'backup', settings: true, label: t('backupSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('open'), onClick: function () { if (props.navigate) props.navigate('subscription'); } }) }),",
);
dirActions = dirActions.replace(
  "createElement(Row, { key: 'configDir', settings: true, label: t('configDirectory'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),",
  "createElement(Row, { key: 'configDir', settings: true, label: t('configDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'config', t); } }) }),",
);
dirActions = dirActions.replace(
  "createElement(Row, { key: 'coreDir', settings: true, label: t('coreDirectory'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),",
  "createElement(Row, { key: 'coreDir', settings: true, label: t('coreDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'core', t); } }) }),",
);
dirActions = dirActions.replace(
  "createElement(Row, { key: 'logsDir', settings: true, label: t('logsDirectory'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),",
  "createElement(Row, { key: 'logsDir', settings: true, label: t('logsDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'logs', t); } }) }),",
);
dirActions = dirActions.replace(
  "createElement(Row, { key: 'updates', settings: true, label: t('checkUpdates'), control: createElement(Button, { variant: 'ghost', label: t('check'), onClick: noop }) }),",
  `createElement(Row, { key: 'updates', settings: true, label: t('checkUpdates'), control: createElement(Button, {
            variant: 'ghost',
            label: coreBehind ? t('coreAvailable') : t('coreLatest'),
            onClick: function () {
              if (!coreBehind) { if (props.refresh) props.refresh(); if (props.notice) props.notice('info', t('coreLatest')); return; }
              apiPost('/core/update', {}).then(function (result) {
                if (result && result.ok) { if (props.notice) props.notice('success', t('coreAvailable')); if (props.refresh) props.refresh(); }
                else if (props.notice) props.notice('error', t('coreUpdateFailed'));
              });
            }
          }) }),`,
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), dirActions);

let coreVersionRow = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
coreVersionRow = coreVersionRow.replace(
  "  var trafficResource = useResource(useCallback(function () {",
  "  var coreBehind = Boolean(props.status && props.status.kernelVersion && resource.data && resource.data.binaryVersion && props.status.kernelVersion !== resource.data.binaryVersion);\n\n  var trafficResource = useResource(useCallback(function () {",
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), coreVersionRow);

let coreMessages = fs.readFileSync(path.join(SRC, 'messages.js'), 'utf8');
coreMessages = coreMessages.replace('    "checkUpdates": "检查更新",', '    "checkUpdates": "检查更新",\n    "coreLatest": "已是最新",\n    "coreAvailable": "有新版本可下载",\n    "coreUpdateFailed": "内核更新失败",');
coreMessages = coreMessages.replace('    "checkUpdates": "Check for updates",', '    "checkUpdates": "Check for updates",\n    "coreLatest": "Up to date",\n    "coreAvailable": "Update available",\n    "coreUpdateFailed": "core update failed",');
fs.writeFileSync(path.join(SRC, 'messages.js'), coreMessages);

// Reads-only switches must say why they are disabled instead of looking broken.
let disabledNotes = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
disabledNotes = disabledNotes.replace(
  "  function readonlySwitch(labelKey) {\n    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey),\n      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey) }) });\n  }",
  `  function readonlySwitch(labelKey) {
    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: t('notSupportedHere'),
      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey), title: t('notSupportedHere') }) });
  }`,
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), disabledNotes);

let notesMessages = fs.readFileSync(path.join(SRC, 'messages.js'), 'utf8');
notesMessages = notesMessages.replace('    "hideUnavailable": "隐藏不可用节点",', '    "hideUnavailable": "隐藏不可用节点",\n    "notSupportedHere": "当前容器内不可用（无系统代理/ TUN 权限）",');
notesMessages = notesMessages.replace('    "hideUnavailable": "Hide unavailable",', '    "hideUnavailable": "Hide unavailable",\n    "notSupportedHere": "unsupported in this container (no system proxy / TUN rights)",');
fs.writeFileSync(path.join(SRC, 'messages.js'), notesMessages);

// Connections gain Verge's multi-select: a checkbox on every row, a select all
// box in the header and a toolbar action that closes the checked entries.
const connPath = path.join(SRC, 'tabs/connections.js');
let conn = fs.readFileSync(connPath, 'utf8');
conn = conn.replace(
  "var [selectedId, setSelectedId] = useState(null);",
  "var [selectedId, setSelectedId] = useState(null);\n  var [checked, setChecked] = useState({});\n  var [closingBatch, setClosingBatch] = useState(false);",
);
conn = conn.replace(
  "  function closeOne(id, event) {",
  `  var checkedIds = Object.keys(checked).filter(function (id) { return checked[id]; });
  function toggleChecked(id, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    if (!id) return;
    setChecked(function (previous) {
      var next = Object.assign({}, previous);
      if (next[id]) delete next[id]; else next[id] = true;
      return next;
    });
  }
  function toggleAllChecked() {
    if (checkedIds.length) { setChecked({}); return; }
    var next = {};
    visible.forEach(function (entry) { if (entry.id) next[entry.id] = true; });
    setChecked(next);
  }
  function closeChecked() {
    if (!checkedIds.length || closingBatch) return;
    setClosingBatch(true);
    setActionError(null);
    apiPost('/connections/close', { ids: checkedIds }).then(function (result) {
      setClosingBatch(false);
      if (result && result.ok) {
        setChecked({});
        props.notice('success', t('connCloseDone'));
        resource.reload();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }
  function closeOne(id, event) {`,
);
conn = conn.replace(
  "        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags })",
  `        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),
        createElement(Button, {
          small: true,
          icon: 'close',
          variant: checkedIds.length ? 'danger' : undefined,
          disabled: !checkedIds.length,
          busy: closingBatch,
          label: t('connCloseSelected') + (checkedIds.length ? ' (' + checkedIds.length + ')' : ''),
          onClick: closeChecked
        })`,
);
conn = conn.replace(
  "              createElement('th', null, t('connHost')),",
  "              createElement('th', { className: 'clash-proxy-is-check' },\n                createElement('input', {\n                  type: 'checkbox',\n                  checked: checkedIds.length > 0,\n                  onChange: toggleAllChecked,\n                  ariaLabel: t('connSelectAll')\n                })\n              ),\n              createElement('th', null, t('connHost')),",
);
conn = conn.replace(
  "                createElement('td', { className: 'clash-proxy-conn-host' },",
  "                createElement('td', { className: 'clash-proxy-is-check' },\n                  createElement('input', {\n                    type: 'checkbox',\n                    checked: Boolean(checked[entry.id]),\n                    'data-clash-check': String(entry.id || ''),\n                    onClick: function (event) { toggleChecked(entry.id, event); },\n                    onChange: function () {}\n                  })\n                ),\n                createElement('td', { className: 'clash-proxy-conn-host' },",
);
fs.writeFileSync(connPath, conn);

// Verge lets the connection list render as a compact list instead of a table;
// the layout choice lives next to the order selector.
let connLayout = fs.readFileSync(path.join(SRC, 'tabs/connections.js'), 'utf8');
connLayout = connLayout.replace(
  "var [checked, setChecked] = useState({});",
  "var [checked, setChecked] = useState({});\n  var [layout, setLayout] = useState('table');",
);
connLayout = connLayout.replace(
  "        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),",
  `        createElement(Segmented, {
          value: layout,
          options: [
            { value: 'table', label: t('connLayoutTable') },
            { value: 'list', label: t('connLayoutList') }
          ],
          onChange: setLayout
        }),
        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),`,
);
connLayout = connLayout.replace(
  "      createElement('div', { className: 'clash-proxy-table-wrap' },",
  `      layout === 'list' ? createElement('div', { className: 'clash-proxy-conn-list' },
        visible.map(function (entry) {
          return createElement('div', {
            key: 'list-' + (entry.id || entry.host + ':' + entry.start),
            className: 'clash-proxy-conn-row' + (checked[entry.id] ? ' is-checked' : ''),
            'data-clash-conn': String(entry.id || ''),
            onClick: function () { selectRow(entry.id); }
          },
            createElement('input', {
              type: 'checkbox',
              checked: Boolean(checked[entry.id]),
              'data-clash-check': String(entry.id || ''),
              onClick: function (event) { toggleChecked(entry.id, event); },
              onChange: function () {}
            }),
            createElement('div', { className: 'clash-proxy-conn-main' },
              createElement(LabelText, { value: destinationText(entry) || t('noneDash') }),
              createElement('span', { className: 'clash-proxy-conn-rule' }, entry.rule ? plainLabel(entry.rule) : t('noneDash'))
            ),
            createElement('div', { className: 'clash-proxy-conn-speeds' },
              createElement('span', null, formatBytes(entry.upload) || t('noneDash')),
              createElement('span', null, formatBytes(entry.download) || t('noneDash'))
            ),
            createElement(Button, {
              small: true,
              variant: 'ghost',
              icon: 'close',
              busy: closingId === entry.id,
              label: t('connClose'),
              onClick: function (event) { closeOne(entry.id, event); }
            })
          );
        })
      ) :
      createElement('div', { className: 'clash-proxy-table-wrap' },`,
);
fs.writeFileSync(path.join(SRC, 'tabs/connections.js'), connLayout);

let layoutMessages = fs.readFileSync(path.join(SRC, 'messages.js'), 'utf8');
layoutMessages = layoutMessages.replace(
  '    "connSelectAll": "全选",',
  '    "connSelectAll": "全选",\n    "connLayoutTable": "列表",\n    "connLayoutList": "卡片",',
);
layoutMessages = layoutMessages.replace(
  '    "connSelectAll": "Select all",',
  '    "connSelectAll": "Select all",\n    "connLayoutTable": "Table",\n    "connLayoutList": "List",',
);
fs.writeFileSync(path.join(SRC, 'messages.js'), layoutMessages);

let layoutCss = fs.readFileSync(path.join(SRC, 'css.js'), 'utf8');
layoutCss = layoutCss.replace(
  "  '.clash-proxy-is-check input{accent-color:var(--primary-main,#5b5c9d);cursor:pointer;}',",
  "  '.clash-proxy-is-check input{accent-color:var(--primary-main,#5b5c9d);cursor:pointer;}',\n  '.clash-proxy-conn-list{display:flex;flex-direction:column;gap:6px;padding:8px 0;}',\n  '.clash-proxy-conn-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-surface-2);font-size:12px;}',\n  '.clash-proxy-conn-row.is-checked{border-color:var(--primary-main,#5b5c9d);}',\n  '.clash-proxy-conn-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}',\n  '.clash-proxy-conn-speeds{display:flex;gap:10px;font-family:var(--clash-mono);font-size:11px;color:var(--clash-text-2);}',",
);
fs.writeFileSync(path.join(SRC, 'css.js'), layoutCss);

// Connection multi-select needs its own labels and a checkbox column width.
let connMessages = fs.readFileSync(path.join(SRC, 'messages.js'), 'utf8');
connMessages = connMessages.replace('    "connClose": "关闭",', '    "connClose": "关闭",\n    "connCloseSelected": "关闭选中", "connTabActive": "活动中", "connTabClosed": "已关闭", "connClearClosed": "清空已关闭",\n    "connSelectAll": "全选",');
connMessages = connMessages.replace('    "connClose": "Close",', '    "connClose": "Close",\n    "connCloseSelected": "Close selected", "connTabActive": "Active", "connTabClosed": "Closed", "connClearClosed": "Clear closed",\n    "connSelectAll": "Select all",');
fs.writeFileSync(path.join(SRC, 'messages.js'), connMessages);

let connCss = fs.readFileSync(path.join(SRC, 'css.js'), 'utf8');
connCss = connCss.replace(
  "  '.clash-proxy-conn-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end;}',",
  "  '.clash-proxy-conn-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end;}',\n  '.clash-proxy-is-check{width:28px;text-align:center;}',\n  '.clash-proxy-is-check input{accent-color:var(--primary-main,#5b5c9d);cursor:pointer;}',",
);
fs.writeFileSync(path.join(SRC, 'css.js'), connCss);

// Rules page: Clash Verge lists rule providers above the rule table so a stale
// provider can be refreshed in place.
const rulesPath = path.join(SRC, 'tabs/rules.js');
let rules = fs.readFileSync(rulesPath, 'utf8');
rules = rules.replace(
  "import { apiGet } from '../transport.js';",
  "import { apiGet } from '../transport.js';\nimport { RuleProvidersCard } from './rule-providers.js';",
);
rules = rules.replace(
  "  return createElement(Card, { flush: true, className: 'clash-proxy-rules-card' },",
  "  return [\n    createElement(RuleProvidersCard, { key: 'providers', t: t, lang: props.lang, refreshToken: props.refreshToken }),\n    createElement(Card, { key: 'rules', flush: true, className: 'clash-proxy-rules-card' },",
);
rules = rules.replace(
  "      : null\n  );\n}\n\n// ------------------------------------------------------------- logs page",
  "      : null\n  )];\n}\n\n// ------------------------------------------------------------- logs page",
);

fs.writeFileSync(rulesPath, rules);

// Rules page: filter the table by rule type, like Clash Verge's type selector.
rules = rules.replace(
  "import { Card } from '../primitives.js';",
  "import { Card, Select } from '../primitives.js';\nimport { effectiveFilter } from '../lib/ordering.js';",
);
rules = rules.replace(
  "  var [query, setQuery] = useState('');",
  "  var [query, setQuery] = useState('');\n  var [typeFilter, setTypeFilter] = useState('');",
);
rules = rules.replace(
  "  var filtered = rules.filter(function (rule) { return matches(rule.type) || matches(rule.payload) || matches(rule.proxy); });",
  "  var types = [];\n  rules.forEach(function (rule) { if (rule.type && types.indexOf(rule.type) < 0) types.push(rule.type); });\n  types.sort();\n  var activeType = effectiveFilter(types, typeFilter);\n  var filtered = rules.filter(function (rule) { return (!activeType || rule.type === activeType) && (matches(rule.type) || matches(rule.payload) || matches(rule.proxy)); });",
);
rules = rules.replace(
  "      createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags })",
  "      createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),\n      createElement(Select, { value: typeFilter, ariaLabel: t('ruleTypeFilter'),\n        options: [{ value: '', label: t('ruleTypeAll') }].concat(types.map(function (type) { return { value: type, label: plainLabel(type) }; })),\n        onChange: function (event) { setTypeFilter(event.target.value); } })",
);
fs.writeFileSync(rulesPath, rules);

// Rule type filter copy.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('ruleTypeFilter')) {
    text = text.replace('"clearLogs": "清除",',
      '"clearLogs": "清除",\n    "ruleTypeFilter": "规则类型",\n    "ruleTypeAll": "全部类型",');
    text = text.replace('"clearLogs": "Clear",',
      '"clearLogs": "Clear",\n    "ruleTypeFilter": "Rule type",\n    "ruleTypeAll": "All types",');
  }
  fs.writeFileSync(file, text);
}

// Settings page: the core row shows the installed binary and can fetch the
// configured version instead of printing a dash.
const settingsRowsPath = path.join(SRC, 'tabs/settings.js');
let settingsRows = fs.readFileSync(settingsRowsPath, 'utf8');
settingsRows = settingsRows.replace(
  "          createElement(Row, { key: 'core', settings: true, label: t('clashCore'), control: createElement('span', { className: 'clash-proxy-settings-value' }, '-') }),",
  "          createElement(CoreRow, { key: 'core', t: t, lang: props.lang, status: props.status, refresh: props.refresh }),",
);
settingsRows = settingsRows.replace(
  "import { formatMemory, formatTime, plainLabel } from '../text.js';",
  "import { CoreRow } from './core-row.js';\nimport { formatMemory, formatTime, plainLabel } from '../text.js';",
);
settingsRows = settingsRows.replace(
  "var [busy, setBusy] = useState('');",
  "var [busy, setBusy] = useState('');",
);
fs.writeFileSync(settingsRowsPath, settingsRows);

// Settings page: the test site list is editable, so the home test card is not
// stuck with the four built-in hosts.
settingsRows = settingsRows.replace(
  "    testUrl: config.testUrl || '',",
  "    testUrl: config.testUrl || '',\n    testSites: (config.testSites || []).map(function (site) { return { name: site.name, url: site.url }; }),",
);
settingsRows = settingsRows.replace(
  "    add('testUrl', form.testUrl.trim());",
  "    add('testUrl', form.testUrl.trim());\n    if (JSON.stringify(base.testSites) !== JSON.stringify(form.testSites)) payload.testSites = form.testSites;",
);
settingsRows = settingsRows.replace(
  "    var testUrlValue = String(form.testUrl).trim();",
  "    (form.testSites || []).forEach(function (site) {\n      if (!String(site.name || '').trim()) problems.push(t('testSiteNameInvalid'));\n      else if (!/^https?:\\/\\//i.test(String(site.url || '').trim())) problems.push(t('testSiteUrlInvalid'));\n    });\n    var testUrlValue = String(form.testUrl).trim();",
);
settingsRows = settingsRows.replace(
  "          textRow('mixedPort', 'fieldMixedPort', null, true),",
  "          textRow('mixedPort', 'fieldMixedPort', null, true),\n          textRow('testUrl', 'fieldTestUrl', 'fieldTestUrlHint', true),\n          createElement(Row, { key: 'testSites', settings: true, label: t('fieldTestSites'), hint: t('fieldTestSitesHint'), control: createElement(TestSitesEditor, { t: t, sites: form.testSites || [], disabled: !!busy, onChange: function (next) { updateField('testSites', next); } }) }),",
);
settingsRows = settingsRows.replace(
  "import { CoreRow } from './core-row.js';",
  "import { CoreRow } from './core-row.js';\nimport { TestSitesEditor } from './test-sites-editor.js';",
);
fs.writeFileSync(settingsRowsPath, settingsRows);

// Nav entry, page meta, dictionary keys and the shield glyph.
const corePath = path.join(SRC, 'core.js');
let core = fs.readFileSync(corePath, 'utf8');
core = core.replace(
  "  { id: 'settings', labelKey: 'titleSettings', icon: 'settings' }",
  "  { id: 'unlock', labelKey: 'titleUnlock', icon: 'shield' },\n  { id: 'settings', labelKey: 'titleSettings', icon: 'settings' }",
);
core = core.replace(
  "  settings: { titleKey: 'pageTitleSettings', subtitleKey: 'subtitleSettings' }",
  "  unlock: { titleKey: 'pageTitleUnlock', subtitleKey: 'subtitleUnlock' },\n  settings: { titleKey: 'pageTitleSettings', subtitleKey: 'subtitleSettings' }",
);
fs.writeFileSync(corePath, core);

const messagesPath = path.join(SRC, 'messages.js');
let messages = fs.readFileSync(messagesPath, 'utf8');
messages = messages.replace('"websiteTests": "网站测试",',
  '"websiteTests": "网站测试",\n    "fieldTestUrl": "测试地址",\n    "fieldTestUrlHint": "延迟测试使用的 URL，留空则用默认 generate_204",\n    "fieldTestSites": "测速站点",\n    "fieldTestSitesHint": "首页网站测试卡里列出的站点",\n    "testSiteName": "站点名称",\n    "testSiteUrl": "站点地址",\n    "addSite": "添加站点",\n    "remove": "删除",\n    "testSiteNameInvalid": "站点名称不能为空",\n    "testSiteUrlInvalid": "站点地址必须是 http(s) URL",');
messages = messages.replace('"websiteTests": "Website tests",',
  '"websiteTests": "Website tests",\n    "fieldTestUrl": "Test URL",\n    "fieldTestUrlHint": "URL used for the latency probe; empty falls back to generate_204",\n    "fieldTestSites": "Test sites",\n    "fieldTestSitesHint": "Hosts listed on the home test card",\n    "testSiteName": "Site name",\n    "testSiteUrl": "Site address",\n    "addSite": "Add site",\n    "remove": "Remove",\n    "testSiteNameInvalid": "a site needs a name",\n    "testSiteUrlInvalid": "a site address must be an http(s) url",');
messages = messages.replace('"pageTitleSettings": "设置",',
  '"pageTitleSettings": "设置",\n    "pageTitleUnlock": "媒体解锁",\n    "titleUnlock": "解锁",\n    "subtitleUnlock": "流媒体与 AI 服务在当前节点下的可见地区",');
messages = messages.replace('"pageTitleSettings": "Settings",',
  '"pageTitleSettings": "Settings",\n    "pageTitleUnlock": "Media unlock",\n    "titleUnlock": "Unlock",\n    "subtitleUnlock": "Where streaming and AI services are reachable from the active node",');
fs.writeFileSync(messagesPath, messages);

const glyphPath = path.join(SRC, 'glyphs.js');
let glyphs = fs.readFileSync(glyphPath, 'utf8');
glyphs = glyphs.replace("  settings: ['", "  shield: ['M12 1 3 5v6c0 5.55 3.84 10.74 9 12 9-6.16 1.26-9 6.45-9 12zm0 19c-2.76 0-5-2.24-5-5V6.65c1.44 1.06 3.14 1.72 5 1.8 1.86-.08 3.56-.74 5-1.8V15c0 2.76-2.24 5-5 5z'][0],\n  settings: ['");
fs.writeFileSync(glyphPath, glyphs);


// Logs page: Clash Verge can dump the buffered log view to a file.
const logsPath = path.join(SRC, 'tabs/logs.js');
let logs = fs.readFileSync(logsPath, 'utf8');
logs = logs.replace(
  "import { Button, Card, Select } from '../primitives.js';",
  "import { Button, Card, Select } from '../primitives.js';\nimport { exportText } from '../lib/download.js';",
);
logs = logs.replace(
  "      createElement(Button, { variant: 'primary', label: t('clearLogs'), onClick: function () { setCleared(lines); } })",
  `      createElement(Button, { iconOnly: true, icon: 'download', label: t('exportLogs'),
        onClick: function () { exportText(visible.map(function (entry) { return entry.raw || entry.message; }).join('\\n'), 'clash-for-dsh-logs', 'log'); } }),
      createElement(Button, { variant: 'primary', label: t('clearLogs'), onClick: function () { setCleared(lines); } })`,
);
fs.writeFileSync(logsPath, logs);

let logMessages = fs.readFileSync(messagesPath, 'utf8');
logMessages = logMessages.replace('    "clearLogs": "清除",', '    "clearLogs": "清除",\n    "exportLogs": "导出日志",');
logMessages = logMessages.replace('    "clearLogs": "Clear",', '    "clearLogs": "Clear",\n    "exportLogs": "Export logs",');
fs.writeFileSync(messagesPath, logMessages);

// The ported home card left the usage numbers as placeholders; the status
// reply already carries the subscription counters.
const homePath = path.join(SRC, 'tabs/home.js');
let home = fs.readFileSync(homePath, 'utf8');
home = home.replace(
  " var subscription = status && status.subscription;",
  " var subscription = status && status.subscription;\n  var subExtra = (subscription && subscription.extra) || {};\n  var subUsed = (subExtra.upload || 0) + (subExtra.download || 0);\n  var subTotal = subExtra.total || 0;\n  var subUsage = formatBytes(subUsed) + ' / ' + (subTotal ? formatBytes(subTotal) : '\\u2014');\n  var subPercent = subTotal ? Math.min(100, Math.round((subUsed * 100) / subTotal)) : 0;",
);
home = home.replace(
  "t('profileUsage') + ': ' + (formatBytes((traffic.upTotal || 0) + (traffic.downTotal || 0)) || '0.00B') + ' / 0.00B'",
  "t('profileUsage') + ': ' + subUsage",
);
home = home.replace("createElement('small', { className: 'clash-proxy-profile-percent' }, '0%')",
  "createElement('small', { className: 'clash-proxy-profile-percent' }, String(subPercent) + '%')");
home = home.replace("createElement('div', { className: 'clash-proxy-profile-progress', title: t('subUsageNote') })",
  "createElement('div', { className: 'clash-proxy-profile-progress', title: t('subUsageNote') }, createElement('div', { className: 'clash-proxy-profile-progress-fill', style: { width: String(subPercent) + '%' } }))");
fs.writeFileSync(homePath, home);

messages = fs.readFileSync(messagesPath, 'utf8');
messages = messages.replace('"ipInfo": "IP 信息",',
  '"ipInfo": "IP 信息",\n    "ipAddress": "出口 IP",\n    "ipCountry": "国家/地区",\n    "ipColo": "接入点",\n    "ipWarp": "WARP",\n    "disabled": "未启用",');
messages = messages.replace('"ipInfo": "IP information",',
  '"ipInfo": "IP information",\n    "ipAddress": "Exit IP",\n    "ipCountry": "Country",\n    "ipColo": "Colo",\n    "ipWarp": "WARP",\n    "disabled": "disabled",');
fs.writeFileSync(messagesPath, messages);

home = fs.readFileSync(homePath, 'utf8');
home = home.replace(
  "createElement(KV, { k: t('fieldFailMode')",
  `createElement(KV, { k: t('fieldEgress'), v: status ? (status.egressDrift ? t('egressDrift') : status.policyInstalled ? t('egressAligned') : t('disabled')) : t('noneDash'), kvTitle: status && status.egressDetail ? status.egressDetail : undefined }),
        createElement(KV, { k: t('fieldFailMode')`,
);
fs.writeFileSync(homePath, home);

let egressMessages = fs.readFileSync(messagesPath, 'utf8');
egressMessages = egressMessages.replace('    "fieldFailMode": "故障模式",',
  '    "fieldFailMode": "故障模式",\n    "fieldEgress": "出口策略",\n    "egressAligned": "已安装",\n    "egressDrift": "已漂移",');
egressMessages = egressMessages.replace('    "fieldFailMode": "Fail mode",',
  '    "fieldFailMode": "Fail mode",\n    "fieldEgress": "Egress policy",\n    "egressAligned": "installed",\n    "egressDrift": "drifted",');
fs.writeFileSync(messagesPath, egressMessages);

home = fs.readFileSync(homePath, 'utf8');
home = home.replace("import { InboxState }", "import { IpCard } from './net-card.js';\nimport { InboxState }");
home = home.replace(
  "createElement(Card, { title: t('ipInfo'), icon: 'pin' },\n        createElement(InboxState, { text: t('emptyInbox') })\n      ),",
  "createElement(IpCard, { t: t, refreshToken: props.refreshToken }),",
);
fs.writeFileSync(homePath, home);

// Connections page: Clash Verge sorts by start time or by current speed and
// filters by transport, so the ported toolbar gains both controls.
const connectionsPath = path.join(SRC, 'tabs/connections.js');
let connections = fs.readFileSync(connectionsPath, 'utf8');
connections = connections.replace(
  "  var [query, setQuery] = useState('');",
  "  var [query, setQuery] = useState('');\n  var [netFilter, setNetFilter] = useState('all');\n  var [orderKey, setOrderKey] = useState('default');",
);
connections = connections.replace(
  "  function closeAll() {",
  "  visible = orderConnections(visible, netFilter, orderKey);\n\n  function closeAll() {",
);
connections = connections.replace(
  "import { apiGet, apiPost } from '../transport.js';",
  "import { apiGet, apiPost } from '../transport.js';\nimport { orderConnections } from '../lib/ordering.js';",
);
connections = connections.replace(
  "        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags })",
  "        createElement(Segmented, {\n          small: true,\n          value: netFilter,\n          options: [\n            { value: 'all', label: t('connNetAll') },\n            { value: 'tcp', label: 'TCP' },\n            { value: 'udp', label: 'UDP' }\n          ],\n          onChange: setNetFilter\n        }),\n        createElement(Segmented, {\n          small: true,\n          value: orderKey,\n          options: [\n            { value: 'default', label: t('connOrderDefault') },\n            { value: 'upload', label: t('connOrderUpload') },\n            { value: 'download', label: t('connOrderDownload') }\n          ],\n          onChange: setOrderKey\n        }),\n        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags })",
);
connections = connections.replace(
  "import { Button, Card, CardError, Input, LabelText } from '../primitives.js';",
  "import { Button, Card, CardError, Input, LabelText, Segmented } from '../primitives.js';",
);
fs.writeFileSync(connectionsPath, connections);

// Proxies page: Clash Verge cycles the node order (default, delay, name) from a
// single toolbar button instead of a per-group toggle.
const proxiesPath = path.join(SRC, 'tabs/proxies.js');
let proxies = fs.readFileSync(proxiesPath, 'utf8');
proxies = proxies.replace(
  "  var [sortGroups, setSortGroups] = useState({});",
  "  var [sortGroups, setSortGroups] = useState({});\n  var [globalSort, setGlobalSort] = useState(0);",
);
proxies = proxies.replace(
  "import { apiGet, apiPost } from '../transport.js';",
  "import { apiGet, apiPost } from '../transport.js';\nimport { sortNodes } from '../lib/ordering.js';",
);
proxies = proxies.replace(
  "    var nodes = groupPlainNodes(group, map);",
  "    var nodes = groupPlainNodes(group, map);\n    if (globalSort === 1) nodes = sortNodes(nodes, 'delay', function (node) { return groupNodeDelay(overlay, group.name, node); });\n    if (globalSort === 2) nodes = sortNodes(nodes, 'name');",
);
proxies = proxies.replace(
  "      createElement(Button, { icon: 'chain', label: t('chainProxy'), disabled: true })",
  "      createElement(Button, {\n        icon: [\'sort\', \'history\', \'sort\'][globalSort],\n        label: [t(\'sortDefault\'), t(\'sortDelay\'), t(\'sortName\')][globalSort],\n        onClick: function () { setGlobalSort((globalSort + 1) % 3); }\n      })",
);
fs.writeFileSync(proxiesPath, proxies);

// Settings page: Clash Verge exposes ipv6 and unified-delay as real switches
// instead of read-only placeholders.
const settingsPath = path.join(SRC, 'tabs/settings.js');
let settings = fs.readFileSync(settingsPath, 'utf8');
settings = settings.replace(
  "    testUrl: config.testUrl || ''",
  "    testUrl: config.testUrl || '',\n    ipv6: !!config.ipv6,\n    unifiedDelay: !!config.unifiedDelay",
);
settings = settings.replace(
  "readonlySwitch('ipv6'), readonlySwitch('unifiedDelay')",
  "switchRow('ipv6', 'ipv6'), switchRow('unifiedDelay', 'unifiedDelay')",
);
settings = settings.replace(
  "    add('testUrl', form.testUrl.trim());",
  "    add('testUrl', form.testUrl.trim());\n    add('ipv6', !!form.ipv6);\n    add('unifiedDelay', !!form.unifiedDelay);",
);
settings = settings.replace(
  "createElement(Row, { key: 'devtools', settings: true, label: t('developerTools'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),",
  `createElement(Row, { key: 'devtools', settings: true, label: t('developerTools'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),
          createElement(Row, { key: 'diagnoseExport', settings: true, label: t('exportDiagnose'), control: createElement(Button, {
            variant: 'ghost',
            icon: 'download',
            label: t('export'),
            onClick: function () {
              apiGet('/diagnose?lines=200').then(function (result) {
                if (!result || !result.ok) { if (props.notice) props.notice('error', t('diagnoseExportFailed')); return; }
                exportJson(result.data, 'clash-for-dsh-diagnose');
                if (props.notice) props.notice('success', t('exportDiagnose'));
              });
            }
          }) }),`,
);
settings = settings.replace(
  "import { apiGet, apiPost } from '../transport.js';",
  "import { apiGet, apiPost } from '../transport.js';\nimport { exportJson } from '../lib/download.js';",
);
fs.writeFileSync(settingsPath, settings);

let diagnoseMessages = fs.readFileSync(messagesPath, 'utf8');
diagnoseMessages = diagnoseMessages.replace('    "developerTools": "开发者工具",',
  '    "developerTools": "开发者工具",\n    "exportDiagnose": "导出诊断",\n    "diagnoseExportFailed": "诊断导出失败",');
diagnoseMessages = diagnoseMessages.replace('    "developerTools": "Developer tools",',
  '    "developerTools": "Developer tools",\n    "exportDiagnose": "Export diagnostics",\n    "diagnoseExportFailed": "diagnostics export failed",');
fs.writeFileSync(messagesPath, diagnoseMessages);

// The panel accepts an explicit entry page so the smoke run can render every
// tab without driving the mouse through the sidebar.

messages = fs.readFileSync(messagesPath, 'utf8');
messages = messages.replace('"connTotals": "累计流量"', '"connNetAll": "全部",\n    "connOrderDefault": "连接时间",\n    "connOrderUpload": "上传速率",\n    "connOrderDownload": "下载速率",\n    "connTotals": "累计流量"');
messages = messages.replace('"connTotals": "Traffic totals"', '"connNetAll": "All",\n    "connOrderDefault": "Start time",\n    "connOrderUpload": "Upload",\n    "connOrderDownload": "Download",\n    "connTotals": "Traffic totals"');
messages = messages.replace('"connTotals": "累计流量"', '"sortDefault": "默认排序",\n    "sortDelay": "延迟排序",\n    "sortName": "名称排序",\n    "connTotals": "累计流量"');
messages = messages.replace('"connTotals": "Traffic totals"', '"sortDefault": "Sort by default",\n    "sortDelay": "Sort by delay",\n    "sortName": "Sort by name",\n    "connTotals": "Traffic totals"');
fs.writeFileSync(messagesPath, messages);

const cssPath = path.join(SRC, 'css.js');
let css = fs.readFileSync(cssPath, 'utf8');
const fill = "  .clash-proxy-profile-progress-fill { height: 100%; border-radius: inherit; background: var(--clash-primary); }";
if (!css.includes('profile-progress-fill')) css = css.replace("PANEL_CSS = [", "PANEL_CSS = [\n  '" + fill.replace("'", "\\'") + "',");
fs.writeFileSync(cssPath, css);

const generated = [...written.keys()].map((file) => `${file}.js`).concat(['entry.js', 'index.js', 'panel.js']);
fs.writeFileSync(MANIFEST, JSON.stringify([...new Set(generated)].sort(), null, 2) + '\n');

console.log(`ported ${units.length} units into ${written.size} modules (${fs.readdirSync(SRC).length} files)`);

// Connections page: Clash Verge lets the table be exported for a bug report.
connections = connections.replace(
  "import { orderConnections } from '../lib/ordering.js';",
  "import { orderConnections } from '../lib/ordering.js';\nimport { exportCsv } from '../lib/download.js';",
);
connections = connections.replace(
  "        createElement('span', null, t('connDownload') + ' ' + (formatBytes(payload.downloadTotal) || '0 B')),",
  `        createElement(Button, { small: true, icon: 'download', label: t('exportConnections'), onClick: function () {
          exportCsv(
            [t('connHost'), t('connRule'), t('connChain'), t('connNetwork'), t('connUpload'), t('connDownload'), t('connTime')],
            visible.map(function (entry) {
              return [entry.host, entry.rule, entry.chains.join(' > '), entry.network, entry.upload, entry.download, entry.start];
            }),
            'clash-for-dsh-connections'
          );
        } }),
        createElement('span', null, t('connDownload') + ' ' + (formatBytes(payload.downloadTotal) || '0 B')),`,
);
fs.writeFileSync(connectionsPath, connections);

let exportMessages = fs.readFileSync(messagesPath, 'utf8');
exportMessages = exportMessages.replace('    "connTotals": "累计流量",',
  '    "connTotals": "累计流量",\n    "exportConnections": "导出连接",');
exportMessages = exportMessages.replace('    "connTotals": "Traffic totals",',
  '    "connTotals": "Traffic totals",\n    "exportConnections": "Export connections",');
fs.writeFileSync(messagesPath, exportMessages);

// Home system card: Clash Verge reports the host OS and architecture, which the
// container host answers from node:os through GET /system.
home = fs.readFileSync(homePath, 'utf8');
home = home.replace(
  " var subscription = status && status.subscription;",
  " var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);\n  var system = systemResource.data || null;\n  var subscription = status && status.subscription;",
);
home = home.replace(
  "        createElement(KV, {\n          k: t('settingsDataDir'),",
  `        createElement(KV, { k: t('fieldSystem'), v: system ? system.platform + ' ' + system.release + ' / ' + system.arch : t('noneDash') }),
        createElement(KV, { k: t('fieldMemory'), v: system ? formatBytes(system.memoryBytes) : t('noneDash') }),
        createElement(KV, {
          k: t('settingsDataDir'),`,
);
fs.writeFileSync(homePath, home);

let systemMessages = fs.readFileSync(messagesPath, 'utf8');
systemMessages = systemMessages.replace('    "fieldEgress": "出口策略",',
  '    "fieldEgress": "出口策略",\n    "fieldSystem": "系统",\n    "fieldMemory": "内存",');
systemMessages = systemMessages.replace('    "fieldEgress": "Egress policy",',
  '    "fieldEgress": "Egress policy",\n    "fieldSystem": "System",\n    "fieldMemory": "Memory",');
fs.writeFileSync(messagesPath, systemMessages);

// Settings page: report the running mode and host platform like Clash Verge.
let settingsExtra = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
settingsExtra = settingsExtra.replace(
  "        settingsCard('systemSettings', [",
  "        settingsCard('systemSettings', [",
);
settingsExtra = settingsExtra.replace(
  "          readonlySwitch('tunMode'), readonlySwitch('systemProxy'),",
  `          createElement(Row, { key: 'runningMode', settings: true, label: t('runningMode'), control: createElement('span', { className: 'clash-proxy-settings-value' }, status ? (status.state === 'running' ? 'Sidecar' : status.state === 'external' ? 'External' : t('disabled')) : t('noneDash')) }),
          createElement(Row, { key: 'platform', settings: true, label: t('fieldSystem'), control: createElement('span', { className: 'clash-proxy-settings-value' }, system ? system.platform + ' ' + system.arch : t('noneDash')) }),
          readonlySwitch('tunMode'), readonlySwitch('systemProxy'),`,
);
settingsExtra = settingsExtra.replace(
  "  var t = props.t;",
  "  var t = props.t;\n  var status = props.status;\n  var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);\n  var system = systemResource.data || null;",
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), settingsExtra);

let settingsMessages = fs.readFileSync(messagesPath, 'utf8');
settingsMessages = settingsMessages.replace('    "systemSettings": "系统设置",',
  '    "systemSettings": "系统设置",\n    "runningMode": "运行模式",');
settingsMessages = settingsMessages.replace('    "systemSettings": "System settings",',
  '    "systemSettings": "System settings",\n    "runningMode": "Running mode",');
fs.writeFileSync(messagesPath, settingsMessages);

// Each unavailable switch explains why it cannot be honoured in this container.
let reasons = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
reasons = reasons.replace(
  "  function readonlySwitch(labelKey) {\n    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: t('notSupportedHere'),\n      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey), title: t('notSupportedHere') }) });",
  "  function readonlySwitch(labelKey, reasonKey) {\n    var reason = t(reasonKey || 'notSupportedHere');\n    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: reason,\n      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey), title: reason }) });",
);
reasons = reasons.replace("readonlySwitch('tunMode'), readonlySwitch('systemProxy'),",
  "readonlySwitch('tunMode', 'reasonTun'), readonlySwitch('systemProxy', 'reasonSystemProxy'),");
reasons = reasons.replace("readonlySwitch('silentLaunch')", "readonlySwitch('silentLaunch', 'reasonSilentLaunch')");
reasons = reasons.replace("readonlySwitch('lanAccess'), readonlySwitch('dnsOverride'),",
  "readonlySwitch('lanAccess', 'reasonLanAccess'), readonlySwitch('dnsOverride', 'reasonDns'),");
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), reasons);

let reasonMessages = fs.readFileSync(messagesPath, 'utf8');
reasonMessages = reasonMessages.replace('    "notSupportedHere": "当前容器内不可用（无系统代理 / TUN 权限）",',
  '    "notSupportedHere": "当前容器内不可用（无系统代理 / TUN 权限）",\n    "reasonTun": "容器内没有 NET_ADMIN 与 /dev/net/tun，无法启用 TUN",\n    "reasonSystemProxy": "容器没有桌面会话，无法写入系统代理设置",\n    "reasonSilentLaunch": "需要托盘与登录项，容器内没有对应能力",\n    "reasonLanAccess": "控制面固定绑定 127.0.0.1，不开放局域网访问",\n    "reasonDns": "DNS 由增强管线强制接管，不能单独关闭",');
reasonMessages = reasonMessages.replace('    "notSupportedHere": "unsupported in this container (no system proxy / TUN rights)",',
  '    "notSupportedHere": "unsupported in this container (no system proxy / TUN rights)",\n    "reasonTun": "no NET_ADMIN or /dev/net/tun inside the container",\n    "reasonSystemProxy": "no desktop session, the system proxy cannot be written",\n    "reasonSilentLaunch": "needs a tray and login item, unavailable here",\n    "reasonLanAccess": "the controller is pinned to 127.0.0.1 and never exposed to the LAN",\n    "reasonDns": "DNS is forced by the enhance pipeline and cannot be disabled",');
fs.writeFileSync(messagesPath, reasonMessages);

// Core update row: distinguish "target version already downloaded" from
// "needs a download", using the binary.json record exposed by GET /config.
let coreRows = fs.readFileSync(path.join(SRC, 'tabs/settings.js'), 'utf8');
coreRows = coreRows.replace(
  "  var coreBehind = Boolean(",
  "  var coreRecorded = !!(resource.data && resource.data.binaryRecord && Array.isArray(resource.data.binaryRecord.versions) && resource.data.binaryVersion && resource.data.binaryRecord.versions.indexOf(resource.data.binaryVersion) >= 0);\n  var coreBehind = Boolean(",
);
coreRows = coreRows.replace(
  "            label: coreBehind ? t('coreAvailable') : t('coreLatest'),",
  "            label: coreBehind ? (coreRecorded ? t('coreReady') : t('coreAvailable')) : t('coreLatest'),",
);
coreRows = coreRows.replace(
  "              if (!coreBehind) { if (props.refresh) props.refresh(); if (props.notice) props.notice('info', t('coreLatest')); return; }",
  "              if (!coreBehind) { if (props.refresh) props.refresh(); if (props.notice) props.notice('info', t('coreLatest')); return; }\n              if (coreRecorded) { apiPost('/restart', {}).then(function (result) { if (result && result.ok && props.notice) props.notice('success', t('coreReady')); if (props.refresh) props.refresh(); }); return; }",
);
fs.writeFileSync(path.join(SRC, 'tabs/settings.js'), coreRows);

let coreReadyMessages = fs.readFileSync(messagesPath, 'utf8');
coreReadyMessages = coreReadyMessages.replace('    "coreAvailable": "有新版本可下载",',
  '    "coreAvailable": "有新版本可下载",\n    "coreReady": "已下载，重启内核后生效",');
coreReadyMessages = coreReadyMessages.replace('    "coreAvailable": "A newer core is available",',
  '    "coreAvailable": "A newer core is available",\n    "coreReady": "downloaded, takes effect after a restart",');
fs.writeFileSync(messagesPath, coreReadyMessages);

// Settings page (final pass): keep the test site list in the form, the payload
// and the validation even if an earlier stage rewrote the file.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('testSites: (config.testSites')) {
    text = text.replace(
      "    testUrl: config.testUrl || '',",
      "    testUrl: config.testUrl || '',\n    testSites: (config.testSites || []).map(function (site) { return { name: site.name, url: site.url }; }),",
    );
  }
  if (!text.includes('payload.testSites')) {
    text = text.replace(
      "    add('testUrl', form.testUrl.trim());",
      "    add('testUrl', form.testUrl.trim());\n    if (JSON.stringify(base.testSites) !== JSON.stringify(form.testSites)) payload.testSites = form.testSites;",
    );
  }
  if (!text.includes('testSiteNameInvalid')) {
    text = text.replace(
      "    var testUrlValue = String(form.testUrl).trim();",
      "    (form.testSites || []).forEach(function (site) {\n      if (!String(site.name || '').trim()) problems.push(t('testSiteNameInvalid'));\n      else if (!/^https?:\\/\\//i.test(String(site.url || '').trim())) problems.push(t('testSiteUrlInvalid'));\n    });\n    var testUrlValue = String(form.testUrl).trim();",
    );
  }
  fs.writeFileSync(file, text);
}

// Home page: switch the active profile straight from the subscription card,
// the way Clash Verge's profile card does.
{
  const file = path.join(SRC, 'tabs/home.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('profileResource')) {
    text = text.replace(
      "  var subscription = status && status.subscription;",
      "  var subscription = status && status.subscription;\n  var profileResource = useResource(useCallback(function () { return apiGet('/profiles'); }, [props.refreshToken]), [props.refreshToken]);\n  var profileItems = (profileResource.data && profileResource.data.items) || [];\n  var activeProfile =\n    profileItems.find(function (item) { return item.uid === (profileResource.data && profileResource.data.current); }) || null;\n\n  function switchProfile(uid) {\n    if (!uid || uid === (activeProfile && activeProfile.uid)) return;\n    apiPost('/profiles/' + uid + '/select', {}).then(function (result) {\n      if (result && result.ok) { props.notice('success', t('profileSwitchDone')); props.refreshStatus(); props.refresh(); }\n      else setActionError(normalizeError(result && result.error));\n    });\n  }",
    );
  }
  if (!text.includes('clash-proxy-home-profile-select')) {
    text = text.replace(
      "        createElement('div', { className: 'clash-proxy-home-profile-row' },\n          createElement(Glyph, { name: 'nav-profiles', size: 18 }),\n          t('profileFrom') + ': ' + source\n        ),",
      "        createElement('div', { className: 'clash-proxy-home-profile-row' },\n          createElement(Glyph, { name: 'nav-profiles', size: 18 }),\n          createElement('span', { className: 'clash-proxy-home-profile-select' },\n            createElement(Select, { value: activeProfile ? activeProfile.uid : '', ariaLabel: t('profileSwitch'),\n              options: profileItems.length\n                ? profileItems.map(function (item) { return { value: item.uid, label: item.name }; })\n                : [{ value: '', label: t('noneDash') }],\n              onChange: function (event) { switchProfile(event.target.value); } })\n          )\n        ),",
    );
  }
  fs.writeFileSync(file, text);
}

// Copy for the profile switcher.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('profileSwitchDone')) {
    text = text.replace('"profileFrom": "来自"', '"profileFrom": "来自",\n    "profileSwitch": "当前配置",\n    "profileSwitchDone": "已切换配置"');
    text = text.replace('"profileFrom": "Source"', '"profileFrom": "Source",\n    "profileSwitch": "Active profile",\n    "profileSwitchDone": "profile switched"');
  }
  fs.writeFileSync(file, text);
}

// Settings page: copying the proxy environment variables is a real action, not
// a disabled placeholder.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('envShells()')) {
    text = text.replace(
      "          createElement(Row, { key: 'copyEnvType', settings: true, label: t('copyEnvType'), control: createElement(Select, { value: '', ariaLabel: t('copyEnvType'), disabled: true, options: [{ value: '', label: '' }], onChange: noop }) }),",
      "          createElement(Row, { key: 'copyEnvType', settings: true, label: t('copyEnvType'), hint: t('copyEnvHint'), control: createElement(Select, {\n            value: 'none', ariaLabel: t('copyEnvType'),\n            options: envShells().map(function (shell) { return { value: shell, label: shell === 'none' ? t('copyEnvNone') : shell }; }),\n            onChange: function (event) {\n              var shell = event.target.value;\n              if (shell === 'none') return;\n              var port = (props.status && props.status.mixedPort) || 0;\n              if (!port) { if (props.notice) props.notice('warning', t('configure')); return; }\n              copyText(envExports(port, shell)).then(function (okay) {\n                if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? t('copyEnvDone') : t('copyEnvFailed'));\n              });\n            }\n          }) }),",
    );
    text = text.replace(
      "import { copyText } from '../lib/clipboard.js';",
      "import { copyText } from '../lib/clipboard.js';\nimport { envExports, envShells } from '../lib/env-export.js';",
    );
  }
  fs.writeFileSync(file, text);
}

// Copy for the environment export rows.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('copyEnvDone')) {
    text = text.replace('"copyEnvType": "复制环境变量类型"',
      '"copyEnvType": "复制环境变量",\n    "copyEnvHint": "选择 shell 后把 http(s)_proxy 复制到剪贴板",\n    "copyEnvNone": "不复制",\n    "copyEnvDone": "已复制环境变量",\n    "copyEnvFailed": "复制失败，请手动复制"');
    text = text.replace('"copyEnvType": "Copy environment variable type"',
      '"copyEnvType": "Copy env vars",\n    "copyEnvHint": "Pick a shell to copy the proxy variables to the clipboard",\n    "copyEnvNone": "none",\n    "copyEnvDone": "proxy variables copied",\n    "copyEnvFailed": "copy failed, copy manually"');
  }
  fs.writeFileSync(file, text);
}

// Settings page: "update geo data" asks the controller to refresh its geo
// databases instead of just reloading the panel.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes("'/geo/update'")) {
    text = text.replace(
      "          createElement(Row, { key: 'geo', settings: true, label: t('updateGeoData'), control: createElement(Button, { variant: 'ghost', label: t('update'), onClick: function () { props.refresh(); } }) }),",
      "          createElement(Row, { key: 'geo', settings: true, label: t('updateGeoData'), control: createElement(Button, { variant: 'ghost', label: t('update'),\n            onClick: function () {\n              apiPost('/geo/update', {}).then(function (result) {\n                if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('geoUpdated') : t('geoUpdateFailed'));\n              });\n            } }), }),",
    );
  }
  fs.writeFileSync(file, text);
}

// Copy for the geo update row.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('geoUpdated')) {
    text = text.replace('"updateGeoData": "更新 GeoData"', '"updateGeoData": "更新 GeoData",\n    "geoUpdated": "已请求更新 GeoData",\n    "geoUpdateFailed": "GeoData 更新失败"');
    text = text.replace('"updateGeoData": "Update GeoData"', '"updateGeoData": "Update GeoData",\n    "geoUpdated": "GeoData update requested",\n    "geoUpdateFailed": "GeoData update failed"');
  }
  fs.writeFileSync(file, text);
}

// Panel: honour the configured start page, and let the settings row change it.
{
  const panelFile = path.join(SRC, 'panel.js');
  let text = fs.readFileSync(panelFile, 'utf8');
  if (!text.includes('startPageApplied')) {
    text = text.replace(
      "  var [page, setPage] = useState(props.initialPage || 'home');",
      "  var [page, setPage] = useState(props.initialPage || 'home');\n  var [startPageApplied, setStartPageApplied] = useState(false);",
    );
    text = text.replace(
      "  var [lang, setLang]",
      "  useEffect(function () {\n    if (startPageApplied || props.initialPage) return;\n    setStartPageApplied(true);\n    apiGet('/config').then(function (result) {\n      var wanted = result && result.ok && result.data ? String(result.data.startPage || '') : '';\n      if (wanted && NAV_ITEMS.some(function (item) { return item.id === wanted; })) setPage(wanted);\n    }).catch(function () {});\n  }, [startPageApplied]);\n\n  var [lang, setLang]",
    );
    text = text.replace(
      "import { makeT, setPanelLang } from './messages.js';",
      "import { makeT, setPanelLang } from './messages.js';\nimport { apiGet } from './transport.js';",
    );
  }
  fs.writeFileSync(panelFile, text);

  const settingsFile = path.join(SRC, 'tabs/settings.js');
  let rows = fs.readFileSync(settingsFile, 'utf8');
  if (!rows.includes("selectRow('startPage'")) {
    rows = rows.replace(
      "          createElement(Row, { key: 'startPage', settings: true, label: t('startPage'), control: createElement(Select, { value: '/', ariaLabel: t('startPage'), options: [{ value: '/', label: t('titleHome') }], onChange: noop }) }),",
      "          createElement(Row, { key: 'startPage', settings: true, label: t('startPage'), control: createElement(Select, {\n            value: form.startPage || 'home', ariaLabel: t('startPage'),\n            options: NAV_ITEMS.map(function (item) { return { value: item.id, label: t(item.labelKey) }; }),\n            onChange: function (event) { updateField('startPage', event.target.value); }\n          }) }),",
    );
    rows = rows.replace(
      "    testUrl: config.testUrl || '',",
      "    testUrl: config.testUrl || '',\n    startPage: config.startPage || 'home',",
    );
    rows = rows.replace(
      "    add('testUrl', form.testUrl.trim());",
      "    add('testUrl', form.testUrl.trim());\n    add('startPage', form.startPage);",
    );
    rows = rows.replace(
      "import { CoreRow } from './core-row.js';",
      "import { CoreRow } from './core-row.js';\nimport { NAV_ITEMS } from '../core.js';",
    );
  }
  fs.writeFileSync(settingsFile, rows);
}

// Proxies page: the tunnels the running config ships with.
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('createElement(TunnelsCard, {')) {
    if (!text.includes("from './tunnels-card.js'")) {
      text = text.replace(
        "import { Glyph, failedGroupIcons } from '../glyphs.js';",
        "import { Glyph, failedGroupIcons } from '../glyphs.js';\nimport { TunnelsCard } from './tunnels-card.js';",
      );
    }
    if (!text.includes('createElement(TunnelsCard, {')) {
      text = text.replace(
        "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),",
        "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),\n    createElement(TunnelsCard, { t: t, refreshToken: props.refreshToken }),",
      );
    }
  }
  fs.writeFileSync(file, text);
}

// Copy for the tunnels card.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('cardTunnels')) {
    text = text.replace('"cardProxiesHint": "', '"cardTunnels": "隧道",\n    "cardTunnelsHint": "运行配置中的 tunnels 条目",\n    "tunnelValid": "有效",\n    "tunnelInvalid": "不可用",\n    "cardProxiesHint": "');
    text = text.replace('"cardProxiesHint": "', '"cardTunnels": "Tunnels",\n    "cardTunnelsHint": "Tunnel entries of the running config",\n    "tunnelValid": "valid",\n    "tunnelInvalid": "unusable",\n    "cardProxiesHint": "');
  }
  fs.writeFileSync(file, text);
}

// Settings page: the startup script is a real path setting.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('fieldStartupScript')) {
    text = text.replace(
      "          createElement(Row, { key: 'startupScript', settings: true, label: t('startupScript'), control: createElement('button', { type: 'button', className: 'clash-proxy-linklike' }, t('browse')) }),",
      "          textRow('startupScript', 'fieldStartupScript', 'fieldStartupScriptHint', true),",
    );
  }
  fs.writeFileSync(file, text);
}

// Copy for the startup script row.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('fieldStartupScript')) {
    text = text.replace('"themeSettings": "', '"fieldStartupScript": "启动脚本",\n    "fieldStartupScriptHint": "内核启动后执行的绝对路径（留空关闭）",\n    "themeSettings": "');
    text = text.replace('"themeSettings": "', '"fieldStartupScript": "Startup script",\n    "fieldStartupScriptHint": "absolute path run after the kernel starts (empty disables)",\n    "themeSettings": "');
  }
  fs.writeFileSync(file, text);
}

// Settings page: rows that the DSH panel cannot back are honest about it
// instead of rendering a button wired to a no-op.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('unsupportedRow')) {
    text = text.replace("  function textRow(field, labelKey, hintKey, mono) {",
      "  function unsupportedRow(labelKey, reasonKey) {\n    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: t(reasonKey || 'notSupportedHere'),\n      control: createElement(Chip, { label: t('notSupportedHere'), tone: 'warning', title: t(reasonKey || 'notSupportedHere') }) });\n  }\n\n  function textRow(field, labelKey, hintKey, mono) {",1);
    const dead = [
      ["createElement(Row, { key: 'themeSettings', settings: true, label: t('themeSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) }),", "unsupportedRow('themeSettings'),"],
      ["createElement(Row, { key: 'layout', settings: true, label: t('interfaceSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) }),", "unsupportedRow('interfaceSettings'),"],
      ["createElement(Row, { key: 'misc', settings: true, label: t('miscSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) }),", "unsupportedRow('miscSettings'),"],
      ["createElement(Row, { key: 'hotkeys', settings: true, label: t('hotkeySettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) })", "unsupportedRow('hotkeySettings')"],
      ["createElement(Row, { key: 'devtools', settings: true, label: t('developerTools'), control: createElement(Button, { variant: 'ghost', label: t('open'), onClick: noop }) }),", "unsupportedRow('developerTools'),"],
      ["createElement(Row, { key: 'lite', settings: true, label: t('liteModeSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: noop }) }),", "unsupportedRow('liteModeSettings'),"],
      ["createElement(Row, { key: 'diagnosticsExport', settings: true, label: t('exportDiagnostics'), control: createElement(Button, { variant: 'ghost', label: t('export'), onClick: noop }) }),", ""]
    ];
    text = text.replace("createElement(Row, { key: 'exit', settings: true, label: t('exit'), control: createElement(Button, { variant: 'ghost', label: t('exit'), onClick: noop }) })", "unsupportedRow('exit')");
    for (const [from, to] of dead) text = text.replace(from, to);
    if (!text.includes("import { Card, CardError, Button, Chip,")) {
      text = text.replace("import { Card, CardError, Button,", "import { Card, CardError, Button, Chip,");
    }
  }
  fs.writeFileSync(file, text);
}

// Panel: accent colour from the config overrides the primary tokens.
{
  const file = path.join(SRC, 'panel.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('accentStyle')) {
    text = text.replace("  var [lang, setLang] = useState(LANG);",
      "  var [accent, setAccent] = useState('');\n  var [lang, setLang] = useState(LANG);",1);
    text = text.replace("      if (config.language === 'zh' || config.language === 'en') setLang(config.language);",
      "      if (typeof config.accentColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(config.accentColor)) setAccent(config.accentColor);\n      if (config.language === 'zh' || config.language === 'en') setLang(config.language);",1);
    text = text.replace("  return createElement('div', { className: 'clash-proxy-panel', lang: lang, 'data-clash-theme': theme, ref: panelRef },",
      "  var accentStyle = accent ? { '--clash-primary': accent, '--clash-primary-fill': accent, '--clash-primary-hover': accent, '--clash-ring': accent } : null;\n  return createElement('div', { className: 'clash-proxy-panel', lang: lang, 'data-clash-theme': theme, ref: panelRef, style: accentStyle },",1);
  }
  fs.writeFileSync(file, text);
}

// Settings page: an accent colour picker replaces the dead theme dialog row.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('accentColor')) {
    text = text.replace("          unsupportedRow('themeSettings'),",
      "          createElement(Row, { key: 'accentColor', settings: true, label: t('fieldAccentColor'), hint: t('fieldAccentColorHint'),\n            control: createElement(Input, {\n              value: form.accentColor || '', placeholder: '#0A84FF', ariaLabel: t('fieldAccentColor'), mono: true,\n              onChange: function (event) { updateField('accentColor', event.target.value); }\n            }) }),",1);
    text = text.replace("    startPage: config.startPage || 'home',", "    startPage: config.startPage || 'home',\n    startupScript: config.startupScript || '',\n    accentColor: config.accentColor || '',",1);
    text = text.replace("    add('startPage', form.startPage);", "    add('startPage', form.startPage);\n    add('startupScript', form.startupScript.trim());\n    add('accentColor', form.accentColor.trim());",1);
  }
  fs.writeFileSync(file, text);
}

// Copy for the accent colour row.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('fieldAccentColor')) {
    text = text.replace('"themeSettings": "主题设置"', '"fieldAccentColor": "主题色",\n    "fieldAccentColorHint": "十六进制颜色，留空用默认",\n    "themeSettings": "主题设置"');
    text = text.replace('"themeSettings": "Theme settings"', '"fieldAccentColor": "Accent colour",\n    "fieldAccentColorHint": "hex colour, empty keeps the default",\n    "themeSettings": "Theme settings"');
  }
  fs.writeFileSync(file, text);
}

// Panel: the rail can be pinned narrow from the settings.
{
  const file = path.join(SRC, 'panel.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('railCollapsed')) {
    text = text.replace("  var [accent, setAccent] = useState('');",
      "  var [railPinned, setRailPinned] = useState(false);\n  var [accent, setAccent] = useState('');",1);
    text = text.replace("      if (typeof config.accentColor === 'string'",
      "      setRailPinned(!!config.railCollapsed);\n      if (typeof config.accentColor === 'string'",1);
    text = text.replace("  var narrow = useNarrow();", "  var narrow = useNarrow() || railPinned;",1);
  }
  fs.writeFileSync(file, text);
}

// Settings page: pinning the rail replaces the interface dialog placeholder.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('railCollapsed')) {
    text = text.replace("          unsupportedRow('interfaceSettings'),",
      "          createElement(Row, { key: 'railCollapsed', settings: true, label: t('fieldRailCollapsed'), hint: t('fieldRailCollapsedHint'),\n            control: createElement(Switch, { checked: !!form.railCollapsed, ariaLabel: t('fieldRailCollapsed'),\n              onChange: function (event) { updateField('railCollapsed', event.target.checked); } }) }),",1);
    text = text.replace("    accentColor: config.accentColor || '',",
      "    accentColor: config.accentColor || '',\n    railCollapsed: !!config.railCollapsed,",1);
    text = text.replace("    add('accentColor', form.accentColor.trim());",
      "    add('accentColor', form.accentColor.trim());\n    add('railCollapsed', !!form.railCollapsed);",1);
  }
  fs.writeFileSync(file, text);
}

// Copy for the rail toggle.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('fieldRailCollapsed')) {
    text = text.replace('"themeSettings": "主题设置"', '"fieldRailCollapsed": "收起侧边栏",\n    "fieldRailCollapsedHint": "始终以窄栏显示",\n    "themeSettings": "主题设置"');
    text = text.replace('"themeSettings": "Theme settings"', '"fieldRailCollapsed": "Collapse the sidebar",\n    "fieldRailCollapsedHint": "always render the narrow rail",\n    "themeSettings": "Theme settings"');
  }
  fs.writeFileSync(file, text);
}

// Settings page: the automatic backup interval is a real number setting.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('autoBackupHours')) {
    text = text.replace("    railCollapsed: !!config.railCollapsed,",
      "    railCollapsed: !!config.railCollapsed,\n    autoBackupHours: config.autoBackupHours === null || config.autoBackupHours === undefined ? '0' : String(config.autoBackupHours),",1);
    text = text.replace("    add('railCollapsed', !!form.railCollapsed);",
      "    add('railCollapsed', !!form.railCollapsed);\n    add('autoBackupHours', form.autoBackupHours.trim() === '' ? 0 : Number(form.autoBackupHours.trim()));",1);
    text = text.replace("          createElement(Row, { key: 'accentColor',",
      "          textRow('autoBackupHours', 'fieldAutoBackup', 'fieldAutoBackupHint', true),\n          createElement(Row, { key: 'accentColor',",1);
    text = text.replace("          unsupportedRow('miscSettings'),",
      "          createElement(Row, { key: 'backupNow', settings: true, label: t('backupNow'),\n            control: createElement(Button, { variant: 'ghost', label: t('backupNowAction'),\n              onClick: function () {\n                apiPost('/backup', {}).then(function (result) {\n                  if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('backupDone') : t('backupFailed'));\n                });\n              } }) }),\n          unsupportedRow('miscSettings'),",1);
  }
  fs.writeFileSync(file, text);
}

// Settings page: the script sandbox timeout is a real number setting.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('scriptTimeoutMs')) {
    text = text.replace("    autoBackupHours: config.autoBackupHours === null || config.autoBackupHours === undefined ? '0' : String(config.autoBackupHours),",
      "    autoBackupHours: config.autoBackupHours === null || config.autoBackupHours === undefined ? '0' : String(config.autoBackupHours),\n    scriptTimeoutMs: config.scriptTimeoutMs === null || config.scriptTimeoutMs === undefined ? '2000' : String(config.scriptTimeoutMs),",1);
    text = text.replace("    add('autoBackupHours', form.autoBackupHours.trim() === '' ? 0 : Number(form.autoBackupHours.trim()));",
      "    add('autoBackupHours', form.autoBackupHours.trim() === '' ? 0 : Number(form.autoBackupHours.trim()));\n    add('scriptTimeoutMs', form.scriptTimeoutMs.trim() === '' ? 2000 : Number(form.scriptTimeoutMs.trim()));",1);
    text = text.replace("          textRow('autoBackupHours', 'fieldAutoBackup', 'fieldAutoBackupHint', true),",
      "          textRow('autoBackupHours', 'fieldAutoBackup', 'fieldAutoBackupHint', true),\n          textRow('scriptTimeoutMs', 'fieldScriptTimeout', 'fieldScriptTimeoutHint', true),",1);
  }
  fs.writeFileSync(file, text);

}

// Copy for the backup rows.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('fieldAutoBackup')) {
    text = text.replace('"themeSettings": "主题设置"', '"fieldAutoBackup": "自动备份间隔",\n    "fieldAutoBackupHint": "小时，0 关闭；备份写入 backups/ 保留最近 10 份",\n    "backupNow": "立即备份",\n    "backupNowAction": "备份",\n    "backupDone": "已写入一份备份",\n    "backupFailed": "备份失败",\n    "themeSettings": "主题设置"');
    text = text.replace('"themeSettings": "Theme settings"', '"fieldAutoBackup": "Backup interval",\n    "fieldAutoBackupHint": "hours, 0 disables; files go to backups/ and the last ten are kept",\n    "backupNow": "Backup now",\n    "backupNowAction": "Backup",\n    "backupDone": "backup written",\n    "backupFailed": "backup failed",\n    "themeSettings": "Theme settings"');
    text = text.replace('"fieldAutoBackupHint": "小时，0 关闭；备份写入 backups/ 保留最近 10 份",',
      '"fieldAutoBackupHint": "小时，0 关闭；备份写入 backups/ 保留最近 10 份",\n    "fieldScriptTimeout": "脚本超时",\n    "fieldScriptTimeoutHint": "毫秒，1–10000；覆盖 merge/script 里 JS 的执行时限",');
    text = text.replace('"fieldAutoBackupHint": "hours, 0 disables; files go to backups/ and the last ten are kept",',
      '"fieldAutoBackupHint": "hours, 0 disables; files go to backups/ and the last ten are kept",\n    "fieldScriptTimeout": "Script timeout",\n    "fieldScriptTimeoutHint": "milliseconds, 1–10000; caps the JS overlay scripts run inside",');
  }
  fs.writeFileSync(file, text);
}

// Settings page: path copying uses the real paths from /config (the legacy
// version guessed `logs/` and `../cache` and bypassed the clipboard helper).
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  const legacy = `export function copyPath(props, config, kind, t) {
  var dir = '';
  if (config) {
    if (kind === 'config') dir = config.dataDir || '';
    else if (kind === 'logs') dir = (config.dataDir || '') + '/logs';
    else if (kind === 'core') dir = (config.dataDir || '') + '/../cache/clash-proxy';
  }
  if (!dir) { if (props.notice) props.notice('warning', t('configure')); return; }
  try {
    if (navigator && navigator.clipboard) navigator.clipboard.writeText(dir);
  } catch (error) {}
  if (props.notice) props.notice('success', dir);
}`;
  const fixed = `export function copyPath(props, config, kind, t) {
  var dir = '';
  if (config) {
    if (kind === 'config') dir = config.dataDir || '';
    else if (kind === 'logs') dir = dirOfFile(config.logPath || '') || (config.dataDir || '');
    else if (kind === 'core') dir = config.cacheDir || '';
    else if (kind === 'backup') dir = config.dataDir ? config.dataDir + '/backups' : '';
  }
  if (!dir) { if (props.notice) props.notice('warning', t('configure')); return; }
  copyText(dir).then(function (okay) {
    if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? dir : t('copyFailed') + ' ' + dir);
  });
}`;
  if (text.includes(legacy)) text = text.replace(legacy, fixed);
  if (!text.includes("from '../lib/paths.js'")) {
    text = text.replace("import { exportJson } from '../lib/download.js';",
      "import { exportJson } from '../lib/download.js';\nimport { copyText } from '../lib/clipboard.js';\nimport { dirOfFile } from '../lib/paths.js';");
  }
  fs.writeFileSync(file, text);
}

// Settings page: a backup directory row sits next to the backup actions.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes("'backup'")) {
    text = text.replace("          createElement(Row, { key: 'backupNow', settings: true, label: t('backupNow'),",
      "          createElement(Row, { key: 'backupDir', settings: true, label: t('backupDir'),\n            control: createElement(Button, { variant: 'ghost', icon: 'folder', label: t('copy'),\n              onClick: function () { copyPath(props, config, 'backup', t); } }) }),\n          createElement(Row, { key: 'backupNow', settings: true, label: t('backupNow'),",1);
  }
  fs.writeFileSync(file, text);
}

// Copy for the backup directory row.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('backupDir')) {
    text = text.replace('"backupNow": "立即备份",', '"backupDir": "备份目录",\n    "copyFailed": "复制失败：",\n    "backupNow": "立即备份",');
    text = text.replace('"backupNow": "Backup now",', '"backupDir": "Backup folder",\n    "copyFailed": "copy failed: ",\n    "backupNow": "Backup now",');
  }
  fs.writeFileSync(file, text);
}


// Proxies page: the disabled per-group UDP button states why it is disabled.
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('udpUnsupported')) {
    text = text.replace("          createElement(Button, { icon: 'broadcast', iconOnly: true, label: 'UDP', disabled: true }),",
      "          createElement(Button, { icon: 'broadcast', iconOnly: true, label: 'UDP', disabled: true,\n            title: t('udpUnsupported'), 'data-clash-udp': 'unsupported' }),", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('udpUnsupported')) {
    mtext = mtext.replace('"groupTestNodes": "测延迟",', '"udpUnsupported": "分组级 UDP 开关不在 mihomo 控制面",\n    "groupTestNodes": "测延迟",');
    mtext = mtext.replace('"groupTestNodes": "Test delay",', '"udpUnsupported": "per-group UDP is not exposed by the mihomo API",\n    "groupTestNodes": "Test delay",');
  }
  fs.writeFileSync(messages, mtext);
}

// Light palette matches the desktop theme: iOS blue on the F5F5F5 surface.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('--clash-primary: #3b82f6;')) {
    text = text.replace('--clash-primary: #3b82f6;', '--clash-primary: #007aff;', 1);
    text = text.replace('--clash-primary-fill: #3b82f6;', '--clash-primary-fill: #007aff;', 1);
    text = text.replace('--clash-primary-hover: #3478e6;', '--clash-primary-hover: #3d94ff;', 1);
    text = text.replace('--clash-bg-app: #ececec;', '--clash-bg-app: #f5f5f5;', 1);
  }
  fs.writeFileSync(file, text);
}

// Traffic graph: keep two minutes of samples at one second each, like the
// desktop panel.
{
  const file = path.join(SRC, 'core.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('export let TRAFFIC_SAMPLES = 60;')) {
    text = text.replace('export let TRAFFIC_SAMPLES = 60;', 'export let TRAFFIC_SAMPLES = 120;', 1);
    text = text.replace('export let TRAFFIC_POLL_MS = 2000;', 'export let TRAFFIC_POLL_MS = 1000;', 1);
  }
  fs.writeFileSync(file, text);
}

// Diagnostics: keep the structured log entries and show the last few lines
// with their module in the settings panel.
{
  const norm = path.join(SRC, 'normalize.js');
  let text = fs.readFileSync(norm, 'utf8');
  if (!text.includes('logEntries')) {
    text = text.replace("    logs: Array.isArray(data.logs) ? data.logs.map(function (item) { return String(item); }) : []",
      "    logs: Array.isArray(data.logs) ? data.logs.map(function (item) { return String(item); }) : [],\n    logEntries: Array.isArray(data.logEntries) ? data.logEntries.filter(isObject).map(function (entry) {\n      return {\n        time: String(entry.time || ''),\n        level: String(entry.level || ''),\n        scope: String(entry.scope || ''),\n        message: String(entry.message || '')\n      };\n    }) : []", 1);
  }
  fs.writeFileSync(norm, text);

  const settings = path.join(SRC, 'tabs/settings.js');
  let stext = fs.readFileSync(settings, 'utf8');
  if (!stext.includes('data-clash-diag-log')) {
    stext = stext.replace("  return createElement(Fragment, null,\n    validation ?",
      "  if (diagnose && diagnose.logEntries && diagnose.logEntries.length) {\n    diagBody.push(createElement('div', { key: 'logs', className: 'clash-proxy-diag-logs' },\n      createElement('span', { className: 'clash-proxy-muted' }, t('settingsDiagLogs')),\n      diagnose.logEntries.slice(-6).map(function (entry, index) {\n        return createElement('div', { key: 'log-' + index, className: 'clash-proxy-diag-log', 'data-clash-diag-log': entry.level },\n          createElement('span', { className: 'clash-proxy-diag-log-scope' }, entry.scope || t('noneDash')),\n          createElement('span', { className: 'clash-proxy-diag-log-level' }, entry.level.toUpperCase()),\n          createElement('span', { className: 'clash-proxy-diag-log-msg' }, plainLabel(entry.message))\n        );\n      })\n    ));\n  }\n  return createElement(Fragment, null,\n    validation ?", 1);
  }
  fs.writeFileSync(settings, stext);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('settingsDiagLogs')) {
    mtext = mtext.replace('"settingsDiagIdle": "点击“运行诊断”查看 Host 自检结果。",', '"settingsDiagLogs": "最近日志",\n    "settingsDiagIdle": "点击“运行诊断”查看 Host 自检结果。",');
    mtext = mtext.replace('"settingsDiagIdle": "Click \\"Run diagnostics\\" to inspect the host self-checks.",', '"settingsDiagLogs": "Recent log",\n    "settingsDiagIdle": "Click \\"Run diagnostics\\" to inspect the host self-checks.",');
  }
  fs.writeFileSync(messages, mtext);
}

// Search box: clear the query and its flags in one click, everywhere the
// filter is used (connections, rules, logs).
{
  const file = path.join(SRC, 'tabs/connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-filter-clear')) {
    text = text.replace("        }, flag[0]);\n      })\n    )",
      "        }, flag[0]);\n      })\n    ),\n    props.value || Object.keys(props.flags || {}).some(function (key) { return props.flags[key]; })\n      ? createElement('button', { type: 'button', className: 'clash-proxy-filter-clear', 'data-clash-filter-clear': '1',\n        title: props.t('clearFilter'), 'aria-label': props.t('clearFilter'),\n        onClick: function () { props.onChange(''); props.onFlags({}); } },\n        createElement(Glyph, { name: 'close', size: 13 }))\n      : null", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('clearFilter')) {
    mtext = mtext.replace('"filterRegex": "正则表达式",', '"clearFilter": "清空筛选",\n    "filterRegex": "正则表达式",');
    mtext = mtext.replace('"filterRegex": "Regular expression",', '"clearFilter": "Clear filter",\n    "filterRegex": "Regular expression",');
  }
  fs.writeFileSync(messages, mtext);
}

// Connections: show the current rate with the transferred total underneath.
{
  const norm = path.join(SRC, 'normalize.js');
  let text = fs.readFileSync(norm, 'utf8');
  if (!text.includes('upSpeed')) {
    text = text.replace("      upload: toNumberOrNull(entry.upload) || 0,\n      download: toNumberOrNull(entry.download) || 0,",
      "      upload: toNumberOrNull(entry.upload) || 0,\n      download: toNumberOrNull(entry.download) || 0,\n      upSpeed: toNumberOrNull(entry.upSpeed),\n      downSpeed: toNumberOrNull(entry.downSpeed),", 1);
  }
  fs.writeFileSync(norm, text);

  const file = path.join(SRC, 'tabs/connections.js');
  let conn = fs.readFileSync(file, 'utf8');
  if (!conn.includes('clash-proxy-conn-rate')) {
    conn = conn.replace("                createElement('td', { className: 'clash-proxy-is-num' }, formatBytes(entry.upload) || t('noneDash')),\n                createElement('td', { className: 'clash-proxy-is-num' }, formatBytes(entry.download) || t('noneDash')),",
      "                createElement('td', { className: 'clash-proxy-is-num clash-proxy-conn-rate' }, speedCell(entry, 'upSpeed', t)),\n                createElement('td', { className: 'clash-proxy-is-num clash-proxy-conn-rate' }, speedCell(entry, 'downSpeed', t)),", 1);
    conn = conn.replace("export function SearchFilter(props) {",
      "export function speedCell(entry, key, t) {\n  var rate = entry[key];\n  var total = key === 'upSpeed' ? entry.upload : entry.download;\n  return createElement(Fragment, null,\n    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rate === null || rate === undefined ? t('noneDash') : formatBytes(rate) + '/s'),\n    createElement('span', { className: 'clash-proxy-conn-rate-total' }, formatBytes(total) || t('noneDash')));\n}\n\nexport function SearchFilter(props) {", 1);
  }
  fs.writeFileSync(file, conn);
}

// Log lines: our logger writes "<time> <LEVEL> [scope] message"; parse that
// shape so the panel knows the real level and scope.
{
  const file = path.join(SRC, 'text.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('var scope = \'\';')) {
    text = text.replace("  var match = raw.match(/^time=", "  var scope = '';\n  var match = raw.match(/^time=", 1);
    text = text.replace("  } else {\n    match = raw.match(/^(\\d{4}-\\d{2}-\\d{2}T\\S+)\\s+\\[([A-Za-z]+)\\]\\s+([\\s\\S]*)$/);",
      "  } else if (raw.match(/^(\\d{4}-\\d{2}-\\d{2}T\\S+)\\s+([A-Za-z]+)\\s+\\[([^\\]]*)\\]\\s+([\\s\\S]*)$/)) {\n    match = raw.match(/^(\\d{4}-\\d{2}-\\d{2}T\\S+)\\s+([A-Za-z]+)\\s+\\[([^\\]]*)\\]\\s+([\\s\\S]*)$/);\n    time = match[1];\n    level = logLevelKind(match[2]);\n    scope = match[3];\n    message = match[4];\n  } else {\n    match = raw.match(/^(\\d{4}-\\d{2}-\\d{2}T\\S+)\\s+\\[([A-Za-z]+)\\]\\s+([\\s\\S]*)$/);", 1);
    text = text.replace("  return {\n    time: shortLogTime(time),\n    level: level,\n    message: message,\n    raw: raw\n  };",
      "  return {\n    time: shortLogTime(time),\n    level: level,\n    scope: scope,\n    message: message,\n    raw: raw\n  };", 1);
  }
  if (!text.includes("value === 'wrn'")) {
    text = text.replace("  if (value === 'warn' || value === 'warning') return 'warn';\n  if (value === 'error' || value === 'fatal' || value === 'panic') return 'error';",
      "  if (value === 'warn' || value === 'warning' || value === 'wrn') return 'warn';\n  if (value === 'error' || value === 'fatal' || value === 'panic' || value === 'err') return 'error';", 1);
    text = text.replace("      level = logLevelKind((raw.match(/\\[(error|fatal|panic|warn|warning|info|debug|trace)\\]/i) || [])[1]);",
      "      var hinted = (raw.match(/\\[(error|fatal|panic|warn|warning|info|debug|trace)\\]/i) || [])[1]\n        || (raw.match(/level=([A-Za-z]+)/i) || [])[1];\n      level = logLevelKind(hinted);", 1);
  }
  fs.writeFileSync(file, text);
}

// Group helpers: dedupe the UDP hint and keep averageOf from returning NaN.
{
  const file = path.join(SRC, 'groups.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('groups-patch')) {
    text = text.replace("  if (!flagged && type && type !== 'Direct' && type !== 'Reject' && type !== 'Direct' && type !== 'Reject') {\n    // Controller payloads from this host do not carry capability flags yet.\n    chips.push('UDP', 'XUDP');\n  }",
      "  // No capability chips are invented: only real flags from the controller are shown.", 1);
    text = text.replace("  var flagged = false;\n  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {\n    if (node && node[flag] === true) { flagged = true; chips.push(flag.toUpperCase()); }\n  });",
      "  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {\n    if (node && node[flag] === true) chips.push(flag.toUpperCase());\n  });", 1);
    text = text.replace("  if (/(^|[^A-Za-z])UDP/i.test(name) && chips.join(',') !== 'UDP') chips.push('UDP');",
      "  // groups-patch\n  // Re-added UDP hint from the node name used to be fabricated here; capability chips now come from the controller payload.", 1);
    text = text.replace("  var total = 0;\n  for (var i = 0; i < list.length; i += 1) total += list[i];\n  return Math.round(total / list.length);",
      "  var total = 0;\n  var counted = 0;\n  for (var i = 0; i < list.length; i += 1) {\n    var value = Number(list[i]);\n    if (!isFinite(value)) continue;\n    total += value;\n    counted += 1;\n  }\n  if (!counted) return null;\n  return Math.round(total / counted);", 1);
    fs.writeFileSync(file, text);
  }
}

// Failed state label: the engine has a distinct `failed` state after restarts run out.
{
  const file = path.join(SRC, 'normalize.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('stateFailed')) {
    text = text.replace("  if (state === 'error') return 'stateError';",
      "  if (state === 'error') return 'stateError';\n  if (state === 'failed') return 'stateFailed';", 1);
    fs.writeFileSync(file, text);
  }
}

// Failed state label: the engine has a distinct `failed` state after restarts run out.
{
  const messages = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(messages, 'utf8');
  if (!text.includes('"stateFailed"')) {
    text = text.replace('    "stateError": "异常",', '    "stateError": "异常",\n    "stateFailed": "已失败",', 1);
    text = text.replace('    "stateError": "Error",', '    "stateError": "Error",\n    "stateFailed": "Failed",', 1);
  }
  fs.writeFileSync(messages, text);
}

// Logs page: filter by the module (scope) that wrote the line.
{
  const file = path.join(SRC, 'tabs/logs.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-log-scope')) {
    text = text.replace("  var lines = normalizeLogs(resource.data).lines;",
      "  var entries = (resource.data && resource.data.entries) || [];\n  var scopes = [];\n  entries.forEach(function (entry) { if (entry.scope && scopes.indexOf(entry.scope) < 0) scopes.push(entry.scope); });\n  scopes.sort();\n  var [scope, setScope] = useState('');\n  var activeScope = scopes.indexOf(scope) >= 0 ? scope : '';\n  var lines = normalizeLogs(resource.data).lines;", 1);
    text = text.replace("    return (level === 'all' || entry.level === matchLevel) && matches(entry.message);",
      "    return (level === 'all' || entry.level === matchLevel) && matches(entry.message);", 1);
    text = text.replace("  if (newestFirst) visible.reverse();",
      "  if (activeScope) visible = visible.filter(function (entry) { return entry.scope === activeScope; });\n  if (newestFirst) visible.reverse();", 1);
    text = text.replace("        ariaLabel: t('settingsLogLevel')\n      }),",
      "        ariaLabel: t('settingsLogLevel')\n      }),\n      createElement(Select, {\n        value: activeScope, onChange: function (event) { setScope(event.target.value); },\n        options: [{ value: '', label: t('logScopeAll') }].concat(scopes.map(function (name) { return { value: name, label: name }; })),\n        ariaLabel: t('logScope'), 'data-clash-log-scope': activeScope\n      }),", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('logScopeAll')) {
    mtext = mtext.replace('"settingsLogLevel": "日志级别",', '"logScope": "模块",\n    "logScopeAll": "全部模块",\n    "settingsLogLevel": "日志级别",');
    mtext = mtext.replace('"settingsLogLevel": "Log level",', '"logScope": "Module",\n    "logScopeAll": "All modules",\n    "settingsLogLevel": "Log level",');
  }
  fs.writeFileSync(messages, mtext);
}

// Connections page: closing every connection asks once first.
{
  const file = path.join(SRC, 'tabs/connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('confirmCloseAll')) {
    text = text.replace("  function closeAll() {\n    if (clearing) return;",
      "  var [confirmCloseAll, setConfirmCloseAll] = useState(false);\n  function closeAll() {\n    if (clearing) return;\n    if (!confirmCloseAll) { setConfirmCloseAll(true); return; }", 1);
    text = text.replace("  function closeAll() {\n    if (clearing) return;\n    if (!confirmCloseAll) { setConfirmCloseAll(true); return; }",
      "  function closeAll() {\n    if (clearing) return;\n    if (!confirmCloseAll) { setConfirmCloseAll(true); return; }\n    setConfirmCloseAll(false);", 1);
    text = text.replace("        createElement(Button, { variant: 'primary', small: true, label: t('connCloseAll'), busy: clearing,\n          disabled: !connections.length, onClick: closeAll })",
      "        confirmCloseAll\n          ? createElement(Button, { variant: 'danger', small: true, label: t('connCloseAllConfirm'), busy: clearing,\n            'data-clash-close-all-confirm': '1', onClick: closeAll })\n          : createElement(Button, { variant: 'primary', small: true, label: t('connCloseAll'), busy: clearing,\n            'data-clash-close-all': '1', disabled: !connections.length, onClick: closeAll })", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('"connCloseAllConfirm": "确认关闭"')) {
    mtext = mtext.replace('"connCloseAll": "清空全部",', '"connCloseAllConfirm": "确认清空",\n    "connCloseAll": "清空全部",');
  }
  if (!mtext.includes('"connCloseAllConfirm": "Confirm close"')) {
    mtext = mtext.replace('"connCloseAll": "Close all",', '"connCloseAllConfirm": "Confirm close",\n    "connCloseAll": "Close all",');
  }
  fs.writeFileSync(messages, mtext);
}

// Proxies page: expand or collapse every group at once.
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-expand-all')) {
    text = text.replace("    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),",
      "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),");
    text = text.replace("  function toggleGroup(name) {",
      "  function setAllGroups(open) {\n    var next = {};\n    groups.forEach(function (group) { if (open) next[group.name] = true; });\n    setExpandedGroups(next);\n  }\n  function toggleGroup(name) {", 1);
    text = text.replace("    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),",
      "    createElement('div', { className: 'clash-proxy-page-actions' },\n      createElement(Button, { variant: 'ghost', icon: 'chevronDown', label: t('groupExpandAll'), 'data-clash-expand-all': '1',\n        onClick: function () { setAllGroups(true); } }),\n      createElement(Button, { variant: 'ghost', icon: 'chevronUp', label: t('groupCollapseAll'), 'data-clash-collapse-all': '1',\n        onClick: function () { setAllGroups(false); } })\n    ),\n    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('"groupExpandAll": "展开全部"')) {
    mtext = mtext.replace('"groupCollapse": "收起",', '"groupExpandAll": "展开全部",\n    "groupCollapseAll": "折叠全部",\n    "groupCollapse": "收起",');
  }
  if (!mtext.includes('"groupExpandAll": "Expand all"')) {
    mtext = mtext.replace('"groupCollapse": "Collapse",', '"groupExpandAll": "Expand all",\n    "groupCollapseAll": "Collapse all",\n    "groupCollapse": "Collapse",');
  }
  fs.writeFileSync(messages, mtext);
}

// Proxies page: in global or direct mode a banner explains what the group
// selection actually affects.
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-mode-note')) {
    text = text.replace("    createElement('div', { className: 'clash-proxy-page-actions' },",
      "    createElement('div', { className: 'clash-proxy-page-actions' },\n      props.status && props.status.clashMode && props.status.clashMode !== 'rule'\n        ? createElement(Chip, { tone: 'warning', 'data-clash-mode-note': props.status.clashMode,\n          label: props.status.clashMode === 'global' ? t('modeNoteGlobal') : t('modeNoteDirect') })\n        : null,", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('modeNoteGlobal')) {
    mtext = mtext.replace('"modeRuleShort": "规则",', '"modeNoteGlobal": "全局模式：所有流量走同一节点",\n    "modeNoteDirect": "直连模式：流量不经过代理",\n    "modeRuleShort": "规则",');
    mtext = mtext.replace('"modeRuleShort": "Rule",', '"modeNoteGlobal": "Global mode: all traffic uses one node",\n    "modeNoteDirect": "Direct mode: traffic bypasses the proxy",\n    "modeRuleShort": "Rule",');
  }
  fs.writeFileSync(messages, mtext);
}

// Proxies page: right-clicking a node opens a small menu (test, copy, select).
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('nodeMenu')) {
    text = text.replace("    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),",
      "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),");
    text = text.replace("  var [selecting, setSelecting] = useState(null);",
      "  var [selecting, setSelecting] = useState(null);\n  var [nodeMenu, setNodeMenu] = useState(null);",1);
    text = text.replace("      onClick: function () { selectNode(group.name, node.name, group.now); }",
      "      onClick: function () { selectNode(group.name, node.name, group.now); },\n      onContextMenu: function (event) {\n        event.preventDefault();\n        openNodeMenu(group.name, node.name, event.clientX, event.clientY);\n      },\n      onTouchStart: function (event) {\n        var touch = event.touches && event.touches[0];\n        if (!touch) return;\n        menuTimer.current = setTimeout(function () {\n          openNodeMenu(group.name, node.name, touch.clientX, touch.clientY);\n        }, 450);\n      },\n      onTouchEnd: function () { if (menuTimer.current) { clearTimeout(menuTimer.current); menuTimer.current = null; } },\n      onTouchMove: function () { if (menuTimer.current) { clearTimeout(menuTimer.current); menuTimer.current = null; } }",1);
    text = text.replace("    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),",
      "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),\n    nodeMenu ? createElement('div', {\n      className: 'clash-proxy-node-menu',\n      style: { left: nodeMenu.x + 'px', top: nodeMenu.y + 'px' },\n      'data-clash-node-menu': nodeMenu.node\n    },\n      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',\n        onClick: function () {\n          apiPost('/proxies/delay', { group: nodeMenu.group, name: nodeMenu.node }).then(function () { props.refresh(); });\n          setNodeMenu(null);\n        } }, t('nodeMenuTest')),\n      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',\n        onClick: function () {\n          copyText(plainLabel(nodeMenu.node)).then(function (okay) {\n            if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? t('nodeMenuCopied') : t('copyFailed'));\n          });\n          setNodeMenu(null);\n        } }, t('nodeMenuCopy')),\n      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',\n        onClick: function () { selectNode(nodeMenu.group, nodeMenu.node, ''); setNodeMenu(null); } }, t('nodeMenuSelect'))\n    ) : null,",1);
    text = text.replace("import { Fragment, createElement, useCallback, useRef, useState } from '../react.js';",
      "import { Fragment, createElement, useCallback, useEffect, useRef, useState } from '../react.js';",1);
    text = text.replace("  var [nodeMenu, setNodeMenu] = useState(null);",
      "  var [nodeMenu, setNodeMenu] = useState(null);\n  var menuTimer = useRef(null);\n  useEffect(function () {\n    if (!nodeMenu) return;\n    function onKey(event) { if (event.key === 'Escape') setNodeMenu(null); }\n    function onDown(event) {\n      var target = event && event.target;\n      if (target && target.closest && target.closest('.clash-proxy-node-menu')) return;\n      setNodeMenu(null);\n    }\n    document.addEventListener('keydown', onKey);\n    document.addEventListener('pointerdown', onDown);\n    return function () {\n      document.removeEventListener('keydown', onKey);\n      document.removeEventListener('pointerdown', onDown);\n    };\n  }, [nodeMenu]);\n  function openNodeMenu(group, node, x, y) { setNodeMenu({ group: group, node: node, x: x, y: y }); }",1);
    text = text.replace("import { Button, Card, CardError, Chip, DelayPill, EmptyState, Input, LabelText, Loading, Segmented } from '../primitives.js';",
      "import { Button, Card, CardError, Chip, DelayPill, EmptyState, Input, LabelText, Loading, Segmented } from '../primitives.js';\nimport { copyText } from '../lib/clipboard.js';",1);
  }
  fs.writeFileSync(file, text);
}


// Connections page: the rule cell links to the rules tab with that rule as the
// query, and the rules page accepts the seeded query from the panel.
{
  const conn = path.join(SRC, 'tabs/connections.js');
  let text = fs.readFileSync(conn, 'utf8');
  if (!text.includes('data-clash-rule-link')) {
    text = text.replace("                createElement('td', { className: 'clash-proxy-conn-rule' },",
      "                createElement('td', { className: 'clash-proxy-conn-rule' },\n                  entry.rule && props.focusRules\n                    ? createElement('button', { type: 'button', className: 'clash-proxy-rule-link', 'data-clash-rule-link': encodeURIComponent(entry.rule),\n                      onClick: function () { props.focusRules(entry.rule); } }, plainLabel(entry.rule))\n                    : null,", 1);
  }
  fs.writeFileSync(conn, text);

  const rules = path.join(SRC, 'tabs/rules.js');
  let rtext = fs.readFileSync(rules, 'utf8');
  if (!rtext.includes('props.ruleQuery')) {
    rtext = rtext.replace("  var [query, setQuery] = useState('');",
      "  var [query, setQuery] = useState(props.ruleQuery || '');\n  useEffect(function () {\n    if (props.ruleQuery) setQuery(props.ruleQuery);\n  }, [props.ruleQuery]);", 1);
    rtext = rtext.replace("import { createElement, useCallback, useState } from '../react.js';",
      "import { createElement, useCallback, useEffect, useState } from '../react.js';", 1);
  }
  fs.writeFileSync(rules, rtext);
}



// Home: the kernel card links to the settings tab, and the per-group UDP
// button says why it is disabled.
{
  const file = path.join(SRC, 'tabs/home.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-kernel-settings')) {
    const onClick = [
      "            onClick: function () {",
      "              apiPost('/egress/check').then(function (result) {",
      "                var fieldLabel = { mixed: t('fieldMixedPort'), controller: t('fieldControllerPort'), mode: t('cardMode'), generation: t('egressGeneration') };",
      "                var changeText = result.changes && result.changes.length",
      "                  ? result.changes.map(function (change) { return (fieldLabel[change.field] || change.field) + ' ' + change.from + ' ' + String.fromCharCode(8594) + ' ' + change.to; }).join('  ')",
      "                  : (result.detail || t('egressDrift'));",
      "                props.notice('success', result.aligned ? t('egressCheckDone') : changeText);",
      "                props.refreshStatus();",
      "              }).catch(function (err) {",
      "                props.notice('error', normalizeError(err));",
      "              });",
      "            } }),",
    ].join("\n");
    const actions = [
      "        actions: createElement(Fragment, null,",
      "          createElement(Button, { variant: 'ghost', icon: 'refresh', label: t('egressCheck'), 'data-clash-egress-check': '1',",
      onClick,
      "          props.navigate",
      "            ? createElement(Button, { variant: 'ghost', icon: 'settings', label: t('kernelSettings'), 'data-clash-kernel-settings': '1',",
      "              onClick: function () { props.navigate('settings'); } })",
      "            : null",
      "        )",
    ].join("\n");
    text = text.replace("        icon: 'activity'\n      },", "        icon: 'activity',\n" + actions + "\n      },", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('"kernelSettings": "内核设置"')) {
    mtext = mtext.replace('"hintKernel": "控制 mihomo 内核进程",', '"egressGeneration": "代数", "egressCheck": "校验出口", "nodeQueryHint": "支持 delay>500、delay=timeout、delay=error、type=trojan", "showType": "显示协议", "showTypeOn": "点击隐藏协议与能力标签", "showTypeOff": "点击显示协议与能力标签", "groupTestUrl": "测速地址", "groupLocate": "定位当前节点", "groupLocateHint": "展开分组并滚动到当前选中的节点", "groupTestUrlHint": "为本组设置独立的延迟测试地址，留空则使用全局设置", "groupTestUrlPlaceholder": "http://cp.cloudflare.com/generate_204", "groupTestUrlInvalid": "测速地址无效，请填写 http(s) 链接",\n    "egressCheckDone": "出口策略已对齐",\n    "kernelSettings": "内核设置",\n    "hintKernel": "控制 mihomo 内核进程",');
  }
  if (!mtext.includes('"kernelSettings": "Core settings"')) {
    mtext = mtext.replace('"hintKernel": "Control the mihomo kernel process",', '"egressGeneration": "generation", "egressCheck": "Check egress", "nodeQueryHint": "Accepts delay>500, delay=timeout, delay=error and type=trojan", "showType": "Show protocol", "showTypeOn": "Click to hide protocol and capability tags", "showTypeOff": "Click to show protocol and capability tags", "groupTestUrl": "Test URL", "groupLocate": "Locate current node", "groupLocateHint": "Expand the group and scroll to the selected node", "groupTestUrlHint": "Override the latency test URL for this group; empty uses the global setting", "groupTestUrlInvalid": "Test URL is invalid; use an http(s) link", "groupTestUrlPlaceholder": "http://cp.cloudflare.com/generate_204", "groupTestUrlInvalid": "测速地址无效，请填写 http(s) 链接",\n    "egressCheckDone": "Egress policy is aligned",\n    "kernelSettings": "Core settings",\n    "hintKernel": "Control the mihomo kernel process",');
  }
  fs.writeFileSync(messages, mtext);
}

// Home: the "N rules" hint under the group selector opens the rules tab with
// that group as the query.
{
  const file = path.join(SRC, 'tabs/home.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-home-rule-link')) {
    const before = "            createElement('small', { className: 'clash-proxy-current-hint' },\n              (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +\n              (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))";
    const after = "            createElement('small', { className: 'clash-proxy-current-hint' },\n              props.focusRules\n                ? createElement('button', { type: 'button', className: 'clash-proxy-rule-link', 'data-clash-home-rule-link': encodeURIComponent(current.group.name),\n                  onClick: function () { props.focusRules(current.group.name); } },\n                  (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +\n                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))\n                : (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +\n                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))";
    if (text.includes(before)) text = text.replace(before, after, 1);
  }
  fs.writeFileSync(file, text);
}

// Rules page: show the match count and a query-aware empty hint.
{
  const file = path.join(SRC, 'tabs/rules.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-rule-count')) {
    text = text.replace("        onChange: function (event) { setTypeFilter(event.target.value); } })",
      "        onChange: function (event) { setTypeFilter(event.target.value); } }),\n      createElement('span', { className: 'clash-proxy-rule-count', 'data-clash-rule-count': String(filtered.length) },\n        filtered.length + ' / ' + rules.length)", 1);
    text = text.replace("      ? createElement(InboxState, { text: resource.error ? resource.error.message : resource.loading ? t('loading') : t('emptyInbox') })",
      "      ? createElement(InboxState, { text: resource.error ? resource.error.message : resource.loading ? t('loading') : query ? t('ruleNoMatch') + ': ' + query : t('emptyInbox') })", 1);
  }
  fs.writeFileSync(file, text);

  const messages = path.join(SRC, 'messages.js');
  let mtext = fs.readFileSync(messages, 'utf8');
  if (!mtext.includes('ruleNoMatch')) {
    mtext = mtext.replace('"ruleTypeAll": "全部类型",', '"ruleTypeAll": "全部类型",\n    "ruleNoMatch": "没有匹配的规则",');
    mtext = mtext.replace('"ruleTypeAll": "All types",', '"ruleTypeAll": "All types",\n    "ruleNoMatch": "no rule matched",');
  }
  fs.writeFileSync(messages, mtext);
}

// Panel: focusRules switches to the rules tab carrying the rule query.
{
  const file = path.join(SRC, 'panel.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('focusRules')) {
    text = text.replace("  var pageProps = {",
      "  var [ruleQuery, setRuleQuery] = useState('');\n  function focusRules(value) {\n    setRuleQuery(value || '');\n    setPage('rules');\n  }\n  var pageProps = {", 1);
    text = text.replace("    notice: showNotice,",
      "    notice: showNotice,\n    ruleQuery: ruleQuery,\n    focusRules: focusRules,", 1);
  }
  fs.writeFileSync(file, text);
}

// Styles for the inline rule link.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('clash-proxy-diag-log {')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-diag-logs { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--divider-color); }',\n  '.clash-proxy-diag-log { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }',\n  '.clash-proxy-diag-log-scope { flex: 0 0 auto; padding: 0 5px; border-radius: 4px; background: var(--background-color); color: var(--clash-text-3); }',\n  '.clash-proxy-diag-log-level { flex: 0 0 44px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',\n  '.clash-proxy-diag-log-msg { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',\n", 1);
  }
  if (!text.includes('clash-proxy-conn-rate-now')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-conn-rate { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; }',\n  '.clash-proxy-conn-rate-now { font-variant-numeric: tabular-nums; }',\n  '.clash-proxy-conn-rate-total { font-size: 11px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',\n", 1);
  }
  if (!text.includes('clash-proxy-filter-clear')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-filter-clear { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--background-color); color: var(--clash-text-3); cursor: pointer; }',\n  '.clash-proxy-filter-clear:hover { color: var(--clash-text-1); border-color: var(--primary-main); }',\n", 1);
  }
  if (!text.includes('clash-proxy-rule-count')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-rule-count { margin-left: auto; font-size: 12px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',\n", 1);
  }
  if (!text.includes('clash-proxy-rule-link')) {
    text = text.replace('"export let PANEL_CSS = [\n',
      "\"export let PANEL_CSS = [\n  '.clash-proxy-rule-link { padding: 0; border: 0; background: none; color: var(--clash-primary); font: inherit; cursor: pointer; text-align: left; }',\n  '.clash-proxy-rule-link:hover { text-decoration: underline; }',\n", 1);
  }
  fs.writeFileSync(file, text);
}

// Copy for the node menu.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('nodeMenuTest')) {
    text = text.replace('"sortDefault": "', '"nodeMenuTest": "测试延迟",\n    "nodeMenuCopy": "复制节点名",\n    "nodeMenuSelect": "设为当前",\n    "nodeMenuCopied": "已复制节点名",\n    "sortDefault": "');
    text = text.replace('"sortDefault": "', '"nodeMenuTest": "Test latency",\n    "nodeMenuCopy": "Copy name",\n    "nodeMenuSelect": "Use this node",\n    "nodeMenuCopied": "node name copied",\n    "sortDefault": "');
  }
  fs.writeFileSync(file, text);
}

// Menu styling.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('clash-proxy-node-menu')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-node-menu{position:fixed;z-index:40;display:flex;flex-direction:column;min-width:140px;padding:4px;border-radius:8px;border:1px solid var(--clash-border);background:var(--clash-bg-card);box-shadow:0 8px 24px rgba(0,0,0,0.28);} .clash-proxy-node-menu-item{appearance:none;border:0;background:transparent;color:var(--clash-text);font-family:inherit;font-size:12px;text-align:left;padding:6px 8px;border-radius:6px;cursor:pointer;} .clash-proxy-node-menu-item:hover{background:var(--clash-bg-hover);}',",1);
  }
  fs.writeFileSync(file, text);
}

// External links in the panel header.
{
  const file = path.join(SRC, 'panel.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('openExternal')) {
    text = text.replace("import { cx", "import { CLASH_DOCS, PROJECT_REPO, TELEGRAM_CHANNEL, openExternal } from './lib/open-external.js';\nimport { cx", 1);
    text = text.replace(`          page === 'settings' ? [
            createElement(Button, { key: 'manual', iconOnly: true, icon: 'help', label: t('titleTest'), onClick: function () { changePage('test'); } }),
            createElement(Button, { key: 'feedback', iconOnly: true, icon: 'telegram', label: t('titleLogs'), onClick: function () { changePage('logs'); } }),
            createElement(Button, { key: 'github', iconOnly: true, icon: 'github', label: t('titleSettings'), onClick: function () {} })
          ] : null,`,
`          page === 'settings' ? pageLinks : null,`);
    text = text.replace(`          page === 'home' ? [
            createElement(Button, { key: 'help', iconOnly: true, icon: 'help', label: t('titleTest'), onClick: function () { changePage('test'); } }),
            createElement(Button, { key: 'feedback', iconOnly: true, icon: 'telegram', label: t('titleLogs'), onClick: function () { changePage('logs'); } }),
            createElement(Button, { key: 'github', iconOnly: true, icon: 'github', label: t('titleSettings'), onClick: function () { changePage('settings'); } })
          ] : null,`,
`          page === 'home' ? pageLinks : null,`);
    text = text.replace(`    createElement('main', { className: 'clash-proxy-main' },`,
`    createElement('main', { className: 'clash-proxy-main' },`);
    // pageLinks is derived from the translator so it follows the active language.
    if (!text.includes('var pageLinks')) {
      text = text.replace(`  var accentStyle = accent ?`,
`  var pageLinks = [
    createElement(Button, { key: 'docs', iconOnly: true, icon: 'help', label: t('openDocs'), onClick: function () { openExternal(CLASH_DOCS); } }),
    createElement(Button, { key: 'telegram', iconOnly: true, icon: 'telegram', label: t('openTelegram'), onClick: function () { openExternal(TELEGRAM_CHANNEL); } }),
    createElement(Button, { key: 'github', iconOnly: true, icon: 'github', label: t('openRepo'), onClick: function () { openExternal(PROJECT_REPO); } })
  ];
  var accentStyle = accent ?`);
    }
  }
  fs.writeFileSync(file, text);
}

// Copy for the external links.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('openDocs')) {
    text = text.replace('"sortDefault": "', '"openDocs": "打开文档",\n    "openTelegram": "打开 Telegram 频道",\n    "openRepo": "打开项目仓库",\n    "sortDefault": "');
    text = text.replace('"sortDefault": "', '"openDocs": "Open the docs",\n    "openTelegram": "Open the Telegram channel",\n    "openRepo": "Open the project repository",\n    "sortDefault": "');
  }
  fs.writeFileSync(file, text);
}

// Tunnels row navigates to the page that shows them.
{
  const file = path.join(SRC, 'tabs/settings.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('trafficTunnels') && !text.includes("navigate('proxies')")) {
    text = text.replace("label: t('configure'), onClick: function () {} }) })", "label: t('configure'), onClick: function () { if (props.navigate) props.navigate('proxies'); } }) })");
  }
  fs.writeFileSync(file, text);
}

// Collapse byte-identical duplicated import lines left by overlapping injections.
{
  for (const name of fs.readdirSync(SRC)) {
    if (!name.endsWith('.js')) continue;
    const file = path.join(SRC, name);
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    const seen = new Set();
    const kept = [];
    for (const line of lines) {
      if (/^import .+ from '.+';$/.test(line)) {
        if (seen.has(line)) continue;
        seen.add(line);
      }
      kept.push(line);
    }
    if (kept.length !== lines.length) fs.writeFileSync(file, kept.join('\n'));
  }
}

// Loading accepts a pre-translated label so callers need not pass `t`.
{
  const file = path.join(SRC, 'primitives.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes("props.text || props.t('loading')")) {
    text = text.replace(
      "createElement('span', null, props.text || props.t('loading'))",
      "createElement('span', null, props.text || props.label || (typeof props.t === 'function' ? props.t('loading') : ''))");
    fs.writeFileSync(file, text);
  }
}

// Empty states accept a title and a hint, matching how pages describe them.
{
  const file = path.join(SRC, 'primitives.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes("props.text === undefined ? props.t('emptyGeneric')") && !text.includes('clash-proxy-empty-title')) {
    text = text.replace(
      `export function EmptyState(props) {
  return createElement('div', { className: 'clash-proxy-empty' }, props.text === undefined ? props.t('emptyGeneric') : props.text);
}`,
`export function EmptyState(props) {
  var say = typeof props.t === 'function' ? props.t : function (key) { return key; };
  var title = props.title === undefined ? null : props.title;
  var hint = props.hint === undefined ? null : props.hint;
  var text = props.text === undefined ? null : props.text;
  if (!title && !hint && text === null) return createElement('div', { className: 'clash-proxy-empty' }, say('emptyGeneric'));
  return createElement('div', { className: cx('clash-proxy-empty', title || hint ? 'is-rich' : null) },
    props.icon ? createElement(Glyph, { name: props.icon, size: 18 }) : null,
    title ? createElement('div', { className: 'clash-proxy-empty-title' }, title) : null,
    hint ? createElement('div', { className: 'clash-proxy-empty-hint' }, hint) : null,
    text === null ? null : createElement('div', { className: 'clash-proxy-empty-text' }, text)
  );
}`);
    fs.writeFileSync(file, text);
  }
}

// KV rows may carry a title so a drifted value can explain itself on hover.
{
  const file = path.join(SRC, 'primitives.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('function KV(props)') && !text.includes('props.kvTitle')) {
    text = text.replace(
      "return createElement('div', { className: cx('clash-proxy-kv', props.className) },",
      "return createElement('div', { className: cx('clash-proxy-kv', props.className), title: typeof props.kvTitle === 'string' && props.kvTitle ? props.kvTitle : undefined },");
    fs.writeFileSync(file, text);
  }
}

// Buttons must forward data-* attributes to the DOM.
{
  const file = path.join(SRC, 'primitives.js');
  let text = fs.readFileSync(file, 'utf8');
  if (text.includes('function Button(props)') && !text.includes('dataAttributes(props)')) {
    text = text.replace(`export function Button(props) {
  var variant = props.variant || 'default';
  return createElement('button', {`,
`function dataAttributes(props) {
  var extra = {};
  for (var key in props) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
    if (key.indexOf('data-') === 0) extra[key] = props[key];
  }
  return extra;
}

export function Button(props) {
  var variant = props.variant || 'default';
  return createElement('button', Object.assign({`);
    text = text.replace(`    'data-clash-busy': props.busy ? 'true' : undefined,
    onClick: props.disabled || props.busy ? undefined : props.onClick
  },`,
`    'data-clash-busy': props.busy ? 'true' : undefined,
    onClick: props.disabled || props.busy ? undefined : props.onClick
  }, dataAttributes(props)),`);
  }
  fs.writeFileSync(file, text);
}

// Node filtering runs through a tested helper.
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('visibleNodeChips')) {
    text = text.replace("import { sortNodes } from '../lib/ordering.js';", "import { sortNodes, visibleNodeChips } from '../lib/ordering.js';\nimport { matchNode } from '../lib/node-filter.js';\nimport { flagChips } from '../groups.js';");
    text = text.replace(`    if (searchGroup === group.name && nodeQuery) {
      nodes = nodes.filter(function (node) { return includesText(node.name, nodeQuery); });
    }
    if (hideUnavailable[group.name]) {
      nodes = nodes.filter(function (node) { return (groupNodeDelay(overlay, group.name, node) || 0) > 0; });
    }`,
`    if ((searchGroup === group.name && nodeQuery) || hideUnavailable[group.name]) {
      nodes = visibleNodeChips(nodes, {
        matcher: searchGroup === group.name && nodeQuery
          ? function (node) { return matchNode(node, nodeQuery, { delayOf: function (entry) { return groupNodeDelay(overlay, group.name, entry); } }); }
          : undefined,
        query: searchGroup === group.name ? nodeQuery : '',
        matches: includesText,
        hideUnavailable: !!hideUnavailable[group.name],
        delayOf: function (node) { return groupNodeDelay(overlay, group.name, node); }
      });
    }`);
    text = text.replace("value: nodeQuery, placeholder: t('findNode'), ariaLabel: t('findNode'),",
      "value: nodeQuery, placeholder: t('findNode'), ariaLabel: t('findNode'), title: t('nodeQueryHint'),");
  }
  fs.writeFileSync(file, text);
}

// Per-group head state: sorting and filtering follow the reference implementation,
// where each group carries its own sort type and search text.
{
  const file = path.join(SRC, 'tabs', 'proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('headStates')) {
    text = text.replace("import { sortNodes, visibleNodeChips } from '../lib/ordering.js';",
      "import { sortNodes, visibleNodeChips } from '../lib/ordering.js';\nimport { activeFilter, HEAD_STATE_KEY, headStateOf, headStatesUnder, nextSortType, patchHeadState, readHeadStateStore, withHeadStates, writeHeadStateStore } from '../lib/head-state.js';\nimport { createDebouncer, FILTER_DEBOUNCE_MS } from '../lib/debounce.js';\nimport { compileMatcher } from '../lib/filter.js';");
    text = text.replace("  var [globalSort, setGlobalSort] = useState(0);",
`  var [globalSort, setGlobalSort] = useState(0);
  var [headStates, setHeadStates] = useState({});
  var headOf = function (name) { return headStateOf(headStates, name); };
  var patchHead = function (name, patch) { setHeadStates(function (prev) { return patchHeadState(prev, name, patch); }); };
  var [filterDrafts, setFilterDrafts] = useState({});
  var filterDebounce = useRef(null);
  var filterDebouncer = function () {
    if (!filterDebounce.current) {
      filterDebounce.current = createDebouncer({
        wait: FILTER_DEBOUNCE_MS,
        onRun: function (entry) {
          if (entry) setHeadStates(function (prev) { return patchHeadState(prev, entry.name, { filterText: entry.text }); });
        }
      });
    }
    return filterDebounce.current;
  };
  var headStore = useRef(null);
  var liveRef = useRef({ heads: {}, drafts: {} });
  var profileKey = (props.status && props.status.profile) || '';
  var safeStorage = function () { try { return window.localStorage; } catch (error) { return null; } };
  var persistHeads = function (heads) {
    if (!profileKey || !headStore.current) return;
    headStore.current = withHeadStates(headStore.current, profileKey, heads);
    writeHeadStateStore(safeStorage(), HEAD_STATE_KEY, headStore.current);
  };
  useEffect(function () {
    headStore.current = readHeadStateStore(safeStorage(), HEAD_STATE_KEY);
    setHeadStates(headStatesUnder(headStore.current, profileKey));
    setFilterDrafts({});
  }, [profileKey]);
  useEffect(function () { persistHeads(headStates); }, [headStates, profileKey]);
  useEffect(function () { return function () {
    var live = liveRef.current;
    var pending = {};
    Object.keys(live.drafts || {}).forEach(function (name) {
      pending[name] = Object.assign({}, live.heads[name], { filterText: live.drafts[name] });
    });
    if (filterDebounce.current) filterDebounce.current.cancel();
    if (Object.keys(pending).length) {
      var merged = Object.assign({}, live.heads);
      Object.keys(pending).forEach(function (name) { merged[name] = pending[name]; });
      persistHeads(merged);
    }
  }; }, [profileKey]);
  liveRef.current = { heads: headStates, drafts: filterDrafts };
  var writeFilter = function (name, text) {
    setFilterDrafts(function (prev) { var next = Object.assign({}, prev); next[name] = text; return next; });
    filterDebouncer().run({ name: name, text: text });
  };
  var closeFilter = function (name) {
    var draft = filterDrafts[name];
    if (typeof draft === 'string') {
      setHeadStates(function (prev) { return patchHeadState(prev, name, { filterText: draft, textState: null }); });
      setFilterDrafts(function (prev) { var next = Object.assign({}, prev); delete next[name]; return next; });
      if (filterDebounce.current) filterDebounce.current.cancel();
    } else {
      patchHead(name, { textState: null });
    }
  };`);
    text = text.replace(`    if (globalSort === 1) nodes = sortNodes(nodes, 'delay', function (node) { return groupNodeDelay(overlay, group.name, node); });
    if (globalSort === 2) nodes = sortNodes(nodes, 'name');
    var nodeCount = group.nodes.length;
    if (sortGroups[group.name]) nodes = nodes.slice().sort(function (a, b) {
      return (groupNodeDelay(overlay, group.name, a) || Infinity) - (groupNodeDelay(overlay, group.name, b) || Infinity);
    });`,
`    var head = headOf(group.name);
    var sortType = head.sortType || globalSort;
    if (sortType === 1) nodes = sortNodes(nodes, 'delay', function (node) { return groupNodeDelay(overlay, group.name, node); });
    if (sortType === 2) nodes = sortNodes(nodes, 'name');
    var nodeCount = group.nodes.length;
    var applied = activeFilter(head);`);
    text = text.replace(`    if ((searchGroup === group.name && nodeQuery) || hideUnavailable[group.name]) {
      nodes = visibleNodeChips(nodes, {
        matcher: searchGroup === group.name && nodeQuery
          ? function (node) { return matchNode(node, nodeQuery, { delayOf: function (entry) { return groupNodeDelay(overlay, group.name, entry); } }); }
          : undefined,
        query: searchGroup === group.name ? nodeQuery : '',
        matches: includesText,
        hideUnavailable: !!hideUnavailable[group.name],
        delayOf: function (node) { return groupNodeDelay(overlay, group.name, node); }
      });
    }`,
`    if (applied || hideUnavailable[group.name]) {
      nodes = visibleNodeChips(nodes, {
        matcher: applied
          ? function (node) { return matchNode(node, applied.query, {
              delayOf: function (entry) { return groupNodeDelay(overlay, group.name, entry); },
              matches: function (line, needle) { return compileMatcher(needle, applied.flags)(String(line)); }
            }); }
          : undefined,
        hideUnavailable: !!hideUnavailable[group.name],
        delayOf: function (node) { return groupNodeDelay(overlay, group.name, node); }
      });
    }`);
    text = text.replace(`            onClick: function () {
              setSortGroups(Object.assign({}, sortGroups, { [group.name]: !sortGroups[group.name] }));
              if (!expanded) toggleGroup(group.name);
            } }),`,
`            onClick: function () {
              patchHead(group.name, { sortType: nextSortType(headOf(group.name).sortType) });
              if (!expanded) toggleGroup(group.name);
            } }),`);
    text = text.replace(`      expanded && searchGroup === group.name ? createElement(Input, {
        value: nodeQuery, placeholder: t('findNode'), ariaLabel: t('findNode'), title: t('nodeQueryHint'),
        onChange: function (event) { setNodeQuery(event.target.value); }
      }) : null,`,
`      expanded && head.textState === 'filter' ? createElement(Input, {
        value: typeof filterDrafts[group.name] === 'string' ? filterDrafts[group.name] : head.filterText,
        placeholder: t('findNode'), ariaLabel: t('findNode'), title: t('nodeQueryHint'), 'data-clash-filter': group.name,
        onChange: function (event) { writeFilter(group.name, event.target.value); }
      }) : null,
      expanded && head.textState === 'url' ? createElement(Input, {
        value: head.testUrl || '', placeholder: t('groupTestUrlPlaceholder'), ariaLabel: t('groupTestUrl'), title: t('groupTestUrlHint'),
        onChange: function (event) { patchHead(group.name, { testUrl: event.target.value }); }
      }) : null,`);
    text = text.replace(`            onClick: function () {
              if (!expanded) toggleGroup(group.name);
              setSearchGroup(searchGroup === group.name ? '' : group.name);
              setNodeQuery('');
            } }),`,
`            onClick: function () {
              if (!expanded) toggleGroup(group.name);
              if (headOf(group.name).textState === 'filter') closeFilter(group.name);
              else patchHead(group.name, { textState: 'filter' });
            } }),`);
    text = text.replace(`          createElement(Button, { icon: 'search', iconOnly: true, label: t('findNode'),`,
`          createElement(Button, { icon: head.textState === 'url' ? 'eyeOff' : 'wifiTest', iconOnly: true, label: t('groupTestUrl'), 'data-clash-test-url': head.textState === 'url' ? 'open' : 'closed',
            title: t('groupTestUrlHint'),
            onClick: function () {
              if (!expanded) toggleGroup(group.name);
              patchHead(group.name, { textState: headOf(group.name).textState === 'url' ? null : 'url' });
            } }),
          createElement(Button, { icon: 'search', iconOnly: true, label: t('findNode'),`);
    text = text.replace(`        createElement(Chip, { label: (child && child.type) || t('groupChildren'), tone: 'primary' })`,
`        headOf(groupName).showType === false ? null : createElement(Chip, { label: (child && child.type) || t('groupChildren'), tone: 'primary' }),
        headOf(groupName).showType === false ? null : flagChips(currentMember).map(function (chip, index) {
          return createElement(Chip, { key: 'mini-flag-' + index, label: chip });
        })`);
    text = text.replace(`    var nowText = childGroup ? childGroup.now : '';`,
`    var nowText = childGroup ? childGroup.now : '';
    var currentMember = null;
    if (childGroup && Array.isArray(childGroup.nodes)) {
      for (var index = 0; index < childGroup.nodes.length; index += 1) {
        if (childGroup.nodes[index].name === nowText) { currentMember = childGroup.nodes[index]; break; }
      }
    }`);
    text = text.replace(`      createElement('div', { className: 'clash-proxy-mini-meta' },
        createElement('span', null, t('now')),`,
`      createElement('div', { className: 'clash-proxy-mini-meta' },
        headOf(groupName).showType === false ? null : createElement('span', null, t('now')),`);
    text = text.replace(`        createElement(LabelText, { value: nowText || t('noneDash'), className: 'clash-proxy-mini-now' }),`,
`        headOf(groupName).showType === false ? null : createElement(LabelText, { value: nowText || t('noneDash'), className: 'clash-proxy-mini-now' }),`);
    text = text.replace(`      createElement('div', { className: 'clash-proxy-node-chips' },
        nodeChips(node).map(function (chip, index) {
          return createElement(Chip, { key: chip + index, label: chip });
        })
      )`,
`      headOf(group.name).showType === false ? null : createElement('div', { className: 'clash-proxy-node-chips' },
        nodeChips(node).map(function (chip, index) {
          return createElement(Chip, { key: chip + index, label: chip });
        })
      )`);
    text = text.replace(`          createElement(Button, { icon: 'eyeOff', iconOnly: true, label: t('hideUnavailable'),`,
`          createElement(Button, { icon: head.showType === false ? 'eyeOff' : 'eye', iconOnly: true, label: t('showType'), 'data-clash-show-type': head.showType === false ? 'off' : 'on',
            title: t(head.showType === false ? 'showTypeOff' : 'showTypeOn'),
            onClick: function () { patchHead(group.name, { showType: headOf(group.name).showType === false }); } }),
          createElement(Button, { icon: 'eyeOff', iconOnly: true, label: t('hideUnavailable'),`);
    text = text.replace("    apiPost('/proxies/delay', { group: groupName }).then(function (result) {",
`    var groupUrl = String(headOf(groupName).testUrl || '').trim();
    if (groupUrl && !isHttpUrl(groupUrl)) {
      props.notice('warning', t('groupTestUrlInvalid'));
      patchHead(groupName, { textState: 'url' });
      setTesting(function (previous) { var next = Object.assign({}, previous); delete next[groupName]; return next; });
      return;
    }
    apiPost('/proxies/delay', groupUrl ? { group: groupName, url: groupUrl } : { group: groupName }).then(function (result) {`);
    text = text.replace(`          createElement(Button, { icon: 'sort', iconOnly: true, label: t('sortNodes'),`,
`          createElement(Button, { icon: ['sort', 'history', 'sort'][sortType], iconOnly: true,
            label: [t('sortDefault'), t('sortDelay'), t('sortName')][sortType], 'data-clash-group-sort': String(sortType),`);
    text = text.replace("import { createDebouncer, FILTER_DEBOUNCE_MS } from '../lib/debounce.js';",
"import { createDebouncer, FILTER_DEBOUNCE_MS } from '../lib/debounce.js';\nimport { isHttpUrl } from '../lib/url.js';")
    text = text.replace("  var [sortGroups, setSortGroups] = useState({});", "");
    text = text.replace("  var [searchGroup, setSearchGroup] = useState('');", "");
    text = text.replace("  var [nodeQuery, setNodeQuery] = useState('');", "");
  }
  fs.writeFileSync(file, text);
}

// Connection rate cells delegate to lib/conn-view.js so they stay unit tested.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  const stale = `export function speedCell(entry, key, t) {
  var rate = entry[key];
  var total = key === 'upSpeed' ? entry.upload : entry.download;
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rate === null || rate === undefined ? t('noneDash') : formatBytes(rate) + '/s'),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, formatBytes(total) || t('noneDash')));
}`;
  const fresh = `export function speedCell(entry, key, t) {
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rateText(entry[key], t('noneDash'))),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, totalText(rateTotal(entry, key), t('noneDash'))));
}`;
  if (text.includes(stale)) text = text.replace(stale, fresh);
  if (!text.includes("from '../lib/conn-view.js'")) {
    text = text.replace("import { orderConnections } from '../lib/ordering.js';",
      "import { orderConnections } from '../lib/ordering.js';\nimport { rateText, rateTotal, totalText } from '../lib/conn-view.js';");
  }
  fs.writeFileSync(file, text);
}

// Connection rate cells and chain labels delegate to lib/conn-view.js.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  const stale = `export function speedCell(entry, key, t) {
  var rate = entry[key];
  var total = key === 'upSpeed' ? entry.upload : entry.download;
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rate === null || rate === undefined ? t('noneDash') : formatBytes(rate) + '/s'),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, formatBytes(total) || t('noneDash')));
}`;
  const fresh = `export function speedCell(entry, key, t) {
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rateText(entry[key], t('noneDash'))),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, totalText(rateTotal(entry, key), t('noneDash'))));
}`;
  const staleChain = `export function connectionChainText(entry) {
  var chains = entry && entry.chains ? entry.chains : [];
  if (!chains.length) return '';
  var labels = [];
  for (var i = 0; i < chains.length; i += 1) labels.push(plainLabel(chains[i]));
  return labels.join(' \u203A ');
}`;
  const freshChain = `export function connectionChainText(entry) {
  var text = chainText(entry, ' \u203A ', plainLabel);
  return text === CONN_CHAIN_EMPTY ? '' : text;
}`;
  if (text.includes(stale)) text = text.replace(stale, fresh);
  if (text.includes(staleChain)) text = text.replace(staleChain, freshChain);
  const importLine = "import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';";
  text = text.split('\n').filter((line) => !line.includes("from '../lib/conn-view.js'")).join('\n');
  text = text.replace("import { orderConnections } from '../lib/ordering.js';",
    "import { orderConnections } from '../lib/ordering.js';\n" + importLine);
  fs.writeFileSync(file, text);
}

// Rule filtering and the search matcher live in lib/filter.js so they stay tested.
{
  const connFile = path.join(SRC, 'tabs', 'connections.js');
  let conn = fs.readFileSync(connFile, 'utf8');
  const staleMatcher = `export function filterMatcher(query, flags) {
  var pattern = query.trim();
  if (!pattern) return function () { return true; };
  if (!flags.regex) pattern = pattern.replace(/[.*+?$\\{\\}()|[\\]\\\\]/g, '\\\\$&');
  if (flags.whole) pattern = '(?:^|\\\\W)(?:' + pattern + ')(?=$|\\\\W)';
  try {
    var regex = new RegExp(pattern, flags.sensitive ? '' : 'i');
    return function (value) { return regex.test(String(value || '')); };
  } catch (error) {
    return function () { return false; };
  }
}`;
  const freshMatcher = `export function filterMatcher(query, flags) {
  return compileMatcher(query, flags);
}`;
  if (conn.includes(staleMatcher)) conn = conn.replace(staleMatcher, freshMatcher);
  conn = conn.split('\n').filter((line) => !line.includes("from '../lib/filter.js'")).join('\n');
  conn = conn.replace("import { orderConnections } from '../lib/ordering.js';",
    "import { orderConnections } from '../lib/ordering.js';\nimport { compileMatcher } from '../lib/filter.js';");
  fs.writeFileSync(connFile, conn);

  const rulesFile = path.join(SRC, 'tabs', 'rules.js');
  let rules = fs.readFileSync(rulesFile, 'utf8');
  const staleFilter = `  var filtered = rules.filter(function (rule) { return (!activeType || rule.type === activeType) && (matches(rule.type) || matches(rule.payload) || matches(rule.proxy)); });`;
  const freshFilter = `  var filtered = filterRules(rules, { query: query, flags: flags, type: activeType });`;
  if (rules.includes(staleFilter)) rules = rules.replace(staleFilter, freshFilter);
  rules = rules.split('\n').filter((line) => !line.includes("from '../lib/filter.js'")).join('\n');
  rules = rules.replace("import { effectiveFilter } from '../lib/ordering.js';",
    "import { effectiveFilter } from '../lib/ordering.js';\nimport { filterRules } from '../lib/filter.js';");
  fs.writeFileSync(rulesFile, rules);
}

// Log filtering lives in lib/log-filter.js so the level/scope/query mix stays tested.
{
  const file = path.join(SRC, 'tabs', 'logs.js');
  let text = fs.readFileSync(file, 'utf8');
  const stale = `  var lines = normalizeLogs(resource.data).lines;
  var hidden = new Map();
  cleared.forEach(function (line) { hidden.set(line, (hidden.get(line) || 0) + 1); });
  var matchLevel = level === 'warning' ? 'warn' : level;
  var matches = filterMatcher(query, flags);
  var visible = lines.filter(function (line) {
    var count = hidden.get(line);
    if (!count) return true;
    hidden.set(line, count - 1);
    return false;
  }).map(parseLogLine).filter(function (entry) {
    return (level === 'all' || entry.level === matchLevel) && matches(entry.message);
  });
  if (activeScope) visible = visible.filter(function (entry) { return entry.scope === activeScope; });
  if (newestFirst) visible.reverse();`;
  const fresh = `  var lines = normalizeLogs(resource.data).lines;
  var visible = filterLogEntries(lines, {
    cleared: cleared, level: level, scope: activeScope, newestFirst: newestFirst,
    matches: filterMatcher(query, flags), parse: parseLogLine
  });`;
  if (text.includes(stale)) text = text.replace(stale, fresh);
  text = text.split('\n').filter((line) => !line.includes("from '../lib/log-filter.js'")).join('\n');
  text = text.replace("import { exportText } from '../lib/download.js';",
    "import { exportText } from '../lib/download.js';\nimport { filterLogEntries } from '../lib/log-filter.js';");
  fs.writeFileSync(file, text);
}

// Settings form conversion, validation and diffing live in lib/settings-form.js.
{
  const file = path.join(SRC, 'tabs', 'settings.js');
  let text = fs.readFileSync(file, 'utf8');

  const formMatch = text.match(/export function formFromConfig\(config\) \{\n(?:[^\n]*\n)*?\}\n/);
  if (formMatch) text = text.replace(formMatch[0], `export function formFromConfig(config) {
  return settingsFormFromConfig(config);
}
`);

  const splitMatch = text.match(/export function splitNoProxyList\(text\) \{\n(?:[^\n]*\n)*?\}\n/);
  if (splitMatch) text = text.replace(splitMatch[0], `export function splitNoProxyList(text) {
  return settingsSplitNoProxyList(text);
}
`);

  const validateMatch = text.match(/  function validate\(\) \{\n(?:[^\n]*\n)*?  \}\n/);
  if (validateMatch) text = text.replace(validateMatch[0], `  function validate() {
    return validateForm(form, t);
  }
`);

  const buildMatch = text.match(/  function buildPayload\(\) \{\n(?:[^\n]*\n)*?    return payload;\n  \}\n/);
  if (buildMatch) text = text.replace(buildMatch[0], `  function buildPayload() {
    return buildPayloadFromForm(form, initial, isEditable);
  }
`);

  text = text.split('\n').filter((line) => !line.includes("from '../lib/settings-form.js'")).join('\n');
  text = text.replace("import { dirOfFile } from '../lib/paths.js';",
    "import { dirOfFile } from '../lib/paths.js';\nimport { buildPayload as buildPayloadFromForm, formFromConfig as settingsFormFromConfig, splitNoProxyList as settingsSplitNoProxyList, validateForm } from '../lib/settings-form.js';");
  fs.writeFileSync(file, text);
}

// Connections layout persists through /config (the state used to be in-memory only).
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  const anchor = "  var [layout, setLayout] = useState('table');";
  const injected = `  var [layout, setLayout] = useState('table');
  var layoutLoaded = useRef(false);
  useEffect(function () {
    if (layoutLoaded.current) return undefined;
    layoutLoaded.current = true;
    apiGet('/config').then(function (result) {
      var saved = result && result.data && result.data.connectionsLayout;
      if (saved === 'table' || saved === 'list') setLayout(saved);
    }).catch(function () {});
    return undefined;
  }, []);
  function changeLayout(next) {
    setLayout(next);
    apiPost('/config', { connectionsLayout: next }).catch(function () {});
  }`;
  if (text.includes(anchor) && !text.includes('changeLayout')) text = text.replace(anchor, injected);
  if (text.includes('onChange: setLayout')) text = text.replace('onChange: setLayout', 'onChange: changeLayout');
  if (!text.includes('useRef,') && !text.includes(', useRef')) {
    text = text.replace("import { Fragment, createElement, useCallback, useState } from '../react.js';",
      "import { Fragment, createElement, useCallback, useEffect, useRef, useState } from '../react.js';");
  }
  fs.writeFileSync(file, text);
}

// Proxies page: the head card shares the per-group head state with the group rows.
{
  const file = path.join(SRC, 'tabs', 'proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  const legacy = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),";
  const wired = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),";
  if (text.includes(legacy)) {
    text = text.replace(legacy, wired);
    fs.writeFileSync(file, text);
  }
}

// Proxy members inherit type, delay and capability flags from the node registry.
// The reference resolves member details from the full proxy view (`memberDetails`),
// so a group whose `all` is a plain name list still knows its members' flags.
{
  const file = path.join(SRC, 'normalize.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('function memberOf(')) {
    const helpers = [
      "var FLAG_KEYS = ['udp', 'xudp', 'tfo', 'mptcp', 'smux'];",
      '',
      'function memberOf(node, registry) {',
      "  var nodeName = '';",
      "  if (typeof node === 'string') nodeName = node;",
      '  else if (isObject(node)) nodeName = nonEmptyString(node.name);',
      '  if (!nodeName) return null;',
      '  var known = isObject(registry[nodeName]) ? registry[nodeName] : null;',
      '  var delay = null;',
      '  if (isObject(node) && typeof node.delay === \'number\' && isFinite(node.delay)) delay = node.delay;',
      '  if (delay === null && known && typeof known.delay === \'number\' && isFinite(known.delay)) delay = known.delay;',
      "  var type = isObject(node) ? nonEmptyString(node.type) : '';",
      '  if (!type && known) type = nonEmptyString(known.type);',
      '  var member = { name: nodeName, type: type, delay: delay };',
      '  FLAG_KEYS.forEach(function (flag) {',
      '    var value = isObject(node) && typeof node[flag] === \'boolean\' ? node[flag] : (known ? known[flag] === true : false);',
      '    if (value) member[flag] = true;',
      '  });',
      '  return member;',
      '}',
      '',
    ].join('\n');
    text = text.replace('export function normalizeProxies(data) {', helpers + 'export function normalizeProxies(data) {');
    text = text.replace('  var source = Array.isArray(data.groups) ? data.groups : [];',
      '  var registry = isObject(data.nodes) ? data.nodes : {};\n  var source = Array.isArray(data.groups) ? data.groups : [];');
    const start = text.indexOf('    list.forEach(function (node) {');
    const stop = start < 0 ? -1 : text.indexOf('    });', start);
    if (start >= 0 && stop > start) {
      const replacement = [
        '    list.forEach(function (node) {',
        '      var member = memberOf(node, registry);',
        '      if (member) nodes.push(member);',
        '    });',
      ].join('\n');
      text = text.slice(0, start) + replacement + text.slice(stop + '    });'.length);
    }
    fs.writeFileSync(file, text);
  }
}

// Capability chips for a single member, shared by the node rows and the mini rows.
{
  const file = path.join(SRC, 'groups.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('export function flagChips(')) {
    const helper = [
      '// Capability chips only; the protocol chip is rendered separately.',
      'export function flagChips(node) {',
      '  var chips = [];',
      "  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {",
      "    if (node && node[flag] === true) chips.push(flag.toUpperCase());",
      '  });',
      '  return chips;',
      '}',
      '',
      '',
    ].join('\n');
    text = text.replace('export function nodeChips(node) {', helper + 'export function nodeChips(node) {');
    fs.writeFileSync(file, text);
  }
}

// Group toolbar: jump to the selected node (reference `handleLocation` scrolls
// the rendered list to the member matching `group.now`).
{
  const file = path.join(SRC, 'tabs/proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-locate')) {
    text = text.replace('  function toggleGroup(name) {',
`  function locateNode(groupName) {
    setExpandedGroups(function (previous) {
      if (previous[groupName]) return previous;
      var next = Object.assign({}, previous);
      next[groupName] = true;
      return next;
    });
    var section = sectionRefs.current && sectionRefs.current[groupName];
    if (!section || !section.querySelector) return;
    var target = section.querySelector('.clash-proxy-node.is-selected') || section.querySelector('.clash-proxy-node');
    if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function toggleGroup(name) {`, 1);
    text = text.replace(`          createElement(Button, { icon: ['sort', 'history', 'sort'][sortType], iconOnly: true,`,
`          createElement(Button, { icon: 'directions', iconOnly: true, label: t('groupLocate'), 'data-clash-locate': group.name,
            title: t('groupLocateHint'),
            onClick: function () { locateNode(group.name); } }),
          createElement(Button, { icon: ['sort', 'history', 'sort'][sortType], iconOnly: true,`);
    fs.writeFileSync(file, text);
  }
}

// Closed connections: the controller only reports live ones, so the page keeps a
// bounded local history (reference `use-connection-data.ts` keeps the last 500).
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('trackClosed(')) {
    text = text.replace("import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';",
      "import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';\nimport { closedSummary, trackClosed } from '../lib/conn-history.js';");
    text = text.replace('  var [orderKey, setOrderKey] = useState(\'default\');',
`  var [orderKey, setOrderKey] = useState('default');
  var [connTab, setConnTab] = useState('active');
  var [closedList, setClosedList] = useState([]);
  var activeRef = useRef([]);
  var closedRef = useRef([]);`);
    text = text.replace("  var payload = normalizeConnections(resource.data);\n  var connections = payload.connections || [];",
`  var payload = normalizeConnections(resource.data);
  var connections = payload.connections || [];
  useEffect(function () {
    if (!resource.data) return undefined;
    var tracked = trackClosed(activeRef.current, connections, closedRef.current);
    activeRef.current = connections;
    closedRef.current = tracked.closed;
    var next = tracked.closed;
    setClosedList(function (previous) { return (previous.length === next.length && previous.every(function (entry, index) { return entry.id === next[index].id; })) ? previous : next; });
  }, [resource.data]);`);
    text = text.replace("  visible = orderConnections(visible, netFilter, orderKey);",
`  if (connTab === 'closed') {
    var closedVisible = needle ? closedList.filter(function (entry) {
      return matches(entry.host) || matches(entry.destinationIP) || matches(entry.rule) || matches(entry.rulePayload) || matches(entry.chains.join(' '));
    }) : closedList;
    visible = orderConnections(closedVisible, netFilter, orderKey);
  } else {
    visible = orderConnections(visible, netFilter, orderKey);
  }`);
    fs.writeFileSync(file, text);
  }
}

// Connections page: active/closed tabs, mirroring the reference page's tabs.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-conn-tab')) {
    text = text.replace("        createElement('span', { className: 'clash-proxy-connection-count' }, t('connTotals') + ' ' + connections.length),",
`        createElement('span', { className: 'clash-proxy-connection-count' }, t('connTotals') + ' ' + connections.length),
        createElement(Segmented, {
          small: true,
          value: connTab,
          options: [
            { value: 'active', label: t('connTabActive') },
            { value: 'closed', label: t('connTabClosed') + ' (' + closedSummary(closedList).count + ')' }
          ],
          onChange: setConnTab,
          'data-clash-conn-tab': 'tab'
        }),
        connTab === 'closed' ? createElement(Button, {
          small: true,
          icon: 'trash',
          label: t('connClearClosed'),
          'data-clash-clear-closed': 'clear',
          onClick: function () { closedRef.current = []; setClosedList([]); }
        }) : null,`);
    text = text.replace("          label: t('connCloseSelected') + (checkedIds.length ? ' (' + checkedIds.length + ')' : ''),",
`          label: t('connCloseSelected') + (checkedIds.length ? ' (' + checkedIds.length + ')' : '') + (connTab === 'closed' ? ' · ' + t('connTabClosed') : ''),`);
    text = text.replace("  setSelectedId(entry ? entry.id : null);",
"  if (connTab === 'closed') return;\n  setSelectedId(entry ? entry.id : null);");
    fs.writeFileSync(file, text);
  }
}

// Connections table: column visibility and order, persisted per browser like the
// reference page. The table header and every row cell are generated from the
// visible column list, so hiding a column removes both.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-columns')) {
    text = text.replace("import { exportCsv } from '../lib/download.js';",
      "import { exportCsv } from '../lib/download.js';\nimport { CONN_COLUMNS, defaultVisibility, isVisible, moveColumn, readOrder, readVisibility, resetColumns, toggleColumn, visibleColumns, writeColumns } from '../lib/conn-columns.js';", 1);
    text = text.replace("  var [layout, setLayout] = useState('table');",
`  var [layout, setLayout] = useState('table');
  var [columns, setColumns] = useState(null);
  var [columnsOpen, setColumnsOpen] = useState(false);
  var columnsStore = useRef(null);
  var columnState = columns || { visibility: defaultVisibility(), order: [] };
  var shownColumns = visibleColumns(columnState.visibility, columnState.order);
  function columnShown(id) { return isVisible(columnState.visibility, id); }
  function applyColumns(next) {
    setColumns(next);
    writeColumns(columnsStore.current, next.visibility, next.order);
  }
  function toggleColumnAt(id) {
    applyColumns({ visibility: toggleColumn(columnState.visibility, columnState.order, id), order: columnState.order });
  }
  function shiftColumn(id, delta) {
    applyColumns({ visibility: columnState.visibility, order: moveColumn(columnState.order, id, delta) });
  }
  function resetAllColumns() { applyColumns(resetColumns()); }
  useEffect(function () {
    var storage = null;
    try { storage = window.localStorage; } catch (error) { storage = null; }
    columnsStore.current = storage;
    setColumns({ visibility: readVisibility(storage), order: readOrder(storage) });
  }, []);`, 1);
    text = text.replace(`        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),`,
`        createElement(Button, {
          small: true,
          icon: 'sort',
          label: t('connColumns'),
          'data-clash-columns': columnsOpen ? 'open' : 'closed',
          onClick: function () { setColumnsOpen(!columnsOpen); }
        }),
        columnsOpen ? createElement('div', { className: 'clash-proxy-column-panel', 'data-clash-column-panel': '1' },
          CONN_COLUMNS.map(function (column) {
            return createElement('div', { className: 'clash-proxy-column-row', key: column.id, 'data-clash-column': column.id },
              createElement('label', { className: 'clash-proxy-column-name' },
                createElement('input', {
                  type: 'checkbox',
                  checked: columnShown(column.id),
                  onChange: function () { toggleColumnAt(column.id); }
                }),
                t(column.labelKey)
              ),
              createElement('button', {
                type: 'button',
                className: 'clash-proxy-column-move',
                title: t('connColumnUp'),
                'aria-label': t('connColumnUp'),
                'data-clash-column-up': column.id,
                onClick: function () { shiftColumn(column.id, -1); }
              }, '\\u2191'),
              createElement('button', {
                type: 'button',
                className: 'clash-proxy-column-move',
                title: t('connColumnDown'),
                'aria-label': t('connColumnDown'),
                'data-clash-column-down': column.id,
                onClick: function () { shiftColumn(column.id, 1); }
              }, '\\u2193')
            );
          }),
          createElement('button', {
            type: 'button',
            className: 'clash-proxy-column-reset',
            'data-clash-column-reset': '1',
            onClick: resetAllColumns
          }, t('connColumnReset'))
        ) : null,
        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),`, 1);
    text = text.replace(`              createElement('th', null, t('connHost')),
              createElement('th', null, t('connRule')),
              createElement('th', { className: 'clash-proxy-is-optional' }, t('connChains')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connUpload')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connDownload')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connDuration')),`,
`              shownColumns.map(function (column) {
                return createElement('th', { key: column.id, className: column.className }, t(column.labelKey));
              }),`, 1);
    const start = text.indexOf("                createElement('td', { className: 'clash-proxy-conn-host' },");
    const end = text.indexOf("                createElement('td', null,\n                  createElement('div', { className: 'clash-proxy-conn-actions' },");
    if (start < 0 || end < 0 || end <= start) throw new Error('connections table cells anchor missing');
    text = text.slice(0, start) + `                shownColumns.map(function (column) {
                  return connCell(column, entry, { t: t, nowMs: nowMs, focusRules: props.focusRules });
                }),
` + text.slice(end);
    text = text.replace("export function speedCell(entry, key, t) {",
`export function connRuleCell(entry, ctx) {
  var t = ctx.t;
  if (!entry.rule) return createElement('span', { className: 'clash-proxy-rule-type' }, t('noneDash'));
  var linked = ctx.focusRules
    ? createElement('button', {
      type: 'button',
      className: 'clash-proxy-rule-link',
      'data-clash-rule-link': encodeURIComponent(entry.rule),
      onClick: function () { ctx.focusRules(entry.rule); }
    }, plainLabel(entry.rule))
    : createElement(LabelText, { value: entry.rule });
  return createElement(Fragment, null,
    linked,
    entry.rulePayload ? createElement('span', { className: 'clash-proxy-rule-type' }, ' / ' + plainLabel(entry.rulePayload)) : null);
}

export function connCell(column, entry, ctx) {
  var t = ctx.t;
  var content;
  if (column.id === 'host') content = createElement(LabelText, { value: destinationText(entry) || t('noneDash') });
  else if (column.id === 'rule') content = connRuleCell(entry, ctx);
  else if (column.id === 'chains') content = connectionChainText(entry) || t('noneDash');
  else if (column.id === 'upload') content = speedCell(entry, 'upSpeed', t);
  else if (column.id === 'download') content = speedCell(entry, 'downSpeed', t);
  else if (column.id === 'duration') content = formatDuration(entry.startMs, ctx.nowMs);
  else if (column.id === 'process') content = entry.processPath ? plainLabel(entry.processPath) : t('noneDash');
  else if (column.id === 'source') content = entry.sourceIP ? entry.sourceIP + (entry.sourcePort ? ':' + entry.sourcePort : '') : t('noneDash');
  else if (column.id === 'destination') content = entry.destinationIP ? entry.destinationIP + (entry.destinationPort ? ':' + entry.destinationPort : '') : t('noneDash');
  else if (column.id === 'network') content = entry.network ? String(entry.network).toUpperCase() : t('noneDash');
  else content = entry.type ? plainLabel(entry.type) : t('noneDash');
  return createElement('td', { key: column.id, className: column.className }, content);
}

export function speedCell(entry, key, t) {`, 1);
    fs.writeFileSync(file, text);
  }

  const css = path.join(SRC, 'css.js');
  let cssText = fs.readFileSync(css, 'utf8');
  if (!cssText.includes('clash-proxy-column-panel')) {
    cssText = cssText.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-column-panel { position: absolute; top: 38px; right: 0; z-index: 5; display: flex; flex-direction: column; gap: 4px; width: 200px; padding: 8px; border: 1px solid var(--divider-color); border-radius: 8px; background: var(--background-color); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18); }',\n  '.clash-proxy-column-row { display: flex; align-items: center; gap: 6px; font-size: 12px; }',\n  '.clash-proxy-column-name { display: flex; align-items: center; gap: 6px; flex: 1; cursor: pointer; }',\n  '.clash-proxy-column-move { width: 20px; height: 20px; padding: 0; border: 1px solid var(--divider-color); border-radius: 4px; background: transparent; color: var(--clash-text-3); cursor: pointer; line-height: 1; }',\n  '.clash-proxy-column-move:hover { color: var(--primary-main); border-color: var(--primary-main); }',\n  '.clash-proxy-column-reset { margin-top: 2px; padding: 4px 8px; border: 1px solid var(--divider-color); border-radius: 6px; background: transparent; color: var(--clash-text-2); font-size: 12px; cursor: pointer; }',\n  '.clash-proxy-column-reset:hover { color: var(--primary-main); border-color: var(--primary-main); }',\n", 1);
    fs.writeFileSync(css, cssText);
  }
}

// Connection column labels and the column manager copy.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('"connColumns"')) {
    text = text.replace('    "connProcess": "进程",',
      '    "connProcess": "进程",\n    "connSource": "来源",\n    "connDestination": "目标",\n    "connType": "类型",\n    "connColumns": "列",\n    "connColumnReset": "恢复默认列",\n    "connColumnUp": "上移",\n    "connColumnDown": "下移",', 1);
    text = text.replace('    "connProcess": "Process",',
      '    "connProcess": "Process",\n    "connSource": "Source",\n    "connDestination": "Destination",\n    "connType": "Type",\n    "connColumns": "Columns",\n    "connColumnReset": "Reset columns",\n    "connColumnUp": "Move up",\n    "connColumnDown": "Move down",', 1);
    fs.writeFileSync(file, text);
  }
}

// Final pass: the tunnels card must survive the head-state rewrite of the
// ProxyHead line, otherwise a second porter run silently drops it.
{
  const file = path.join(SRC, 'tabs', 'proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('createElement(TunnelsCard, {')) {
    const wired = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),";
    const legacy = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),";
    const anchor = text.includes(wired) ? wired : legacy;
    if (text.includes(anchor)) {
      text = text.replace(anchor, anchor + "\n    createElement(TunnelsCard, { t: t, refreshToken: props.refreshToken }),");
      fs.writeFileSync(file, text);
    }
  }
}

// Proxies page: subscription providers (the reference's provider button).
{
  const file = path.join(SRC, 'tabs', 'proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('ProxyProvidersCard')) {
    text = text.replace(
      "import { ProxyHead } from './proxy-head.js';",
      "import { ProxyHead } from './proxy-head.js';\nimport { ProxyProvidersCard } from './proxy-providers.js';",
    );
    const wired = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),";
    const legacy = "    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map }),";
    const anchor = text.includes(wired) ? wired : legacy;
    if (text.includes(anchor)) {
      text = text.replace(anchor, anchor + "\n    createElement(ProxyProvidersCard, { t: t, lang: props.lang, refreshToken: props.refreshToken }),");
    }
    fs.writeFileSync(file, text);
  }
}

// Copy for the proxy provider card.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('cardProviders')) {
    text = text.replace('"cardTunnels": "隧道",',
      '"cardProviders": "订阅提供者",\n    "cardProvidersHint": "运行配置中的 proxy-providers",\n    "providerUpdate": "更新",\n    "providerUpdateAll": "全部更新",\n    "providerUpdated": "已更新",\n    "providerFailed": "更新失败",\n    "providerNodes": "个节点",\n    "providerNone": "没有订阅提供者",\n    "cardTunnels": "隧道",');
    text = text.replace('"cardTunnels": "Tunnels",',
      '"cardProviders": "Proxy providers",\n    "cardProvidersHint": "proxy-providers of the running config",\n    "providerUpdate": "Update",\n    "providerUpdateAll": "Update all",\n    "providerUpdated": "Updated",\n    "providerFailed": "Update failed",\n    "providerNodes": "nodes",\n    "providerNone": "no proxy providers configured",\n    "cardTunnels": "Tunnels",');
    fs.writeFileSync(file, text);
  }
}

// Smoke markers for the proxy provider card.
{
  const file = path.join(SRC, 'tabs', 'proxies.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('createElement(ProxyProvidersCard, {')) {
    const anchor = "    createElement(TunnelsCard, { t: t, refreshToken: props.refreshToken }),";
    if (text.includes(anchor)) {
      text = text.replace(anchor, "    createElement(ProxyProvidersCard, { t: t, lang: props.lang, refreshToken: props.refreshToken }),\n" + anchor);
      fs.writeFileSync(file, text);
    }
  }
}

// Connection detail panel: the reference keeps the panel live and lists every
// metadata field, so the open row is re-read from the latest poll.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('ConnDetail')) {
    text = text.replace(
      "import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';",
      "import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';\nimport { liveEntry } from '../lib/conn-detail.js';\nimport { ConnDetail } from './conn-detail.js';",
    );
    text = text.replace(
      "  var [selectedId, setSelectedId] = useState(null);",
      "  var [selectedId, setSelectedId] = useState(null);\n  var [detailId, setDetailId] = useState(null);",
    );
    text = text.replace(
      "    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),\n    createElement(Card, { flush: true, tight: true, className: 'clash-proxy-connections-card' },",
      "    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),\n    createElement(ConnDetail, {\n      t: t,\n      entry: liveEntry(visible.filter(function (entry) { return entry.id === detailId; })[0] || null, connections),\n      nowMs: nowMs,\n      closed: connTab === 'closed',\n      closing: closingId === detailId,\n      onClose: function () { setDetailId(null); },\n      onCloseConnection: function (id) { closeOne(id); setDetailId(null); },\n      focusRules: props.focusRules\n    }),\n    createElement(Card, { flush: true, tight: true, className: 'clash-proxy-connections-card' },",
    );
    text = text.replace(
      "  function selectRow(id) {\n    setSelectedId(function (previous) { return previous === id ? null : id; });\n  }",
      "  function selectRow(id) {\n    setSelectedId(function (previous) { return previous === id ? null : id; });\n    setDetailId(function (previous) { return previous === id ? null : id; });\n  }",
    );
    fs.writeFileSync(file, text);
  }
}

// Connection detail panel: CSS and copy.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('clash-proxy-conn-detail-row')) {
    text = text.replace("export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-conn-detail-body { display: flex; flex-direction: column; gap: 2px; padding: 4px 12px 10px; font-size: 12px; }',\n  '.clash-proxy-conn-detail-row { display: flex; gap: 8px; }',\n  '.clash-proxy-conn-detail-label { flex: 0 0 88px; color: var(--clash-text-3); }',\n  '.clash-proxy-conn-detail-value { flex: 1; min-width: 0; word-break: break-all; font-variant-numeric: tabular-nums; }',\n", 1);
    fs.writeFileSync(file, text);
  }
}

// Copy for the connection detail panel.
{
  const file = path.join(SRC, 'messages.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('"connDetail"')) {
    text = text.replace('    "connColumns": "列",',
      '    "connDetail": "连接详情",\n    "connColumns": "列",');
    text = text.replace('    "connColumns": "Columns",',
      '    "connDetail": "Connection detail",\n    "connColumns": "Columns",');
    fs.writeFileSync(file, text);
  }
}

// Connection table sorting by clicking a header, like the reference table.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-sort')) {
    text = text.replace(
      "import { liveEntry } from '../lib/conn-detail.js';",
      "import { liveEntry } from '../lib/conn-detail.js';\nimport { sortBy, sortIndicator, toggleSorting } from '../lib/conn-sort.js';");
    text = text.replace(
      "  var [detailId, setDetailId] = useState(null);",
      "  var [detailId, setDetailId] = useState(null);\n  var [sorting, setSorting] = useState(null);\n  function toggleSort(field) { setSorting(function (previous) { return toggleSorting(previous, field); }); }");
    text = text.replace(
      "    visible = orderConnections(visible, netFilter, orderKey);\n  }",
      "    visible = orderConnections(visible, netFilter, orderKey);\n  }\n  visible = sortBy(visible, sorting);");
    text = text.replace(
      "                return createElement('th', { key: column.id, className: column.className }, t(column.labelKey));",
      "                var indicator = sortIndicator(sorting, column.id);\n                return createElement('th', {\n                  key: column.id,\n                  className: column.className + (indicator ? ' is-sorted' : ''),\n                  'data-clash-sort': column.id,\n                  onClick: function () { toggleSort(column.id); }\n                }, t(column.labelKey), indicator ? createElement('span', { className: 'clash-proxy-sort-mark' }, indicator) : null);");
    fs.writeFileSync(file, text);
  }
}

// Sortable header affordance and the sort indicator mark.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('clash-proxy-sort-mark')) {
    text = text.replace(
      "export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-table th[data-clash-sort] { cursor: pointer; user-select: none; }',\n  '.clash-proxy-sort-mark { margin-left: 4px; font-size: 10px; color: var(--clash-primary); }',\n",
      1);
    fs.writeFileSync(file, text);
  }
}

// Resizable connection columns, persisted under `connection-table-widths`.
{
  const file = path.join(SRC, 'tabs', 'connections.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('data-clash-col-grip')) {
    text = text.replace(
      "import { sortBy, sortIndicator, toggleSorting } from '../lib/conn-sort.js';",
      "import { sortBy, sortIndicator, toggleSorting } from '../lib/conn-sort.js';\nimport { clampWidth, readWidths, widthOf, writeWidths } from '../lib/conn-columns.js';");
    text = text.replace(
      "  var [sorting, setSorting] = useState(null);",
      "  var [sorting, setSorting] = useState(null);\n  var [widths, setWidths] = useState({});\n  function columnWidth(id) { return widthOf(widths, id); }\n\n  function startResize(id, event) {\n    if (event && typeof event.preventDefault === 'function') event.preventDefault();\n    var startX = event && event.clientX !== undefined ? event.clientX : 0;\n    var from = columnWidth(id);\n    function move(moveEvent) {\n      var delta = (moveEvent && moveEvent.clientX !== undefined ? moveEvent.clientX : startX) - startX;\n      var next = Object.assign({}, widths);\n      next[id] = clampWidth(id, from + delta);\n      setWidths(next);\n    }\n    function stop() {\n      if (typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return;\n      window.removeEventListener('mousemove', move);\n      window.removeEventListener('mouseup', stop);\n      setWidths(function (current) {\n        writeWidths(columnsStore.current, current);\n        return current;\n      });\n    }\n    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;\n    window.addEventListener('mousemove', move);\n    window.addEventListener('mouseup', stop);\n  }");
    text = text.replace(
      "    columnsStore.current = storage;\n    setColumns({ visibility: readVisibility(storage), order: readOrder(storage) });",
      "    columnsStore.current = storage;\n    setColumns({ visibility: readVisibility(storage), order: readOrder(storage) });\n    setWidths(readWidths(storage));");
    text = text.replace(
      "                }, t(column.labelKey), indicator ? createElement('span', { className: 'clash-proxy-sort-mark' }, indicator) : null);",
      "                }, t(column.labelKey), indicator ? createElement('span', { className: 'clash-proxy-sort-mark' }, indicator) : null,\n                createElement('span', {\n                  className: 'clash-proxy-col-grip',\n                  'data-clash-col-grip': column.id,\n                  onMouseDown: function (event) { if (event && typeof event.stopPropagation === 'function') event.stopPropagation(); startResize(column.id, event); }\n                }));");
    text = text.replace(
      "                  onClick: function () { toggleSort(column.id); }",
      "                  style: { width: columnWidth(column.id) + 'px' },\n                  onClick: function () { toggleSort(column.id); }");
    fs.writeFileSync(file, text);
  }
}

// Copy: nothing new; the grips need only the shared pointer cursor CSS below.
{
  const file = path.join(SRC, 'css.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('clash-proxy-col-grip')) {
    text = text.replace(
      "export let PANEL_CSS = [\n",
      "export let PANEL_CSS = [\n  '.clash-proxy-col-grip { position: absolute; top: 0; right: -3px; width: 7px; height: 100%; cursor: col-resize; }',\n  '.clash-proxy-table th { position: relative; }',\n",
      1);
    fs.writeFileSync(file, text);
  }
}

// Textarea passthrough: the runtime viewer needs readOnly and data-* hooks.
{
  const file = path.join(SRC, 'primitives.js');
  let text = fs.readFileSync(file, 'utf8');
  if (!text.includes('props.readOnly')) {
    text = text.replace(
      "export function Textarea(props) {\n  return createElement('textarea', {",
      "function textareaData(props) {\n  var out = {};\n  Object.keys(props || {}).forEach(function (key) {\n    if (key.indexOf('data-') === 0) out[key] = props[key];\n  });\n  return out;\n}\n\nexport function Textarea(props) {\n  return createElement('textarea', Object.assign(textareaData(props), {");
    text = text.replace(
      "    onChange: props.onChange,\n    spellCheck: false\n  });\n}",
      "    onChange: props.onChange,\n    rows: props.rows,\n    readOnly: props.readOnly ? true : undefined,\n    spellCheck: false\n  }));\n}");
    fs.writeFileSync(file, text);
  }
}
