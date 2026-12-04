// dsh-clash-proxy — generated browser bundle. Do not edit; see client/src.
// Build: node tools/assemble-client.mjs (writes client/client.js).

window.__ModuleLoader__.load({
  id: '@local/dsh-clash-proxy',
  factory: function (require) {
    'use strict';

    var __defs = {};
    var __cache = {};

    function __req(id) {
      if (id === 'react') return require('react');
      if (__cache[id]) return __cache[id];
      var def = __defs[id];
      if (!def) throw new Error("dsh-clash-proxy: unknown module " + id);
      var mod = {};
      __cache[id] = mod;
      var out = def() || {};
      for (var key in out) mod[key] = out[key];
      return mod;
    }

  __defs["charts.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// charts.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { Glyph } = __req("glyphs.js");
var { sparklinePoints } = __req("groups.js");
var { toNumberOrNull } = __req("guards.js");
var { cx } = __req("hooks.js");
var { normalizeTraffic } = __req("normalize.js");
var { createElement } = __req("react.js");
var { formatMemory, formatRate } = __req("text.js");
function trafficSeries(samples, key) {
  var values = (samples || []).map(function (sample) {
    var value = toNumberOrNull(sample ? sample[key] : null);
    return value === null ? 0 : value;
  });
  if (!values.length) return [0, 0];
  if (values.length === 1) return [values[0], values[0]];
  return values;
}

function TrafficGraph(props) {
  var upPoints = sparklinePoints(trafficSeries(props.samples, 'up'), 100, 40, 2);
  var downPoints = sparklinePoints(trafficSeries(props.samples, 'down'), 100, 40, 2);
  return createElement('svg', {
    className: 'clash-proxy-traffic-graph',
    viewBox: '0 0 100 40',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true'
  },
    createElement('polyline', { className: 'clash-proxy-spark-up', points: upPoints }),
    createElement('polyline', { className: 'clash-proxy-spark-down', points: downPoints })
  );
}

function TrafficReading(props) {
  var parts = props.value.split(' ');
  var number = Number(parts[0]);
  return createElement('div', { className: props.className, title: props.label },
    createElement(Glyph, { name: props.icon, size: 14 }),
    createElement('span', {
      className: 'clash-proxy-traffic-value',
      'data-clash-traffic-up': props.icon === 'arrowUp' ? props.raw : undefined,
      'data-clash-traffic-down': props.icon === 'arrowDown' ? props.raw : undefined
    }, isFinite(number) ? number.toFixed(2) : parts[0]),
    createElement('span', { className: 'clash-proxy-traffic-unit' }, parts[1])
  );
}

function TrafficWidget(props) {
  var t = props.t;
  var traffic = props.traffic || normalizeTraffic(null);
  return createElement('div', { className: cx('clash-proxy-traffic', props.narrow ? 'is-narrow' : null) },
    createElement(TrafficGraph, { samples: props.samples }),
    createElement('div', { className: 'clash-proxy-traffic-rates' },
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-rate is-up', label: t('trafficUp'), icon: 'arrowUp',
        value: formatRate(traffic.up) || '0 B/s', raw: String(traffic.up)
      }),
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-rate is-down', label: t('trafficDown'), icon: 'arrowDown',
        value: formatRate(traffic.down) || '0 B/s', raw: String(traffic.down)
      }),
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-memory', label: t('settingsMemory'), icon: 'memory',
        value: formatMemory(traffic.memoryBytes) || '0 B'
      })
    )
  );
}

// ------------------------------------------------------------- shell

return __exports(["trafficSeries","TrafficGraph","TrafficReading","TrafficWidget"]);
  };
  __defs["core.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// core.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

let NS = 'clash-proxy';

let PANEL_ID = 'clash-proxy';

let API_BASE = '/dsh-clash-proxy/api';

let NARROW_WIDTH = 720;

let STATUS_POLL_MS = 5000;

let LOGS_POLL_MS = 3000;

let TRAFFIC_POLL_MS = 1000;

let CONNECTIONS_POLL_MS = 2000;

let FOOTER_REFRESH_MS = 5000;

let TRAFFIC_SAMPLES = 120;

let DEFAULT_LOG_LINES = 100;

let TEST_CHUNK_SIZE = 20;

let NOTICE_MS = 4500;

let FRAMEWORK_T = null;

let LANG = 'zh';

let MODE_VALUES = ['rule', 'global', 'direct'];

let MODE_LABEL_KEYS = {
  rule: 'modeRuleShort',
  global: 'modeGlobalShort',
  direct: 'modeDirectShort'
};

let LOG_LEVEL_VALUES = ['all', 'info', 'warning', 'error'];

let LOG_LEVEL_LABEL_KEYS = {
  all: 'logLevelAll',
  info: 'logLevelInfo',
  warning: 'logLevelWarning',
  error: 'logLevelError'
};

let LOG_LEVEL_OPTION_KEYS = {
  silent: 'logLevelOptionSilent',
  error: 'logLevelOptionError',
  warning: 'logLevelOptionWarning',
  info: 'logLevelOptionInfo',
  debug: 'logLevelOptionDebug'
};

let SUBGROUP_TYPES = {
  Selector: true,
  Fallback: true,
  URLTest: true,
  Relay: true,
  LoadBalance: true
};

let NAV_ITEMS = [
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

let PAGE_META = {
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

let LANG_OPTIONS = [{ value: 'zh', label: '中' }, { value: 'en', label: 'EN' }];

let SUB_URL_PATTERN = /^https?:\/\/\S+$/i;

let CONFIG_MODE_OPTIONS = [
  { value: 'mihomo', labelKey: 'settingsModeMihomo' },
  { value: 'external', labelKey: 'settingsModeExternal' }
];

let CONFIG_FAIL_OPTIONS = [
  { value: 'open', labelKey: 'failModeOpen' },
  { value: 'closed', labelKey: 'failModeClosed' }
];

let CONFIG_LOG_LEVEL_OPTIONS = ['silent', 'error', 'warning', 'info', 'debug'].map(function (value) {
  return { value: value, labelKey: LOG_LEVEL_OPTION_KEYS[value] };
});

let CLASH_MODE_OPTIONS = MODE_VALUES.map(function (value) {
  return { value: value, labelKey: MODE_LABEL_KEYS[value] };
});

return __exports(["NS","PANEL_ID","API_BASE","NARROW_WIDTH","STATUS_POLL_MS","LOGS_POLL_MS","TRAFFIC_POLL_MS","CONNECTIONS_POLL_MS","FOOTER_REFRESH_MS","TRAFFIC_SAMPLES","DEFAULT_LOG_LINES","TEST_CHUNK_SIZE","NOTICE_MS","FRAMEWORK_T","LANG","MODE_VALUES","MODE_LABEL_KEYS","LOG_LEVEL_VALUES","LOG_LEVEL_LABEL_KEYS","LOG_LEVEL_OPTION_KEYS","SUBGROUP_TYPES","NAV_ITEMS","PAGE_META","LANG_OPTIONS","SUB_URL_PATTERN","CONFIG_MODE_OPTIONS","CONFIG_FAIL_OPTIONS","CONFIG_LOG_LEVEL_OPTIONS","CLASH_MODE_OPTIONS"]);
  };
  __defs["css.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// css.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { createElement } = __req("react.js");
let PANEL_CSS = [
  '.clash-proxy-column-panel { position: absolute; top: 38px; right: 0; z-index: 5; display: flex; flex-direction: column; gap: 4px; width: 200px; padding: 8px; border: 1px solid var(--divider-color); border-radius: 8px; background: var(--background-color); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18); }',
  '.clash-proxy-column-row { display: flex; align-items: center; gap: 6px; font-size: 12px; }',
  '.clash-proxy-column-name { display: flex; align-items: center; gap: 6px; flex: 1; cursor: pointer; }',
  '.clash-proxy-column-move { width: 20px; height: 20px; padding: 0; border: 1px solid var(--divider-color); border-radius: 4px; background: transparent; color: var(--clash-text-3); cursor: pointer; line-height: 1; }',
  '.clash-proxy-column-move:hover { color: var(--primary-main); border-color: var(--primary-main); }',
  '.clash-proxy-column-reset { margin-top: 2px; padding: 4px 8px; border: 1px solid var(--divider-color); border-radius: 6px; background: transparent; color: var(--clash-text-2); font-size: 12px; cursor: pointer; }',
  '.clash-proxy-column-reset:hover { color: var(--primary-main); border-color: var(--primary-main); }',
  '.clash-proxy-node-menu{position:fixed;z-index:40;display:flex;flex-direction:column;min-width:140px;padding:4px;border-radius:8px;border:1px solid var(--clash-border);background:var(--clash-bg-card);box-shadow:0 8px 24px rgba(0,0,0,0.28);} .clash-proxy-node-menu-item{appearance:none;border:0;background:transparent;color:var(--clash-text);font-family:inherit;font-size:12px;text-align:left;padding:6px 8px;border-radius:6px;cursor:pointer;} .clash-proxy-node-menu-item:hover{background:var(--clash-bg-hover);}',  '.clash-proxy-rule-count { margin-left: auto; font-size: 12px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-filter-clear { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--background-color); color: var(--clash-text-3); cursor: pointer; }',
  '.clash-proxy-filter-clear:hover { color: var(--clash-text-1); border-color: var(--primary-main); }',
  '.clash-proxy-conn-rate { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; }',
  '.clash-proxy-conn-rate-now { font-variant-numeric: tabular-nums; }',
  '.clash-proxy-conn-rate-total { font-size: 11px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-diag-logs { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--divider-color); }',
  '.clash-proxy-diag-log { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }',
  '.clash-proxy-diag-log-scope { flex: 0 0 auto; padding: 0 5px; border-radius: 4px; background: var(--background-color); color: var(--clash-text-3); }',
  '.clash-proxy-diag-log-level { flex: 0 0 44px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-diag-log-msg { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '  .clash-proxy-profile-progress-fill { height: 100%; border-radius: inherit; background: var(--clash-primary); }',
  // tokens ---------------------------------------------------------------
  '.clash-proxy-panel{--clash-primary:#0A84FF;--clash-primary-hover:#409CFF;--clash-primary-fill:#0A84FF;--clash-success:var(--dsw-alias-state-success-primary,#30D158);--clash-warn:var(--dsw-alias-state-warn-primary,#FF9F0A);--clash-error:var(--dsw-alias-state-error-primary,#FF453A);--clash-delay-fast:#0A84FF;--clash-bg-app:var(--dsw-alias-bg-layer-1,#24252F);--clash-bg-card:var(--dsw-alias-bg-layer-2,#2E303D);--clash-bg-sunken:var(--dsw-alias-bg-layer-3,#242632);--clash-bg-hover:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,0.06));--clash-bg-active:var(--dsw-alias-interactive-bg-active,rgba(255,255,255,0.1));--clash-text:var(--dsw-alias-label-primary,#FFFFFF);--clash-text-2:var(--dsw-alias-label-secondary,#EBEBF5);--clash-text-3:var(--dsw-alias-label-tertiary,rgba(235,235,245,0.6));--clash-border:var(--dsw-alias-border-l2,rgba(255,255,255,0.14));--clash-border-soft:var(--dsw-alias-border-l1,rgba(255,255,255,0.07));--clash-border-strong:var(--dsw-alias-border-l3,rgba(255,255,255,0.22));--clash-radius:var(--dsw-radius-md,10px);--clash-radius-sm:var(--dsw-radius-sm,6px);--clash-ring:var(--dsw-focus-ring-primary,#0A84FF);--clash-font:var(--dsw-font-family-base,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif);--clash-mono:var(--dsw-font-family-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);display:flex;align-items:stretch;height:100%;min-height:0;background:var(--clash-bg-app);color:var(--clash-text);font-family:var(--clash-font);font-size:13px;-webkit-font-smoothing:antialiased;}',
  '@media (prefers-color-scheme: light){.clash-proxy-panel{--clash-primary:#007AFF;--clash-primary-hover:#0062CC;--clash-primary-fill:#007AFF;--clash-success:#06943D;--clash-warn:#FF9500;--clash-error:#FF3B30;--clash-delay-fast:#007AFF;--clash-bg-app:#F5F5F5;--clash-bg-card:#FFFFFF;--clash-bg-sunken:#F3F4F6;--clash-bg-hover:rgba(0,0,0,0.05);--clash-bg-active:rgba(0,0,0,0.08);--clash-text:#1C1C1E;--clash-text-2:rgba(60,60,67,0.85);--clash-text-3:rgba(60,60,67,0.55);--clash-border:rgba(60,60,67,0.18);--clash-border-soft:rgba(60,60,67,0.1);--clash-border-strong:rgba(60,60,67,0.3);}}',
  '.clash-proxy-panel ::selection{background:rgba(10,132,255,0.3);}',
  '.clash-proxy-panel *{box-sizing:border-box;}',

  // rail -----------------------------------------------------------------
  '.clash-proxy-rail{flex:0 0 168px;width:168px;display:flex;flex-direction:column;gap:2px;padding:10px 10px 12px;background:var(--clash-bg-card);border-right:1px solid var(--clash-border-soft);overflow:hidden;}',
  '.clash-proxy-rail.is-narrow{flex-basis:48px;width:48px;padding:8px 6px;align-items:stretch;}',
  '.clash-proxy-brand{display:flex;align-items:center;gap:8px;padding:6px 6px 12px;min-width:0;}',
  '.clash-proxy-brand-glyph{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:8px;background:var(--clash-primary);color:#FFFFFF;}',
  '.clash-proxy-brand-glyph svg{display:block;}',
  '.clash-proxy-brand-name{flex:1;min-width:0;font-size:13px;font-weight:650;letter-spacing:-0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-brand.is-narrow .clash-proxy-brand-name{display:none;}',
  '.clash-proxy-brand-spacer{display:none;}',
  '.clash-proxy-status-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:99px;background:var(--clash-text-3);}',
  '.clash-proxy-status-dot.is-success{background:var(--clash-success);}',
  '.clash-proxy-status-dot.is-warn{background:var(--clash-warn);}',
  '.clash-proxy-status-dot.is-error{background:var(--clash-error);}',
  '.clash-proxy-status-dot.is-primary{background:var(--clash-primary);}',
  '.clash-proxy-status-dot.is-muted{background:var(--clash-text-3);}',
  '.clash-proxy-nav{display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;overflow-y:auto;padding:2px 0;}',
  '.clash-proxy-nav-item{display:flex;align-items:center;gap:10px;width:100%;height:34px;min-height:34px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--clash-text-2);font-family:inherit;font-size:13px;font-weight:500;text-align:left;cursor:pointer;transition:background 120ms ease,color 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-nav-item:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-nav-item:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-nav-item.is-active{background:var(--clash-primary);color:#FFFFFF;font-weight:650;}',
  '.clash-proxy-nav-item.is-active:hover{background:var(--clash-primary-hover);color:#FFFFFF;}',
  '.clash-proxy-nav-item.is-narrow{padding:0;justify-content:center;}',
  '.clash-proxy-nav-icon{flex:none;display:grid;place-items:center;color:inherit;}',
  '.clash-proxy-nav-icon svg{display:block;}',
  '.clash-proxy-nav-label{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-nav-item.is-narrow .clash-proxy-nav-label{display:none;}',
  '.clash-proxy-rail-foot{display:flex;flex-direction:column;gap:2px;padding-top:10px;margin-top:6px;border-top:1px solid var(--clash-border-soft);font-size:10px;color:var(--clash-text-3);line-height:1.4;}',
  '.clash-proxy-rail-foot.is-narrow{display:none;}',
  '.clash-proxy-rail-foot-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
  '.clash-proxy-rail-foot-row span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',

  // traffic widget -------------------------------------------------------
  '.clash-proxy-traffic{display:flex;flex-direction:column;gap:7px;padding:10px 2px 0;margin-top:8px;border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-traffic.is-narrow{display:none;}',
  '.clash-proxy-traffic-rates{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
  '.clash-proxy-traffic-rate{display:flex;align-items:center;gap:3px;min-width:0;font-family:var(--clash-mono);font-size:10px;font-weight:600;}',
  '.clash-proxy-traffic-rate.is-up{color:var(--clash-warn);}',
  '.clash-proxy-traffic-rate.is-down{color:var(--clash-primary);}',
  '.clash-proxy-traffic-rate svg{display:block;flex:none;}',
  '.clash-proxy-traffic-value{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-traffic-unit{flex:none;font-weight:400;opacity:0.8;}',
  '.clash-proxy-traffic-graph{width:100%;height:40px;display:block;overflow:hidden;}',
  '.clash-proxy-traffic-graph polyline{fill:none;stroke-width:1.5;stroke-linejoin:round;vector-effect:non-scaling-stroke;}',
  '.clash-proxy-spark-up{stroke:var(--clash-warn);}',
  '.clash-proxy-spark-down{stroke:var(--clash-primary);}',
  '.clash-proxy-traffic-memory{display:flex;align-items:center;gap:4px;font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-traffic-memory svg{flex:none;}',

  // main / header --------------------------------------------------------
  '.clash-proxy-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;}',
  '.clash-proxy-header{flex:none;display:flex;align-items:flex-start;gap:14px;padding:18px 24px 15px;background:var(--clash-bg-card);border-bottom:1px solid var(--clash-border-soft);}',
  '.clash-proxy-header-text{flex:1;min-width:0;}',
  '.clash-proxy-header-title{font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.3px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-header-sub{margin-top:4px;font-size:12px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-header-actions{flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding-top:2px;}',
  '.clash-proxy-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:18px 24px 32px;}',
  '.clash-proxy-scroll::-webkit-scrollbar,.clash-proxy-nav::-webkit-scrollbar,.clash-proxy-loglist::-webkit-scrollbar,.clash-proxy-table-wrap::-webkit-scrollbar{width:8px;height:8px;}',
  '.clash-proxy-scroll::-webkit-scrollbar-thumb,.clash-proxy-nav::-webkit-scrollbar-thumb,.clash-proxy-loglist::-webkit-scrollbar-thumb,.clash-proxy-table-wrap::-webkit-scrollbar-thumb{background:var(--clash-border);border-radius:99px;}',
  '.clash-proxy-scroll::-webkit-scrollbar-track,.clash-proxy-nav::-webkit-scrollbar-track,.clash-proxy-loglist::-webkit-scrollbar-track,.clash-proxy-table-wrap::-webkit-scrollbar-track{background:transparent;}',
  '.clash-proxy-content{display:flex;flex-direction:column;gap:14px;width:100%;max-width:1200px;margin:0 auto;}',
  '.clash-proxy-home{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start;}',
  '.clash-proxy-home-span{grid-column:1 / -1;}',

  // cards ----------------------------------------------------------------
  '.clash-proxy-card{display:flex;flex-direction:column;min-width:0;background:var(--clash-bg-card);border:1px solid var(--clash-border-soft);border-radius:var(--clash-radius);overflow:hidden;}',
  '.clash-proxy-card-head{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px;}',
  '.clash-proxy-card-heading{flex:1;min-width:0;}',
  '.clash-proxy-card-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:650;line-height:1.3;letter-spacing:-0.1px;margin:0;}',
  '.clash-proxy-card-title svg{flex:none;}',
  '.clash-proxy-card-subtitle{margin-top:3px;font-size:11px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-card-actions{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}',
  '.clash-proxy-card-body{display:flex;flex-direction:column;gap:2px;padding:2px 16px 15px;}',
  '.clash-proxy-card-body.is-flush{padding:0;}',
  '.clash-proxy-card-body.is-tight{padding:0 10px 10px;}',
  '.clash-proxy-card.is-muted{opacity:0.72;}',

  // rows / kv ------------------------------------------------------------
  '.clash-proxy-row{display:flex;align-items:flex-start;gap:12px;padding:7px 0;min-width:0;}',
  '.clash-proxy-row+.clash-proxy-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-row.is-stack{flex-direction:column;align-items:stretch;gap:6px;}',
  '.clash-proxy-row-label{flex:0 1 auto;min-width:88px;font-size:12px;font-weight:550;line-height:1.5;color:var(--clash-text);}',
  '.clash-proxy-row-hint{display:block;margin-top:2px;font-size:10.5px;font-weight:400;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-row-control{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:8px;}',
  '.clash-proxy-row.is-stack .clash-proxy-row-control{justify-content:flex-start;}',
  '.clash-proxy-kv{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:6px 0;min-width:0;font-size:12px;}',
  '.clash-proxy-kv+.clash-proxy-kv{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-kv-key{flex:none;color:var(--clash-text-3);font-size:11px;}',
  '.clash-proxy-kv-value{min-width:0;text-align:right;font-size:12px;word-break:break-all;}',
  '.clash-proxy-mono{font-family:var(--clash-mono);font-size:11px;line-height:1.5;color:var(--clash-text-2);word-break:break-all;}',
  '.clash-proxy-muted{color:var(--clash-text-3);font-size:11px;}',
  '.clash-proxy-empty{padding:22px 12px;text-align:center;font-size:12px;color:var(--clash-text-3);}',
  '.clash-proxy-loading{display:flex;align-items:center;gap:8px;padding:14px 4px;font-size:12px;color:var(--clash-text-3);}',
  '.clash-proxy-spinner{flex:none;width:12px;height:12px;border-radius:99px;border:2px solid var(--clash-border);border-top-color:var(--clash-primary);animation:clash-proxy-spin 700ms linear infinite;}',
  '@keyframes clash-proxy-spin{to{transform:rotate(360deg);}}',
  '.clash-proxy-label{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;}',
  '.clash-proxy-label-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-country{display:inline-flex;align-items:center;justify-content:center;flex:none;height:13px;padding:0 3px;border-radius:3px;border:1px solid var(--clash-border);background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:9px;font-weight:600;letter-spacing:0.4px;line-height:1;color:var(--clash-text-2);}',
  '.clash-proxy-label.is-wrap .clash-proxy-label-text{white-space:normal;overflow:visible;text-overflow:clip;word-break:break-all;}',

  // chips / delay --------------------------------------------------------
  '.clash-proxy-chip{display:inline-flex;align-items:center;gap:3px;flex:none;height:16px;padding:0 5px;border-radius:4px;border:1px solid var(--clash-border);background:transparent;font-size:10px;line-height:1;font-weight:500;color:var(--clash-text-2);white-space:nowrap;}',
  '.clash-proxy-chip.is-primary{border-color:var(--clash-primary);color:var(--clash-primary);}',
  '.clash-proxy-chip.is-success{border-color:var(--clash-success);color:var(--clash-success);}',
  '.clash-proxy-chip.is-warn{border-color:var(--clash-warn);color:var(--clash-warn);}',
  '.clash-proxy-chip.is-error{border-color:var(--clash-error);color:var(--clash-error);}',
  '.clash-proxy-chip.is-muted{opacity:0.66;}',
  '.clash-proxy-delay{display:inline-flex;align-items:baseline;gap:2px;flex:none;font-family:var(--clash-mono);font-size:11px;font-weight:600;line-height:1;}',
  '.clash-proxy-delay.is-success{color:var(--clash-success);}',
  '.clash-proxy-delay.is-fast{color:var(--clash-delay-fast);}',
  '.clash-proxy-delay.is-warn{color:var(--clash-warn);}',
  '.clash-proxy-delay.is-error{color:var(--clash-error);}',
  '.clash-proxy-delay.is-untested{color:var(--clash-text-3);font-weight:400;}',
  '.clash-proxy-delay-unit{margin-left:1px;font-size:9px;font-weight:400;opacity:0.75;}',

  // buttons ----------------------------------------------------------------
  '.clash-proxy-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;height:30px;padding:0 12px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-card);color:var(--clash-text);font-family:inherit;font-size:12px;font-weight:550;line-height:1;white-space:nowrap;cursor:pointer;transition:background 120ms ease,border-color 120ms ease,opacity 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-btn:hover{background:var(--clash-bg-hover);}',
  '.clash-proxy-btn:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-btn:disabled{cursor:not-allowed;opacity:0.45;}',
  '.clash-proxy-btn.is-primary{border-color:var(--clash-primary);background:var(--clash-primary);color:#FFFFFF;}',
  '.clash-proxy-btn.is-primary:hover{background:var(--clash-primary-hover);border-color:var(--clash-primary-hover);}',
  '.clash-proxy-btn.is-danger{border-color:rgba(255,69,58,0.55);background:rgba(255,69,58,0.1);color:var(--clash-error);}',
  '.clash-proxy-btn.is-danger:hover{background:rgba(255,69,58,0.18);}',
  '.clash-proxy-btn.is-ghost{border-color:transparent;background:transparent;color:var(--clash-text-2);}',
  '.clash-proxy-btn.is-ghost:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-btn.is-small{height:24px;padding:0 8px;border-radius:6px;font-size:11px;}',
  '.clash-proxy-btn.is-icon{width:28px;padding:0;}',
  '.clash-proxy-btn.is-icon.is-small{width:24px;}',
  '.clash-proxy-btn.is-wide{width:100%;}',
  '.clash-proxy-btn.is-busy{opacity:0.7;cursor:progress;}',
  '.clash-proxy-btn svg{flex:none;display:block;}',
  '.clash-proxy-linklike{border:0;background:transparent;padding:0;font-family:inherit;font-size:11px;font-weight:500;color:var(--clash-primary);cursor:pointer;text-decoration:none;}',
  '.clash-proxy-linklike:hover{text-decoration:underline;}',

  // segmented --------------------------------------------------------------
  '.clash-proxy-segmented{display:inline-flex;align-items:center;gap:2px;flex:none;padding:2px;border:1px solid var(--clash-border-soft);border-radius:8px;background:var(--clash-bg-sunken);}',
  '.clash-proxy-segment{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;padding:0 11px;border:0;border-radius:6px;background:transparent;color:var(--clash-text-2);font-family:inherit;font-size:12px;font-weight:500;white-space:nowrap;cursor:pointer;transition:background 120ms ease,color 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-segment:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-segment:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-segment.is-active{background:var(--clash-primary);color:#FFFFFF;font-weight:650;}',
  '.clash-proxy-segment.is-active:hover{background:var(--clash-primary-hover);}',
  '.clash-proxy-segment:disabled{cursor:not-allowed;opacity:0.45;}',
  '.clash-proxy-segmented.is-small .clash-proxy-segment{height:22px;padding:0 8px;font-size:11px;}',
  '.clash-proxy-segmented.is-block{display:flex;width:100%;}',
  '.clash-proxy-segmented.is-block .clash-proxy-segment{flex:1;}',

  // form controls ---------------------------------------------------------
  '.clash-proxy-input{width:100%;height:30px;padding:0 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:inherit;font-size:12px;line-height:1;outline:none;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-input::placeholder{color:var(--clash-text-3);}',
  '.clash-proxy-input:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-input:disabled{cursor:not-allowed;opacity:0.5;}',
  '.clash-proxy-input.is-mono{font-family:var(--clash-mono);font-size:11px;}',
  '.clash-proxy-input.is-compact{height:26px;font-size:11px;}',
  '.clash-proxy-textarea{width:100%;min-height:64px;padding:8px 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:var(--clash-mono);font-size:11px;line-height:1.55;resize:vertical;outline:none;}',
  '.clash-proxy-textarea:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-select-wrap{position:relative;display:inline-flex;align-items:center;min-width:0;}',
  '.clash-proxy-select{width:100%;height:30px;padding:0 26px 0 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:inherit;font-size:12px;line-height:1;outline:none;cursor:pointer;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-select:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-select-wrap svg{position:absolute;right:8px;pointer-events:none;color:var(--clash-text-3);}',
  '.clash-proxy-switch{position:relative;flex:none;width:36px;height:20px;border:1px solid var(--clash-border);border-radius:99px;background:var(--clash-bg-sunken);cursor:pointer;padding:0;transition:background 140ms ease,border-color 140ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-switch:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-switch:disabled{cursor:not-allowed;opacity:0.5;}',
  '.clash-proxy-switch.is-on{background:var(--clash-primary);border-color:var(--clash-primary);}',
  '.clash-proxy-switch-knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:99px;background:var(--clash-text-2);transition:transform 140ms ease,background 140ms ease;}',
  '.clash-proxy-switch.is-on .clash-proxy-switch-knob{background:#FFFFFF;transform:translateX(16px);}',

  // banners / notices -----------------------------------------------------
  '.clash-proxy-banner{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);font-size:12px;line-height:1.5;}',
  '.clash-proxy-banner.is-warn{border-color:rgba(255,159,10,0.5);background:rgba(255,159,10,0.1);}',
  '.clash-proxy-banner.is-error{border-color:rgba(255,69,58,0.5);background:rgba(255,69,58,0.1);}',
  '.clash-proxy-banner.is-primary{border-color:rgba(10,132,255,0.45);background:rgba(10,132,255,0.1);}',
  '.clash-proxy-banner-body{flex:1;min-width:0;}',
  '.clash-proxy-banner-title{font-weight:650;}',
  '.clash-proxy-banner-code{margin-left:6px;font-family:var(--clash-mono);font-size:10px;font-weight:400;color:var(--clash-text-3);}',
  '.clash-proxy-banner-msg{margin-top:2px;color:var(--clash-text-2);word-break:break-word;}',
  '.clash-proxy-banner-dismiss{flex:none;margin-left:auto;}',
  '.clash-proxy-notice{display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid rgba(10,132,255,0.4);border-radius:8px;background:rgba(10,132,255,0.1);font-size:12px;color:var(--clash-text);}',
  '.clash-proxy-notice-text{flex:1;min-width:0;}',
  '.clash-proxy-notice-dismiss{flex:none;}',

  // home ----------------------------------------------------------------
  '.clash-proxy-state-line{display:flex;align-items:center;gap:8px;padding:2px 0 6px;}',
  '.clash-proxy-state-text{font-size:13px;font-weight:650;}',
  '.clash-proxy-state-meta{margin-left:auto;font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-kernel-actions{display:flex;gap:8px;flex-wrap:wrap;padding-top:10px;}',
  '.clash-proxy-mode-note{margin-top:8px;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-result{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:2px 0 4px;font-size:12px;min-height:30px;}',
  '.clash-proxy-test-url{font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);word-break:break-all;width:100%;}',
  '.clash-proxy-now-row{display:flex;align-items:center;gap:8px;padding:6px 0;min-width:0;}',
  '.clash-proxy-now-row+.clash-proxy-now-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-now-group{flex:none;max-width:40%;font-size:12px;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-now-value{flex:1;min-width:0;display:flex;align-items:center;gap:6px;justify-content:flex-end;font-size:12px;color:var(--clash-text-2);}',
  '.clash-proxy-facts{display:flex;flex-direction:column;}',
  '.clash-proxy-mem-line{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--clash-text-2);}',
  '.clash-proxy-mem-line svg{flex:none;color:var(--clash-text-3);}',

  // proxies ----------------------------------------------------------------
  '.clash-proxy-page-tools{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-group-type-note{flex:none;font-size:10.5px;color:var(--clash-text-3);white-space:nowrap;}',
  '.clash-proxy-groups-card .clash-proxy-card-body{padding:0;}',
  '.clash-proxy-group{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-top:1px solid var(--clash-border-soft);min-width:0;}',
  '.clash-proxy-group:first-child{border-top:0;}',
  '.clash-proxy-group.is-focused{background:rgba(10,132,255,0.06);box-shadow:inset 3px 0 0 var(--clash-primary);}',
  '.clash-proxy-group-head{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;}',
  '.clash-proxy-group-title{display:flex;align-items:center;gap:7px;min-width:0;font-size:13px;font-weight:700;letter-spacing:-0.1px;}',
  '.clash-proxy-group-title>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-group-title svg{flex:none;color:var(--clash-text-3);}',
  '.clash-proxy-group-note{flex:1;min-width:0;display:flex;align-items:center;gap:5px;justify-content:flex-end;font-size:11px;color:var(--clash-text-3);overflow:hidden;}',
  '.clash-proxy-group-note .clash-proxy-label{max-width:220px;color:var(--clash-text-2);}',
  '.clash-proxy-group-tools{flex:none;display:flex;align-items:center;gap:6px;}',
  '.clash-proxy-group-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:99px;border:1px solid var(--clash-border-soft);background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-subgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;}',
  '.clash-proxy-mini{display:flex;flex-direction:column;gap:5px;min-width:0;padding:9px 11px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);text-align:left;cursor:pointer;font-family:inherit;transition:border-color 120ms ease,background 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-mini:hover{border-color:var(--clash-border-strong);background:var(--clash-bg-hover);}',
  '.clash-proxy-mini:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-mini.is-active{border-color:var(--clash-primary);background:rgba(10,132,255,0.12);box-shadow:inset 3px 0 0 var(--clash-primary);}',
  '.clash-proxy-mini-name{display:flex;align-items:center;gap:5px;min-width:0;font-size:12px;font-weight:650;}',
  '.clash-proxy-mini-name .clash-proxy-label{min-width:0;}',
  '.clash-proxy-mini-meta{display:flex;align-items:center;gap:5px;min-width:0;font-size:10.5px;color:var(--clash-text-3);}',
  '.clash-proxy-mini-now{display:flex;align-items:center;gap:4px;min-width:0;font-size:11px;color:var(--clash-text-2);}',
  '.clash-proxy-mini-now .clash-proxy-label{min-width:0;}',
  '.clash-proxy-node-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:8px;}',
  '.clash-proxy-node{position:relative;display:flex;flex-direction:column;gap:7px;min-width:0;min-height:58px;padding:8px 10px;border:1px solid var(--clash-border);border-left:3px solid transparent;border-radius:10px;background:var(--clash-bg-sunken);color:var(--clash-text);text-align:left;font-family:inherit;cursor:pointer;transition:border-color 120ms ease,background 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-node:hover{border-color:var(--clash-border-strong);background:var(--clash-bg-hover);}',
  '.clash-proxy-node:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-node.is-selected{border-left-color:var(--clash-primary);border-color:rgba(10,132,255,0.45);background:rgba(10,132,255,0.14);}',
  '.clash-proxy-node-row{display:flex;align-items:center;gap:6px;min-width:0;}',
  '.clash-proxy-node-name{flex:1;min-width:0;font-size:12px;font-weight:650;line-height:1.25;}',
  '.clash-proxy-node-delay{flex:none;}',
  '.clash-proxy-node-check{flex:none;display:grid;place-items:center;color:var(--clash-primary);}',
  '.clash-proxy-node-chips{display:flex;align-items:center;gap:3px;min-width:0;overflow:hidden;}',

  // subscription ---------------------------------------------------------
  '.clash-proxy-sub-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-sub-toolbar .clash-proxy-input{flex:1;min-width:220px;width:auto;}',
  '.clash-proxy-profile{display:flex;flex-direction:column;gap:7px;padding:13px 16px;}',
  '.clash-proxy-profile-top{display:flex;align-items:center;gap:9px;min-width:0;}',
  '.clash-proxy-profile-drag{flex:none;color:var(--clash-text-3);display:grid;place-items:center;}',
  '.clash-proxy-profile-name{flex:1;min-width:0;font-size:14px;font-weight:700;letter-spacing:-0.1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-profile-host{font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-2);word-break:break-all;}',
  '.clash-proxy-profile-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-profile-path{font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-3);word-break:break-all;}',
  '.clash-proxy-profile-usage{margin-top:2px;padding-top:8px;border-top:1px solid var(--clash-border-soft);font-size:10.5px;line-height:1.5;color:var(--clash-text-3);}',
  '.clash-proxy-ext-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;}',
  '.clash-proxy-ext-note{padding:2px 0 4px;font-size:11px;line-height:1.55;color:var(--clash-text-3);}',

  // connections ---------------------------------------------------------
  '.clash-proxy-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-search{position:relative;flex:1;min-width:180px;display:flex;align-items:center;}',
  '.clash-proxy-search .clash-proxy-input{padding-left:28px;}',
  '.clash-proxy-search svg{position:absolute;left:9px;pointer-events:none;color:var(--clash-text-3);}',
  '.clash-proxy-totals{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-totals b{font-family:var(--clash-mono);font-weight:600;color:var(--clash-text-2);}',
  '.clash-proxy-table-wrap{width:100%;overflow-x:auto;}',
  '.clash-proxy-table{width:100%;border-collapse:collapse;font-size:12px;}',
  '.clash-proxy-table th{position:sticky;top:0;z-index:1;padding:8px 10px;background:var(--clash-bg-card);border-bottom:1px solid var(--clash-border);font-size:11px;font-weight:600;text-align:left;color:var(--clash-text-3);white-space:nowrap;}',
  '.clash-proxy-table td{padding:7px 10px;border-bottom:1px solid var(--clash-border-soft);vertical-align:middle;white-space:nowrap;color:var(--clash-text-2);}',
  '.clash-proxy-table tbody tr{cursor:pointer;}',
  '.clash-proxy-table tbody tr:hover td{background:var(--clash-bg-hover);}',
  '.clash-proxy-table tbody tr.is-selected td{background:rgba(10,132,255,0.12);}',
  '.clash-proxy-table tr:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-table .clash-proxy-is-num{text-align:right;font-family:var(--clash-mono);font-size:11px;}',
  '.clash-proxy-conn-host{max-width:230px;overflow:hidden;text-overflow:ellipsis;color:var(--clash-text);}',
  '.clash-proxy-conn-rule{max-width:190px;overflow:hidden;text-overflow:ellipsis;font-size:11px;}',
  '.clash-proxy-conn-chains{max-width:210px;overflow:hidden;text-overflow:ellipsis;font-size:10.5px;color:var(--clash-text-3);}',
  '.clash-proxy-conn-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end;}',
  '.clash-proxy-is-check{width:28px;text-align:center;}',
  '.clash-proxy-is-check input{accent-color:var(--primary-main,#5b5c9d);cursor:pointer;}',
  '.clash-proxy-table-empty{padding:26px 12px;text-align:center;font-size:12px;color:var(--clash-text-3);}',

  // rules -----------------------------------------------------------------
  '.clash-proxy-rules-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-rules-meta b{font-family:var(--clash-mono);font-weight:600;color:var(--clash-text-2);}',
  '.clash-proxy-rule-payload{max-width:340px;overflow:hidden;text-overflow:ellipsis;font-family:var(--clash-mono);font-size:11px;color:var(--clash-text);}',
  '.clash-proxy-rule-proxy{display:flex;align-items:center;gap:4px;min-width:0;}',
  '.clash-proxy-rule-type{font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-table tbody tr.is-disabled td{opacity:0.55;}',
  '.clash-proxy-rules-foot{display:flex;align-items:center;justify-content:center;padding:10px 0 0;}',

  // logs -----------------------------------------------------------------
  '.clash-proxy-log-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-loglist{display:flex;flex-direction:column;gap:1px;max-height:560px;overflow:auto;padding:6px;border:1px solid var(--clash-border-soft);border-radius:8px;background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:11px;line-height:1.55;}',
  '.clash-proxy-logline{display:flex;align-items:flex-start;gap:8px;padding:1px 4px;border-radius:4px;min-width:0;}',
  '.clash-proxy-logline:hover{background:var(--clash-bg-hover);}',
  '.clash-proxy-log-time{flex:none;color:var(--clash-text-3);font-size:10px;padding-top:1px;}',
  '.clash-proxy-log-level{flex:none;min-width:36px;text-align:center;font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;padding:1px 3px;border:1px solid var(--clash-border);border-radius:3px;color:var(--clash-text-3);}',
  '.clash-proxy-log-level.is-info{color:var(--clash-primary);border-color:rgba(10,132,255,0.5);}',
  '.clash-proxy-log-level.is-warn{color:var(--clash-warn);border-color:rgba(255,159,10,0.5);}',
  '.clash-proxy-log-level.is-error{color:var(--clash-error);border-color:rgba(255,69,58,0.5);}',
  '.clash-proxy-log-msg{flex:1;min-width:0;color:var(--clash-text-2);white-space:pre-wrap;word-break:break-word;}',
  '.clash-proxy-log-empty{padding:20px 8px;text-align:center;font-size:11px;color:var(--clash-text-3);}',

  // test -----------------------------------------------------------------
  '.clash-proxy-test-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-test-head .clash-proxy-select-wrap{min-width:200px;}',
  '.clash-proxy-test-progress{font-family:var(--clash-mono);font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-totals{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:2px 0 6px;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-totals span{display:flex;align-items:center;gap:4px;}',
  '.clash-proxy-testlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px;max-height:560px;overflow:auto;padding:2px;}',
  '.clash-proxy-testrow{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 9px;border:1px solid var(--clash-border-soft);border-radius:7px;background:var(--clash-bg-sunken);font-size:12px;}',
  '.clash-proxy-testrow.is-error{border-color:rgba(255,69,58,0.35);}',
  '.clash-proxy-testrow-name{flex:1;min-width:0;}',
  '.clash-proxy-test-state{flex:none;font-size:10px;color:var(--clash-text-3);}',

  // settings --------------------------------------------------------------
  '.clash-proxy-settings{display:flex;flex-direction:column;gap:14px;}',
  '.clash-proxy-settings-card .clash-proxy-card-body{gap:0;}',
  '.clash-proxy-settings-row{display:flex;align-items:flex-start;gap:14px;padding:9px 0;min-width:0;}',
  '.clash-proxy-settings-row+.clash-proxy-settings-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-settings-label{flex:0 1 46%;min-width:0;}',
  '.clash-proxy-settings-label b{display:block;font-size:12px;font-weight:550;line-height:1.5;}',
  '.clash-proxy-settings-label span{display:block;margin-top:2px;font-size:10.5px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-settings-control{flex:1;min-width:0;display:flex;justify-content:flex-end;align-items:center;gap:6px;}',
  '.clash-proxy-settings-control.is-wide{flex:0 1 52%;}',
  '.clash-proxy-settings-control .clash-proxy-input,.clash-proxy-settings-control .clash-proxy-select-wrap{max-width:300px;}',
  '.clash-proxy-check-row{display:flex;align-items:center;gap:9px;padding:7px 0;min-width:0;}',
  '.clash-proxy-check-row+.clash-proxy-check-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-check-icon{flex:none;display:grid;place-items:center;width:16px;height:16px;}',
  '.clash-proxy-check-icon.is-ok{color:var(--clash-success);}',
  '.clash-proxy-check-icon.is-fail{color:var(--clash-error);}',
  '.clash-proxy-check-name{flex:none;font-size:12px;font-weight:550;}',
  '.clash-proxy-check-detail{flex:1;min-width:0;text-align:right;font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-3);overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-settings-footer{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:2px;}',

  // responsive ------------------------------------------------------------
  '@media (max-width: 900px){.clash-proxy-header{padding:14px 16px 12px;}.clash-proxy-header-title{font-size:19px;}.clash-proxy-scroll{padding:14px 16px 24px;}.clash-proxy-row-label{min-width:76px;}.clash-proxy-settings-row{flex-direction:column;gap:6px;}.clash-proxy-settings-control{justify-content:flex-start;}.clash-proxy-settings-control.is-wide{flex-basis:auto;}.clash-proxy-settings-control .clash-proxy-input,.clash-proxy-settings-control .clash-proxy-select-wrap{max-width:none;}.clash-proxy-group-note{display:none;}.clash-proxy-node-grid{grid-template-columns:repeat(auto-fill,minmax(168px,1fr));}.clash-proxy-subgrid{grid-template-columns:1fr;}}',
  '@media (max-width: 720px){.clash-proxy-header-actions{display:none;}.clash-proxy-content{gap:12px;}.clash-proxy-home{grid-template-columns:1fr;}.clash-proxy-node-grid{grid-template-columns:1fr;}.clash-proxy-testlist{grid-template-columns:1fr;}.clash-proxy-table .clash-proxy-is-optional{display:none;}}',
  `
  /* Sidebar, page shell and shared controls mirror the Verge layout. */
  .clash-proxy-panel {
    --clash-shell: #f5f5f5;
    --clash-bg-app: #f5f5f5;
    --clash-bg-card: #fff;
    --clash-bg-sunken: #f5f5f5;
    --clash-primary: #007aff;
    --clash-primary-fill: #007aff;
    --clash-primary-hover: #3d94ff;
    --clash-text: #000;
    --clash-text-2: #3c3c43;
    --clash-text-3: #8e8e93;
    --clash-border-soft: rgba(0,0,0,.08);
    --clash-border: rgba(0,0,0,.23);
    --clash-selected: #d9e3f5;
    --clash-selected-text: #1f1f1f;
    --clash-secondary: #fc9b76;
    --clash-radius: 8px;
    --clash-font: -apple-system,BlinkMacSystemFont,"Microsoft YaHei UI","Microsoft YaHei",Roboto,"Helvetica Neue",Arial,sans-serif;
    font-size: 14px;
    container-type: inline-size;
  }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel:not([data-clash-theme="light"]) {
      --clash-shell: #2e303d;
      --clash-bg-app: #1e1f27;
      --clash-bg-card: #282a36;
      --clash-bg-sunken: #2e303d;
      --clash-text: #fff;
      --clash-text-2: #ebebf5;
      --clash-text-3: #a3a4af;
      --clash-selected: #334d7a;
      --clash-selected-text: #fff;
      --clash-secondary: #ff9f0a;
      --clash-border-soft: rgba(255,255,255,.1);
      --clash-border: rgba(255,255,255,.23);
    }
  }
  .clash-proxy-panel[data-clash-theme="dark"] {
      --clash-shell: #2e303d;
      --clash-bg-app: #1e1f27;
      --clash-bg-card: #282a36;
      --clash-bg-sunken: #2e303d;
      --clash-text: #fff;
      --clash-text-2: #ebebf5;
      --clash-text-3: #a3a4af;
      --clash-selected: #334d7a;
      --clash-selected-text: #fff;
      --clash-secondary: #ff9f0a;
      --clash-border-soft: rgba(255,255,255,.1);
      --clash-border: rgba(255,255,255,.23);
    }
  .clash-proxy-rail {
    flex: 0 0 200px;
    width: 200px;
    padding: 5px 10px 8px;
    gap: 0;
    background: var(--clash-shell);
  }
  .clash-proxy-brand { height: 59px; flex: none; padding: 0 10px; }
  .clash-proxy-brand-glyph { width: 30px; height: 36px; background: none; color: inherit; }
  .clash-proxy-brand-name { font: 700 20px/1.25 system-ui,sans-serif; letter-spacing: -.5px; }
  .clash-proxy-nav { padding: 12px 0 0; gap: 8px; scrollbar-width: none; }
  .clash-proxy-nav-item {
    position: relative;
    height: 48px;
    min-height: 48px;
    padding: 0 14px;
    color: var(--clash-text);
    font-size: 16px;
    font-weight: 700;
  }
  .clash-proxy-nav-item.is-active,
  .clash-proxy-nav-item.is-active:hover { background: var(--clash-selected); color: var(--clash-selected-text); }
  .clash-proxy-nav-label { position: absolute; inset-inline: 40px 33px; text-align: center; }
  .clash-proxy-panel[lang="zh"] .clash-proxy-nav-label { letter-spacing: .3em; text-indent: .3em; }
  .clash-proxy-rail-foot { display: none; }
  .clash-proxy-header {
    height: 63px;
    padding: 5px 20px 0;
    align-items: center;
    background: var(--clash-shell);
  }
  .clash-proxy-header-title { font-size: 20px; line-height: 1.5; letter-spacing: 0; }
  .clash-proxy-header-sub { display: none; }
  .clash-proxy-header-actions { display: flex; gap: 6px; padding: 0; }
  .clash-proxy-header-actions .clash-proxy-btn svg { width: 22px; height: 22px; }
  .clash-proxy-scroll { padding: 10px 18px 20px 10px; }
  .clash-proxy-content { max-width: none; gap: 8px; }
  .clash-proxy-card { border: 0; border-radius: 8px; }
  .clash-proxy-card-title { font-size: 16px; font-weight: 700; letter-spacing: 0; }
  .clash-proxy-card-head { align-items: center; }
  .clash-proxy-input,.clash-proxy-select {
    height: 38px;
    border-radius: 4px;
    background: transparent;
    font-family: inherit;
    font-size: 16px;
  }
  .clash-proxy-switch { width: 42px; height: 26px; background: #b7b7b7; border: 0; }
  .clash-proxy-switch-knob { width: 22px; height: 22px; background: #fff; }
  .clash-proxy-switch.is-on .clash-proxy-switch-knob { transform: translateX(16px); }
  .clash-proxy-home { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; align-items: stretch; padding-top: 2px; }
  .clash-proxy-home .clash-proxy-card-head {
    min-height: 55px;
    padding: 8px 16px;
    border-bottom: 1px solid var(--clash-border-soft);
  }
  .clash-proxy-home .clash-proxy-card-title { gap: 12px; font-size: 18px; font-weight: 400; }
  .clash-proxy-home .clash-proxy-card-title > svg {
    width: 38px;
    height: 38px;
    padding: 8px;
    color: var(--clash-primary);
    background: color-mix(in srgb,var(--clash-primary) 13%,transparent);
    border-radius: 6px;
  }
  .clash-proxy-home .clash-proxy-card-subtitle { display: none; }
  .clash-proxy-home .clash-proxy-card-body { padding: 16px; gap: 8px; }
  .clash-proxy-settings { display: grid; grid-template-columns: repeat(2,344px); gap: 13px; align-items: start; }
  .clash-proxy-settings-grid,.clash-proxy-settings-footer { grid-column: 1 / -1; }
  .clash-proxy-settings .clash-proxy-card-head { min-height: 55px; padding: 16px; }
  .clash-proxy-settings .clash-proxy-card-title > svg,.clash-proxy-settings .clash-proxy-card-subtitle { display: none; }
  .clash-proxy-settings-row { align-items: center; min-height: 44px; padding: 4px 0; }
  .clash-proxy-settings-row + .clash-proxy-settings-row { border-top: 0; }
  .clash-proxy-settings-label b { font-size: 14px; font-weight: 400; }
  .clash-proxy-settings-label span { font-size: 11px; }
  .clash-proxy-groups-card { background: transparent; overflow: visible; }
  .clash-proxy-groups-card > .clash-proxy-card-head { display: none; }
  .clash-proxy-groups-card > .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-group { padding: 0 16px; border: 0; border-radius: 8px; background: var(--clash-bg-card); }
  .clash-proxy-group-head { min-height: 69px; flex-wrap: nowrap; }
  .clash-proxy-group-icon { flex: none; object-fit: contain; margin-right: 4px; border-radius: 6px; }
  .clash-proxy-group-overview { display: grid; gap: 8px; flex: 1; min-width: 0; }
  .clash-proxy-group-title { font-size: 16px; letter-spacing: 0; }
  .clash-proxy-group-note { justify-content: flex-start; font-size: 13px; gap: 8px; }
  .clash-proxy-group-note .clash-proxy-label { color: var(--clash-text-3); }
  .clash-proxy-group-note .clash-proxy-chip { color: var(--clash-primary); border-color: var(--clash-primary); border-radius: 4px; background: transparent; }
  .clash-proxy-group-badge { height: 24px; min-width: 24px; justify-content: center; border: 0; font-family: inherit; font-size: 13px; font-weight: 400; color: var(--clash-primary); background: color-mix(in srgb,var(--clash-primary) 12%,transparent); }
  .clash-proxy-group > :last-child:not(.clash-proxy-group-head) { margin-bottom: 12px; }
  .clash-proxy-content[data-clash-tab-content="proxies"] .clash-proxy-page-tools { margin-bottom: 0; }

  .clash-proxy-brand { gap: 8px; padding-right: 0; }
  .clash-proxy-brand-name { overflow: hidden; font-size: 20px; }
  .clash-proxy-brand-glyph svg { flex: none; }
  .clash-proxy-nav-item.is-active .clash-proxy-nav-icon { color: var(--clash-text); }
  .clash-proxy-traffic { margin: 0 10px; padding: 0; border: 0; gap: 0; }
  .clash-proxy-traffic > .clash-proxy-traffic-graph { height: 52px; border-top: 1px solid var(--clash-border-soft); border-bottom: 1px solid var(--clash-primary); }
  .clash-proxy-traffic-rates { flex-direction: column; align-items: stretch; gap: 0; }
  .clash-proxy-traffic-rate,.clash-proxy-traffic-memory {
    display: grid;
    grid-template-columns: 20px 1fr 24px;
    height: 30px;
    font: 400 16px/1.5 var(--clash-font);
    text-align: center;
    color: var(--clash-text);
  }
  .clash-proxy-traffic-rate.is-up { color: var(--clash-secondary); }
  .clash-proxy-traffic-rate .clash-proxy-glyph { color: var(--clash-text-3); }
  .clash-proxy-traffic-unit { justify-self: end; font-size: 12px; opacity: 1; color: var(--clash-text); }
  .clash-proxy-header-actions .clash-proxy-btn.is-icon { width: 34px; height: 34px; border: 0; background: transparent; }
  .clash-proxy-home-subscription,.clash-proxy-home-current { min-height: 261px; }
  .clash-proxy-home-kernel,.clash-proxy-home-mode { min-height: 234px; }
  .clash-proxy-home .clash-proxy-btn { font-size: 13px; }
  .clash-proxy-home .clash-proxy-kv { font-size: 14px; }
  .clash-proxy-home-kernel .clash-proxy-card-body { gap: 2px; }
  .clash-proxy-home-kernel .clash-proxy-kv { padding-block: 2px; }
  .clash-proxy-home-current .clash-proxy-now-row:first-child {
    padding: 8px;
    background: color-mix(in srgb,var(--clash-primary) 7%,var(--clash-bg-card));
    border: 1px solid color-mix(in srgb,var(--clash-primary) 15%,var(--clash-bg-card));
    border-radius: 4px;
  }
  .clash-proxy-home-mode .clash-proxy-segmented { margin-top: 8px; border: 0; background: transparent; gap: 8px; }
  .clash-proxy-home-mode .clash-proxy-segment { min-height: 39px; font-size: 14px; background: var(--clash-bg-sunken); }
  .clash-proxy-home-mode .clash-proxy-segment.is-active { background: var(--clash-primary); color: #fff; }
  .clash-proxy-home-mode .clash-proxy-mode-note { padding: 8px; text-align: center; border: 1px solid var(--clash-primary); border-radius: 4px; }
  .clash-proxy-home-plot { position: relative; display: flex; flex-direction: column; text-align: right; padding: 8px; height: 132px; background: color-mix(in srgb,var(--clash-text) 8%,var(--clash-bg-card)); border: 1px solid var(--clash-border); border-radius: 8px; color: var(--clash-primary); }
  .clash-proxy-home-plot span:first-child { color: var(--clash-secondary); }
  .clash-proxy-home-plot .clash-proxy-traffic-graph { flex: 1; min-height: 0; }
  .clash-proxy-home-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; }
  .clash-proxy-home-metric { display: flex; gap: 8px; align-items: center; min-height: 64px; padding: 10px; border: 1px solid var(--clash-border); border-radius: 8px; background: color-mix(in srgb,var(--clash-primary) 5%,var(--clash-bg-card)); font-size: 12px; }
  .clash-proxy-home-metric svg { flex: none; color: var(--clash-primary); }
  .clash-proxy-home-metric strong { display: block; margin-top: 4px; font-size: 16px; }
  .clash-proxy-content[data-clash-tab-content="subscription"] > .clash-proxy-card { width: min(100%,232px); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid { grid-template-columns: repeat(2,minmax(0,232px)); }
  .clash-proxy-content[data-clash-tab-content="logs"] .clash-proxy-logs-card,
  .clash-proxy-content[data-clash-tab-content="rules"] .clash-proxy-rules-card,
  .clash-proxy-content[data-clash-tab-content="test"] .clash-proxy-card { background: transparent; }
  .clash-proxy-logs-card .clash-proxy-loglist { background: transparent; }
  @container (max-width: 650px) {
    .clash-proxy-home,.clash-proxy-settings { grid-template-columns: minmax(0,1fr); }
    .clash-proxy-header { padding-inline: 10px; }
  }
  .clash-proxy-main { position: relative; }
  .clash-proxy-header { height: 63px; }
  .clash-proxy-header .clash-proxy-header-title { font: 700 20px/1.5 system-ui,sans-serif; }
  .clash-proxy-panel { font-family: system-ui,sans-serif; }
  .clash-proxy-nav-item { border-radius: 8px; }
  .clash-proxy-traffic > .clash-proxy-traffic-graph {
    background: linear-gradient(var(--clash-border-soft),var(--clash-border-soft)) center / 100% 1px no-repeat;
  }
  .clash-proxy-page-actions {
    position: absolute; z-index: 2; top: 17px; right: 21px;
    display: flex; align-items: center; gap: 16px; height: 32px;
  }
  .clash-proxy-page-actions .clash-proxy-btn { min-width: 64px; height: 31px; font-size: 13px; }
  .clash-proxy-page-actions .clash-proxy-btn.is-icon {
    width: 34px; min-width: 34px; background: transparent; border: 0; color: var(--clash-text);
  }
  .clash-proxy-page-actions .clash-proxy-btn.is-icon svg { width: 24px; height: 24px; }
  .clash-proxy-main:has(.clash-proxy-page-actions) .clash-proxy-header-actions:empty { display: none; }
  .clash-proxy-scroll:has([data-clash-tab-content="rules"]),
  .clash-proxy-scroll:has([data-clash-tab-content="logs"]),
  .clash-proxy-scroll:has([data-clash-tab-content="test"]) { padding: 0; }
  .clash-proxy-content[data-clash-tab-content="logs"],
  .clash-proxy-content[data-clash-tab-content="test"],
  .clash-proxy-logs-card, .clash-proxy-logs-card > .clash-proxy-card-body { min-height: 100%; flex: 1; }
  .clash-proxy-scroll:has(.clash-proxy-logs-card) { display: flex; flex-direction: column; }
  .clash-proxy-loglist { max-height: none; border: 0; padding: 0; }
  .clash-proxy-logline { margin-inline: 12px; padding: 8px 0; font: 14px/1.35 system-ui,sans-serif; }
  .clash-proxy-log-level { background: transparent; text-transform: uppercase; }
  .clash-proxy-log-level.is-info { color: var(--clash-primary); }
  .clash-proxy-log-msg { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .clash-proxy-list-filter {
    margin: 10px 10px 4px; display: flex; gap: 8px; align-items: center;
  }
  .clash-proxy-list-filter .clash-proxy-select { width: 102px; }
  .clash-proxy-filter { position: relative; flex: 1; min-width: 0; }
  .clash-proxy-filter > .clash-proxy-input, .clash-proxy-list-filter .clash-proxy-select {
    height: 34px; background: var(--clash-bg-card); font-size: 16px;
  }
  .clash-proxy-filter > .clash-proxy-input { padding: 0 78px 0 9px; }
  .clash-proxy-filter-flags { position: absolute; top: 0; right: 6px; height: 100%; display: flex; align-items: center; gap: 2px; }
  .clash-proxy-filter-flags button {
    border: 0; background: transparent; border-radius: 3px;
    color: var(--clash-text-3); font: 14px/1 system-ui,sans-serif; padding: 3px;
  }
  .clash-proxy-filter-flags button:nth-child(2) { text-decoration: underline; }
  .clash-proxy-filter-flags button:last-child { font-weight: 700; font-size: 18px; }
  .clash-proxy-filter-flags button[aria-pressed="true"] { color: var(--clash-primary); background: var(--clash-selected); }
  .clash-proxy-rules-card > .clash-proxy-card-body { gap: 0; }
  .clash-proxy-rule-row {
    min-height: 58px; display: flex; align-items: flex-start; gap: 18px;
    border-bottom: 1px solid var(--clash-border-soft); padding: 5px 16px;
    font: 14px/1.6 system-ui,sans-serif; user-select: text;
  }
  .clash-proxy-rule-row.is-disabled { opacity: .5; }
  .clash-proxy-rule-number { width: 30px; flex: none; text-align: center; line-height: 28px; }
  .clash-proxy-rule-value { font-size: 16px; line-height: 28px; overflow-wrap: anywhere; }
  .clash-proxy-rule-kind { display: inline-block; min-width: 120px; margin-right: 24px; }
  .clash-proxy-inbox { display: grid; justify-items: center; align-content: center; color: #68696e; font-size: 20px; }
  .clash-proxy-inbox-centered { flex: 1; min-height: 130px; }
  [data-clash-tab-content="test"] > .clash-proxy-inbox { margin-top: 10px; }
  .clash-proxy-test-toggle { text-align: center; }
  .clash-proxy-home .clash-proxy-card-head { height: 55px; }
  .clash-proxy-home .clash-proxy-card-actions { gap: 8px; }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn {
    color: var(--clash-primary); border-color: color-mix(in srgb,var(--clash-primary) 52%,transparent); min-height: 30px; border-radius: 6px;
  }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn.is-icon { border: 0; color: var(--clash-text); background: transparent; }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn.is-icon svg { width: 21px; height: 21px; }
  .clash-proxy-home-current .clash-proxy-card-actions .clash-proxy-btn:not(.is-icon) { flex-direction: row-reverse; }
  .clash-proxy-home-profile-row { display: flex; align-items: center; gap: 9px; min-height: 29px; font-size: 14px; }
  .clash-proxy-home-profile-row svg { color: var(--clash-text-3); }
  .clash-proxy-profile-progress { height: 8px; border-radius: 8px; background: color-mix(in srgb,var(--clash-primary) 13%,var(--clash-bg-card)); margin-top: 32px; }
  .clash-proxy-current-chip {
    min-height: 66px; border: 1px solid color-mix(in srgb,var(--clash-primary) 16%,transparent);
    border-radius: 4px; padding: 8px; display: flex; align-items: center; justify-content: space-between;
    background: color-mix(in srgb,var(--clash-primary) 6%,var(--clash-bg-card));
  }
  .clash-proxy-current-name { font-size: 16px; }
  .clash-proxy-current-types { display: flex; gap: 2px; }
  .clash-proxy-current-types .clash-proxy-chip { border-radius: 20px; font-size: 12px; background: transparent; }
  .clash-proxy-current-delay { background: var(--clash-primary); color: #fff; border-radius: 24px; padding: 3px 8px; font-size: 13px; }
  .clash-proxy-current-select {
    height: 44px; margin: 0; padding: 0; border: 1px solid var(--clash-border); border-radius: 4px; position: relative; min-width: 0;
  }
  .clash-proxy-current-select legend { margin-inline: 8px; padding-inline: 4px; color: var(--clash-text-3); font-size: 12px; }
  .clash-proxy-current-select .clash-proxy-select { border: 0; height: 29px; }
  .clash-proxy-current-select .clash-proxy-current-delay { position: absolute; right: 45px; top: 1px; pointer-events: none; }
  .clash-proxy-home-network { min-height: 234px; }
  .clash-proxy-home-network .clash-proxy-segmented, .clash-proxy-home-mode .clash-proxy-segmented {
    border: 0; background: transparent; gap: 8px; padding: 0;
  }
  .clash-proxy-home .clash-proxy-segment {
    border-radius: 6px; display: inline-flex; justify-content: center; align-items: center; gap: 8px; font-size: 14px;
    background: var(--clash-bg-sunken); min-height: 36px; white-space: normal;
  }
  .clash-proxy-home .clash-proxy-segment.is-active { background: var(--clash-primary); color: #fff; opacity: 1; }
  .clash-proxy-home-mode .clash-proxy-segmented { margin-inline: 16px; margin-bottom: 8px; }
  .clash-proxy-home .clash-proxy-mode-note {
    padding: 7px; min-height: 35px; text-align: center; font-size: 12px;
    border: 1px solid var(--clash-primary); border-radius: 4px; background: var(--clash-bg-sunken);
  }
  .clash-proxy-home .clash-proxy-mode-note svg { vertical-align: middle; }
  .clash-proxy-network-control { border-radius: 8px; padding: 8px; background: color-mix(in srgb,var(--clash-primary) 5%,var(--clash-bg-card)); }
  .clash-proxy-network-control > div {
    min-height: 44px; border-radius: 6px; padding: 8px 16px 8px 10px; display: flex;
    align-items: center; gap: 10px; background: color-mix(in srgb,#06943d 8%,var(--clash-bg-card));
  }
  .clash-proxy-network-control > div > svg:first-child { color: #06943d; }
  .clash-proxy-network-control .clash-proxy-switch { margin-left: auto; }
  .clash-proxy-home-plot { background: color-mix(in srgb,gray 16%,var(--clash-bg-card)); }
  .clash-proxy-plot-window {
    position: absolute; top: 6px; left: 40px; padding: 4px 8px; border-radius: 2px;
    color: var(--clash-text-3); background: var(--clash-border-soft); font-weight: 700;
  }
  .clash-proxy-plot-count { position: absolute; bottom: 6px; left: 8px; color: var(--clash-text-3); }
  .clash-proxy-home-metric { --metric-color: var(--clash-primary); background: color-mix(in srgb,var(--metric-color) 6%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-upload { --metric-color: var(--clash-secondary); }
  .clash-proxy-home-metric.is-connections { --metric-color: #06943d; }
  .clash-proxy-home-metric.is-memory { --metric-color: #ff3b30; }
  .clash-proxy-home-metric svg {
    width: 32px; height: 32px; padding: 6px; border-radius: 50%; color: var(--metric-color);
    background: color-mix(in srgb,var(--metric-color) 12%,var(--clash-bg-card));
  }
  .clash-proxy-scroll:has([data-clash-tab-content="proxies"]) { padding: 5px 8px 20px; }
  .clash-proxy-group-tools { gap: 4px; }
  .clash-proxy-group-tools .clash-proxy-btn { width: 28px; border: 0; }
  .clash-proxy-group-tools .clash-proxy-btn svg { width: 18px; height: 18px; }
  .clash-proxy-node-grid { grid-template-columns: repeat(4,minmax(0,1fr)); }
  .clash-proxy-rail .clash-proxy-traffic-memory > svg { width: 15px; height: 15px; }
  @container (max-width: 750px) {
    .clash-proxy-node-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .clash-proxy-group-tools { flex-wrap: wrap; }
  }
  .clash-proxy-settings-column { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .clash-proxy-settings .clash-proxy-card-head { min-height: 58px; padding-bottom: 12px; }
  .clash-proxy-settings .clash-proxy-card-title { font: 700 16px/1.5 system-ui,sans-serif; }
  .clash-proxy-settings-column .clash-proxy-card-body { padding: 0 16px 12px; }
  .clash-proxy-settings .clash-proxy-settings-hint { display: none; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font-size: 14px; }
  .clash-proxy-settings .clash-proxy-settings-row { min-height: 44px; flex-direction: row; }
  .clash-proxy-settings .clash-proxy-settings-control { flex: 0 1 52%; min-width: 0; justify-content: flex-end; }
  .clash-proxy-settings .clash-proxy-settings-control .clash-proxy-input { font-family: inherit; font-size: 15px; }
  .clash-proxy-settings-search { right: 21px; width: min(228px,45%); }
  .clash-proxy-main:has(.clash-proxy-header-actions .is-primary) .clash-proxy-settings-search { right: 110px; }
  .clash-proxy-settings-search .clash-proxy-input { height: 40px; }
  .clash-proxy-page-actions .clash-proxy-segmented { padding: 0; border-color: var(--clash-primary); border-radius: 4px; }
  .clash-proxy-page-actions .clash-proxy-segment { height: 29px; border-radius: 0; padding-inline: 9px; font-size: 13px; color: var(--clash-primary); }
  .clash-proxy-page-actions .clash-proxy-segment.is-active { color: white; }
  .clash-proxy-group-tools .clash-proxy-group-badge { min-width: 33px; }
  .clash-proxy-connections-card { background: transparent; }
  .clash-proxy-connections-card .clash-proxy-table-empty { height: 50vh; }
  .clash-proxy-home .clash-proxy-card-body > .clash-proxy-home-plot { flex: 0 0 132px; }
  .clash-proxy-home-traffic .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-panel[data-clash-theme="dark"] .clash-proxy-home-plot { background: #3e404c; }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel:not([data-clash-theme="light"]) .clash-proxy-home-plot { background: #3e404c; }
  }
  .clash-proxy-home-traffic .clash-proxy-card-title > svg {
    color: var(--clash-secondary); background: color-mix(in srgb,var(--clash-secondary) 13%,var(--clash-bg-card));
  }
  .clash-proxy-home-current .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-home-mode .clash-proxy-segment { min-height: 39px; }
  .clash-proxy-settings h3.clash-proxy-card-title,
  .clash-proxy-settings h3.clash-proxy-card-title .clash-proxy-label { font: 700 16px/1.5 system-ui,sans-serif; color: var(--clash-text); }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font: 400 14px/1.5 system-ui,sans-serif; color: var(--clash-text); }
  .clash-proxy-settings-column .clash-proxy-settings-row + .clash-proxy-settings-row { border-top: 1px solid color-mix(in srgb,var(--clash-border-soft) 30%,transparent); }
  .clash-proxy-settings .clash-proxy-switch .clash-proxy-switch-knob { border: 0; border-radius: 50%; }
  .clash-proxy-settings .clash-proxy-switch:disabled,
  .clash-proxy-home-network .clash-proxy-switch:disabled { opacity: .8; }
  .clash-proxy-settings-search { top: 17px; }
  .clash-proxy-home-network .clash-proxy-mode-note { margin: 0; }
  .clash-proxy-home-network .clash-proxy-network-control { flex: none; }
  .clash-proxy-home-mode .clash-proxy-segmented { width: auto; margin-top: 8px; }
  .clash-proxy-home .clash-proxy-mode-note { margin-top: 0; }
  .clash-proxy-home-network .clash-proxy-segment:disabled { opacity: 1; }
  .clash-proxy-home-network .clash-proxy-segmented,
  .clash-proxy-home-mode .clash-proxy-segmented { position: relative; }
  .clash-proxy-home-network .clash-proxy-segment.is-active,
  .clash-proxy-home-mode .clash-proxy-segment.is-active { position: relative; }
  .clash-proxy-home .clash-proxy-segment.is-active::after {
    position: absolute; content: ''; width: 2px; height: 8px; background: var(--clash-primary); top: 100%; left: 50%;
  }
  .clash-proxy-home-mode .clash-proxy-segment.is-active::after { height: 16px; }
  .clash-proxy-home-mode .clash-proxy-segment { flex-basis: 0; }
  .clash-proxy-home .clash-proxy-home-metric { border-color: color-mix(in srgb,var(--clash-text) 20%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-home-plot { border-color: color-mix(in srgb,var(--clash-text) 20%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-card-title { font-family: system-ui,sans-serif; }
  .clash-proxy-home-metric svg { background: color-mix(in srgb,var(--metric-color) 16%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-upload { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-download { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-connections { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-memory { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-network-control > div { background: color-mix(in srgb,#008169 10%,var(--clash-bg-card)); }
  .clash-proxy-panel:not([data-clash-theme="dark"]) { --clash-empty: #68696e; }
  .clash-proxy-panel[data-clash-theme="dark"] { --clash-empty: #a0a1a9; }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel[data-clash-theme="system"] { --clash-empty: #a0a1a9; }
  }
  .clash-proxy-inbox { color: var(--clash-empty); }
  .clash-proxy-scroll:has([data-clash-tab-content="proxies"]) { padding-top: 4px; }
  .clash-proxy-settings .clash-proxy-card { border-radius: 8px; }
  .clash-proxy-settings-column > .clash-proxy-card:first-child .clash-proxy-card-body { padding-bottom: 8px; }
  .clash-proxy-settings-control .clash-proxy-select-wrap { width: auto; min-width: 100px; }
  .clash-proxy-settings-control .clash-proxy-segmented { border-color: color-mix(in srgb,var(--clash-primary) 55%,transparent); padding: 0; }
  .clash-proxy-settings-control .clash-proxy-segment { border-radius: 0; min-height: 29px; color: var(--clash-primary); }
  .clash-proxy-settings-control .clash-proxy-segment.is-active { color: #fff; }

  .clash-proxy-home .clash-proxy-card-title > .clash-proxy-glyph { flex: none; }
  .clash-proxy-home-current .clash-proxy-current-select .clash-proxy-select-wrap { width: 100%; }
  .clash-proxy-current-select .clash-proxy-select-wrap > svg { right: 16px; }
  .clash-proxy-current-types .clash-proxy-chip:first-child { border: 0; padding-left: 0; color: var(--clash-text); }
  .clash-proxy-home-profile-row { font-size: 15px; }
  .clash-proxy-profile-progress { margin-top: 26px; }
  .clash-proxy-scroll:has([data-clash-tab-content="subscription"]) { padding-top: 10px; }
  .clash-proxy-content[data-clash-tab-content="subscription"] > .clash-proxy-card { width: calc((100% - 8px) / 2); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .clash-proxy-profile.is-configured { border-left: 2px solid var(--clash-primary); }
  .clash-proxy-profile.is-configured .clash-proxy-profile-name { color: var(--clash-primary); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid .clash-proxy-card-title > svg { display: none; }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-input { background: var(--clash-bg-card); height: 34px; }
  .clash-proxy-scroll:has(.clash-proxy-connections-card) { display: flex; flex-direction: column; padding: 0; }
  .clash-proxy-content[data-clash-tab-content="connections"], .clash-proxy-connections-card,
  .clash-proxy-connections-card > .clash-proxy-card-body { flex: 1; }
  .clash-proxy-connection-actions { font-size: 13px; }
  .clash-proxy-connection-count { padding: 6px 10px; border-radius: 4px; background: var(--clash-primary); color: #fff; }
  .clash-proxy-connections-card .clash-proxy-table-wrap { margin: 0 10px; }
  .clash-proxy-connections-card .clash-proxy-table th,
  .clash-proxy-connections-card .clash-proxy-table td { padding-block: 9px; }
  .clash-proxy-rule-row { content-visibility: auto; contain-intrinsic-block-size: auto 47px; }
  .clash-proxy-rules-card .clash-proxy-list-filter { margin-top: 9px; }
  .clash-proxy-home-current .clash-proxy-current-name { font-weight: 500; line-height: 24px; }
  .clash-proxy-home-current .clash-proxy-current-chip { padding-block: 4px; }
  .clash-proxy-home-current .clash-proxy-current-types { min-height: 24px; align-items: center; }
  .clash-proxy-home-current .clash-proxy-current-select .clash-proxy-select { height: 32px; font-size: 16px; line-height: 24px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child .clash-proxy-settings-row { min-height: 47px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child { min-height: 483px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) { min-height: 390px; }
  .clash-proxy-settings.is-filtered .clash-proxy-settings-column > .clash-proxy-card { min-height: 0; }
  .clash-proxy-home-profile-row { min-height: 28px; line-height: 20px; }
  .clash-proxy-home-subscription .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-home-subscription .clash-proxy-profile-percent { margin-bottom: 0; }
  .clash-proxy-home-subscription .clash-proxy-profile-progress { margin-top: 16px; }
  .clash-proxy-home .clash-proxy-card-title > svg { background: color-mix(in srgb,var(--clash-primary) 13%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-card-title > svg { background: color-mix(in srgb,var(--clash-secondary) 13%,var(--clash-bg-card)); }
  .clash-proxy-home-current .clash-proxy-current-select { height: 44px; }
  .clash-proxy-home-current .clash-proxy-current-select:first-of-type { margin-top: 1px; }
  .clash-proxy-home-current .clash-proxy-current-delay { min-width: 41px; text-align: center; }
  .clash-proxy-home-current .clash-proxy-card-actions .is-icon:disabled { opacity: .7; }
  .clash-proxy-home-plot .clash-proxy-traffic-graph { position: absolute; inset: 18px 8px 16px; height: calc(100% - 34px); }
  .clash-proxy-home-plot .clash-proxy-traffic-graph polyline { stroke-width: 2; }
  .clash-proxy-plot-smooth { position: absolute; right: 10px; bottom: 8px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); }
  .clash-proxy-current-hint { position: absolute; right: 30px; bottom: 12px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); pointer-events: none; }
  .clash-proxy-current-select { position: relative; }
  .clash-proxy-profile-percent { display: block; margin-bottom: 6px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); }
  .clash-proxy-home-plot > span { z-index: 1; }
  .clash-proxy-home-plot > span:nth-child(2) { color: var(--clash-primary); }
  .clash-proxy-panel[lang="zh"] .clash-proxy-group-tools .clash-proxy-btn { padding-inline: 4px; }
  .clash-proxy-panel[data-clash-theme="dark"] { --clash-bg-card:#282a36; --clash-bg-app:#1f2029; --clash-bg-sunken:#242632; }
  .clash-proxy-panel[data-clash-theme="light"] { --clash-bg-card:#fff; --clash-bg-app:#f5f5f5; --clash-bg-sunken:#f3f4f6; }
  .clash-proxy-settings { grid-template-columns: repeat(2,345px); grid-template-rows:auto; column-gap:12px; row-gap:12px; }
  .clash-proxy-settings-column { gap:12px; }
  .clash-proxy-settings-column > .clash-proxy-card { border:0; box-shadow:none; background:var(--clash-bg-card); overflow:hidden; }
  .clash-proxy-settings .clash-proxy-card-head { height:55px; min-height:55px; padding:8px 16px; align-items:center; border-bottom:1px solid var(--clash-border-soft); }
  .clash-proxy-settings-column .clash-proxy-card-body { padding:0 16px 12px; gap:0; }
  .clash-proxy-settings .clash-proxy-settings-row { min-height:39px; padding:2px 0; gap:8px; align-items:center; }
  .clash-proxy-settings .clash-proxy-settings-label { flex:1 1 auto; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font:400 16px/1.4 system-ui,sans-serif; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label-text { font:inherit; color:inherit; }
  .clash-proxy-settings .clash-proxy-settings-control { flex:0 0 auto; }
  .clash-proxy-settings .clash-proxy-settings-control .clash-proxy-select { height:38px; border-radius:8px; }
  .clash-proxy-settings .clash-proxy-segmented { height:31px; border-radius:8px; }
  .clash-proxy-settings-column:first-child > .clash-proxy-card:first-child { min-height:237px; }
  .clash-proxy-settings-column:first-child > .clash-proxy-card:nth-child(2) { min-height:572px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child { min-height:483px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) { min-height:584px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child .clash-proxy-settings-row { min-height:46px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) .clash-proxy-settings-row { min-height:43px; }
  .clash-proxy-settings-value { max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; color:var(--clash-text-2); }
  .clash-proxy-settings-search { left:50%; right:auto; top:17px; width:260px; transform:translateX(-50%); }
  .clash-proxy-settings-search .clash-proxy-input { height:38px; border-radius:8px; }
  .clash-proxy-header-actions .clash-proxy-btn.is-icon { width:34px; min-width:34px; height:34px; }
  .clash-proxy-settings .clash-proxy-btn { height:31px; }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost { border:0; background:transparent; padding:0 2px; color:var(--clash-text-2); }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost svg { width:16px; height:16px; }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost:not(:has(svg)) { font-size:14px; }
  @container (max-width: 650px) {
    .clash-proxy-home-current .clash-proxy-card-actions .is-icon { display: none; }
    .clash-proxy-connection-actions > span { display: none; }
    .clash-proxy-page-tools.clash-proxy-page-actions { gap: 4px; }
  }
`,
  '@media (prefers-reduced-motion: reduce){.clash-proxy-panel *{transition:none !important;animation:none !important;}.clash-proxy-spinner{border-top-color:var(--clash-primary);}}'
];

function detectHostZoom(start) {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return 1;
  var zoom = 1;
  var node = start || document.body;
  if (!node) return 1;
  while (node) {
    var value = window.getComputedStyle(node).zoom;
    if (value && value !== 'normal' && value !== '1') zoom *= Number(value);
    node = node.parentElement;
  }
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

function ensureStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.querySelector('style[data-clash-proxy="panel-styles"]')) return;
  var style = document.createElement('style');
  style.setAttribute('data-clash-proxy', 'panel-styles');
  var hostZoom = detectHostZoom();
  var zoomRule = hostZoom === 1 ? '' : '\n.clash-proxy-panel{zoom:' + String(1 / hostZoom) + ';}';
  style.textContent = PANEL_CSS.join('\n') + zoomRule;
  document.head.appendChild(style);
}

// ------------------------------------------------------------- widgets

return __exports(["PANEL_CSS","detectHostZoom","ensureStyles"]);
  };
  __defs["entry.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// entry.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { FRAMEWORK_T, NS, PANEL_ID } = __req("core.js");
var { ClashPanelIcon } = __req("glyphs.js");
var { MESSAGES } = __req("messages.js");
var { ClashProxyPage } = __req("panel.js");
function apply(ctx) {
  ctx.effect(function () {
    return ctx.locale.register(NS, { zh: MESSAGES.zh, en: MESSAGES.en });
  }, 'clash-proxy: dictionaries');

  var frameworkBind = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null;
  FRAMEWORK_T = typeof frameworkBind === 'function' ? frameworkBind : null;
  var t = function (key) { return (typeof FRAMEWORK_T === 'function' ? FRAMEWORK_T(key) : key); };

  ctx.effect(function () {
    return ctx.slots.inject('sidebar.panellist', function () {
      return ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 10,
        label: function () { return (typeof FRAMEWORK_T === 'function' ? FRAMEWORK_T('panelLabel') : t('panelLabel')); },
        locale: NS
      }, ClashPanelIcon);
    });
  }, 'clash-proxy: sidebar entry');

  ctx.effect(function () {
    return ctx.slots.inject('main', function* () {
      yield ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        children: { 'clashProxy.tab': { kind: 'list', scope: 'root' } }
      }, ClashProxyPage);
    });
  }, 'clash-proxy: panel page');
}

// ------------------------------------------------------------- i18n

return __exports(["apply"]);
  };
  __defs["glyphs.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// glyphs.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { cx } = __req("hooks.js");
var { createElement } = __req("react.js");
let ICON_SPECS = {
  brand: [
    { tag: 'path', d: 'M5.1 10.1 5.7 4.2 10.1 6.9' },
    { tag: 'path', d: 'M18.9 10.1 18.3 4.2 13.9 6.9' },
    { tag: 'path', d: 'M12 7.2c4.3 0 7.2 3 7.2 6.8 0 3.9-3.2 6.5-7.2 6.5s-7.2-2.6-7.2-6.5C4.8 10.2 7.7 7.2 12 7.2z' },
    { tag: 'circle', cx: 9.5, cy: 13.6, r: 1, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 14.5, cy: 13.6, r: 1, fill: 'currentColor', stroke: 'none' },
    { tag: 'path', d: 'M10.9 16.1h2.2l-1.1 1.6z', fill: 'currentColor', stroke: 'none' }
  ],
  'nav-home': [
    { tag: 'path', d: 'M4 10.6L12 3.8l8 6.8V19a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 20.2z' },
    { tag: 'path', d: 'M9.6 20.2v-5.4h4.8v5.4' }
  ],
  'nav-proxies': [
    { tag: 'path', d: 'M2.6 8.9a13.4 13.4 0 0 1 18.8 0' },
    { tag: 'path', d: 'M5.8 12.2a8.8 8.8 0 0 1 12.4 0' },
    { tag: 'path', d: 'M9 15.5a4.4 4.4 0 0 1 6 0' },
    { tag: 'circle', cx: 12, cy: 18.4, r: 1.1, fill: 'currentColor', stroke: 'none' }
  ],
  'nav-profiles': [
    { tag: 'path', d: 'M12 3.4 3.6 7.3l8.4 3.9 8.4-3.9z' },
    { tag: 'path', d: 'M3.6 12l8.4 3.9 8.4-3.9' },
    { tag: 'path', d: 'M3.6 16.4l8.4 3.9 8.4-3.9' }
  ],
  'nav-connections': [
    { tag: 'circle', cx: 12, cy: 12, r: 8.8 },
    { tag: 'path', d: 'M3.2 12h17.6' },
    { tag: 'path', d: 'M12 3.2c3.3 0 5.9 4 5.9 8.8s-2.6 8.8-5.9 8.8' },
    { tag: 'path', d: 'M12 3.2c-3.3 0-5.9 4-5.9 8.8s2.6 8.8 5.9 8.8' }
  ],
  'nav-rules': [
    { tag: 'path', d: 'M4 6.6h9.4' },
    { tag: 'path', d: 'M4 12h9.4' },
    { tag: 'path', d: 'M4 17.4h9.4' },
    { tag: 'circle', cx: 18, cy: 6.6, r: 1.2, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 18, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 18, cy: 17.4, r: 1.2, fill: 'currentColor', stroke: 'none' }
  ],
  'nav-logs': [
    { tag: 'path', d: 'M6 4.2h9.2l3.6 3.6V19.8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1z' },
    { tag: 'path', d: 'M15 4.4v3.6h3.6' },
    { tag: 'path', d: 'M8.2 12h7.6' },
    { tag: 'path', d: 'M8.2 15.6h5.4' }
  ],
  'nav-test': [
    { tag: 'path', d: 'M4.4 17.6a8 8 0 1 1 15.2 0' },
    { tag: 'path', d: 'M12 14.4l4.2-4.6' },
    { tag: 'circle', cx: 12, cy: 14.4, r: 1.2, fill: 'currentColor', stroke: 'none' }
  ],
  'nav-settings': [
    { tag: 'path', d: 'M3.6 7.4h9.8' },
    { tag: 'path', d: 'M17.6 7.4h2.8' },
    { tag: 'circle', cx: 15.4, cy: 7.4, r: 2.1 },
    { tag: 'path', d: 'M3.6 12h2.4' },
    { tag: 'path', d: 'M10.4 12h10' },
    { tag: 'circle', cx: 8.2, cy: 12, r: 2.1 },
    { tag: 'path', d: 'M3.6 16.6h7' },
    { tag: 'path', d: 'M14.6 16.6h5.8' },
    { tag: 'circle', cx: 12.4, cy: 16.6, r: 2.1 }
  ],
  check: [{ tag: 'path', d: 'M4.8 12.4l4.7 4.6L19.2 7.4' }],
  close: [
    { tag: 'path', d: 'M5.8 5.8l12.4 12.4' },
    { tag: 'path', d: 'M18.2 5.8L5.8 18.2' }
  ],
  refresh: [
    { tag: 'path', d: 'M19.4 12a7.4 7.4 0 1 1-2.2-5.2' },
    { tag: 'path', d: 'M19.6 4.2v3.8h-3.8' }
  ],
  restart: [
    { tag: 'path', d: 'M4.6 12a7.4 7.4 0 1 1 2.2-5.2' },
    { tag: 'path', d: 'M4.4 4.2v3.8h3.8' }
  ],
  play: [{ tag: 'path', d: 'M8.2 5.4 19 12 8.2 18.6z', fill: 'currentColor', stroke: 'none' }],
  stop: [{ tag: 'rect', x: 6.6, y: 6.6, width: 10.8, height: 10.8, rx: 1.6, fill: 'currentColor', stroke: 'none' }],
  chevronDown: [{ tag: 'path', d: 'M6.6 9.4 12 15 17.4 9.4' }],
  chevronUp: [{ tag: 'path', d: 'M6.6 14.6 12 9 17.4 14.6' }],
  chevronRight: [{ tag: 'path', d: 'M9.4 6.6 15 12 9.4 17.4' }],
  arrowUp: [
    { tag: 'path', d: 'M12 19V5.6' },
    { tag: 'path', d: 'M6.9 10.7 12 5.4 17.1 10.7' }
  ],
  arrowDown: [
    { tag: 'path', d: 'M12 5v13.4' },
    { tag: 'path', d: 'M6.9 13.3 12 18.6 17.1 13.3' }
  ],
  search: [
    { tag: 'circle', cx: 11, cy: 11, r: 6.2 },
    { tag: 'path', d: 'M15.6 15.6 20.2 20.2' }
  ],
  memory: [
    { tag: 'rect', x: 7.2, y: 7.2, width: 9.6, height: 9.6, rx: 1.6 },
    { tag: 'path', d: 'M10 3.8v3.4M14 3.8v3.4M10 16.8v3.4M14 16.8v3.4M3.8 10h3.4M3.8 14h3.4M16.8 10h3.4M16.8 14h3.4' }
  ],
  drag: [
    { tag: 'circle', cx: 9.2, cy: 7, r: 1.3, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 14.8, cy: 7, r: 1.3, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 9.2, cy: 12, r: 1.3, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 14.8, cy: 12, r: 1.3, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 9.2, cy: 17, r: 1.3, fill: 'currentColor', stroke: 'none' },
    { tag: 'circle', cx: 14.8, cy: 17, r: 1.3, fill: 'currentColor', stroke: 'none' }
  ],
  activity: [{ tag: 'path', d: 'M3.6 12.6h3.6l2.2-6 3.6 11.6 2.4-5.6h5.6' }],
  clock: [
    { tag: 'circle', cx: 12, cy: 12, r: 7.6 },
    { tag: 'path', d: 'M12 7.8v4.6h3.3' }
  ]
};

function renderIconSpec(spec, size, className, strokeWidth) {
  var elements = [];
  for (var i = 0; i < spec.length; i += 1) {
    var item = spec[i];
    var attrs = {
      key: i,
      stroke: item.stroke || 'currentColor',
      strokeWidth: item.stroke === 'none' ? 0 : (item.width || strokeWidth || 1.7),
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      fill: item.fill || 'none'
    };
    var keys = ['d', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'rx'];
    for (var k = 0; k < keys.length; k += 1) {
      if (item[keys[k]] !== undefined) attrs[keys[k]] = item[keys[k]];
    }
    elements.push(createElement(item.tag, attrs));
  }
  return createElement('svg', {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    'aria-hidden': 'true',
    focusable: 'false',
    className: className
  }, elements);
}

let MATERIAL_PATHS = {
  memory: ['M14 9h-4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-4c0-.55-.45-1-1-1m-1 4h-2v-2h2zm8-3c0-.55-.45-1-1-1h-1V7c0-1.1-.9-2-2-2h-2V4c0-.55-.45-1-1-1s-1 .45-1 1v1h-2V4c0-.55-.45-1-1-1s-1 .45-1 1v1H7c-1.1 0-2 .9-2 2v2H4c-.55 0-1 .45-1 1s.45 1 1 1h1v2H4c-.55 0-1 .45-1 1s.45 1 1 1h1v2c0 1.1.9 2 2 2h2v1c0 .55.45 1 1 1s1-.45 1-1v-1h2v1c0 .55.45 1 1 1s1-.45 1-1v-1h2c1.1 0 2-.9 2-2v-2h1c.55 0 1-.45 1-1s-.45-1-1-1h-1v-2h1c.55 0 1-.45 1-1m-5 7H8c-.55 0-1-.45-1-1V8c0-.55.45-1 1-1h8c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1'],
  activity: ['m4.2 17.78 5.3-5.3 3.25 3.25c.41.41 1.07.39 1.45-.04l7.17-8.07c.35-.39.33-.99-.04-1.37-.4-.4-1.07-.39-1.45.04l-6.39 7.18-3.29-3.29a.996.996 0 0 0-1.41 0l-6.09 6.1c-.39.39-.39 1.02 0 1.41l.09.09c.39.39 1.03.39 1.41 0'],
  clock: ['M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2M12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8m-.22-13h-.06c-.4 0-.72.32-.72.72v4.72c0 .35.18.68.49.86l4.15 2.49c.34.2.78.1.98-.24.21-.34.1-.79-.25-.99l-3.87-2.3V7.72c0-.4-.32-.72-.72-.72'],
  search: ['M15.5 14h-.79l-.28-.27c1.2-1.4 1.82-3.31 1.48-5.34-.47-2.78-2.79-5-5.59-5.34-4.23-.52-7.79 3.04-7.27 7.27.34 2.8 2.56 5.12 5.34 5.59 2.03.34 3.94-.28 5.34-1.48l.27.28v.79l4.25 4.25c.41.41 1.08.41 1.49 0s.41-1.08 0-1.49zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14'],
  refresh: ['M17.65 6.35c-1.63-1.63-3.94-2.57-6.48-2.31-3.67.37-6.69 3.35-7.1 7.02C3.52 15.91 7.27 20 12 20c3.19 0 5.93-1.87 7.21-4.56.32-.67-.16-1.44-.9-1.44-.37 0-.72.2-.88.53-1.13 2.43-3.84 3.97-6.8 3.31-2.22-.49-4.01-2.3-4.48-4.52C5.31 9.44 8.26 6 12 6c1.66 0 3.14.69 4.22 1.78l-1.51 1.51c-.63.63-.19 1.71.7 1.71H19c.55 0 1-.45 1-1V6.41c0-.89-1.08-1.34-1.71-.71z'],
  play: ['M8 6.82v10.36c0 .79.87 1.27 1.54.84l8.14-5.18c.62-.39.62-1.29 0-1.69L9.54 5.98C8.87 5.55 8 6.03 8 6.82'],
  stop: ['M8 6h8c1.1 0 2 .9 2 2v8c0 1.1-.9 2-2 2H8c-1.1 0-2-.9-2-2V8c0-1.1.9-2 2-2'],
  restart: ['M12 5V3.21c0-.45-.54-.67-.85-.35l-2.8 2.79c-.2.2-.2.51 0 .71l2.79 2.79c.32.31.86.09.86-.36V7c3.31 0 6 2.69 6 6 0 2.72-1.83 5.02-4.31 5.75-.42.12-.69.52-.69.95 0 .65.62 1.16 1.25.97C17.57 19.7 20 16.64 20 13c0-4.42-3.58-8-8-8m-6 8c0-1.34.44-2.58 1.19-3.59.3-.4.26-.95-.09-1.31-.42-.42-1.14-.38-1.5.1-1 1.34-1.6 3-1.6 4.8 0 3.64 2.43 6.7 5.75 7.67.63.19 1.25-.32 1.25-.97 0-.43-.27-.83-.69-.95C7.83 18.02 6 15.72 6 13'],
  check: ['M9 16.17 5.53 12.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.18 4.18c.39.39 1.02.39 1.41 0L20.29 7.71c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0z'],
  close: ['M18.3 5.71a.996.996 0 0 0-1.41 0L12 10.59 7.11 5.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41L10.59 12 5.7 16.89c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L12 13.41l4.89 4.89c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L13.41 12l4.89-4.89c.38-.38.38-1.02 0-1.4'],
  chevronRight: ['M9.29 6.71c-.39.39-.39 1.02 0 1.41L13.17 12l-3.88 3.88c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41L10.7 6.7c-.38-.38-1.02-.38-1.41.01'],
  chevronDown: ['M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z'],
  chevronUp: ['M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z'],
  arrowUp: ['M13 19V7.83l4.88 4.88c.39.39 1.03.39 1.42 0s.39-1.02 0-1.41l-6.59-6.59a.996.996 0 0 0-1.41 0l-6.6 6.58c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L11 7.83V19c0 .55.45 1 1 1s1-.45 1-1'],
  arrowDown: ['M11 5v11.17l-4.88-4.88c-.39-.39-1.03-.39-1.42 0s-.39 1.02 0 1.41l6.59 6.59c.39.39 1.02.39 1.41 0l6.59-6.59c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0L13 16.17V5c0-.55-.45-1-1-1s-1 .45-1 1'],
  drag: ['M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2m-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2'],
  historyEdu: ['M9 4v1.38c-.83-.33-1.72-.5-2.61-.5-1.79 0-3.58.68-4.95 2.05l3.33 3.33h1.11v1.11c.86.86 1.98 1.31 3.11 1.36V15H6v3c0 1.1.9 2 2 2h10c1.66 0 3-1.34 3-3V4zm-1.11 6.41V8.26H5.61L4.57 7.22a5.07 5.07 0 0 1 1.82-.34c1.34 0 2.59.52 3.54 1.46l1.41 1.41-.2.2c-.51.51-1.19.8-1.92.8-.47 0-.93-.12-1.33-.34M19 17c0 .55-.45 1-1 1s-1-.45-1-1v-2h-6v-2.59c.57-.23 1.1-.57 1.56-1.03l.2-.2L15.59 14H17v-1.41l-6-5.97V6h8z'],
  directions: ['m21.71 11.29-9-9a.996.996 0 0 0-1.41 0l-9 9a.996.996 0 0 0 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 0 0 0-1.41M14 14.5V12h-4v2c0 .55-.45 1-1 1s-1-.45-1-1v-3c0-.55.45-1 1-1h5V7.5l3.15 3.15c.2.2.2.51 0 .71z'],
  language: ['M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2m6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56M12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96M4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56m2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8M12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96M14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2m.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56M16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2z'],
  multiStop: ['M17 5.21c0-.45.54-.67.85-.35l2.79 2.79c.2.2.2.51 0 .71l-2.79 2.79c-.31.31-.85.09-.85-.36V9h-3c-.55 0-1-.45-1-1s.45-1 1-1h3zM10 7c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1M6 7c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1m1 10h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-1.79c0-.45-.54-.67-.85-.35l-2.79 2.79c-.2.2-.2.51 0 .71l2.79 2.79c.31.31.85.09.85-.36zm7 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1m4 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1'],
  event: ['M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 16H5V10h14zm0-12H5V6h14zm-7 5h5v5h-5z'],
  troubleshoot: ['m21.29 19.88-3.98-3.98c1.3-1.67 1.96-3.85 1.58-6.2-.54-3.41-3.33-6.14-6.75-6.62C7.57 2.44 3.61 5.69 3.07 10h2.02c.53-3.13 3.48-5.44 6.85-4.93 2.61.4 4.7 2.57 5.02 5.2C17.39 13.9 14.55 17 11 17c-2.42 0-4.5-1.44-5.45-3.5H3.4C4.45 16.69 7.46 19 11 19c1.85 0 3.55-.63 4.9-1.69l3.98 3.98c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41', 'm8.43 9.69 1.03 4.47c.11.49.55.84 1.05.84.46 0 .87-.3 1.02-.74l1.01-3.04.69 1.66c.16.37.52.62.92.62h.58c.41 0 .75-.34.75-.75s-.34-.75-.75-.75h-.23l-.97-2.34c-.17-.4-.56-.66-1-.66h-.05c-.46 0-.87.3-1.02.74l-.88 2.63-1.04-4.54C9.43 7.35 8.99 7 8.49 7c-.47 0-.89.31-1.03.76L6.45 11h-4.7c-.41 0-.75.34-.75.75s.34.75.75.75h5.07c.44 0 .82-.28.95-.7z'],
  cloudUploadRounded: ['M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96M14 13v4h-4v-4H7l4.65-4.65c.2-.2.51-.2.71 0L17 13z'],
  errorOutline: ['M12 7c.55 0 1 .45 1 1v4c0 .55-.45 1-1 1s-1-.45-1-1V8c0-.55.45-1 1-1m-.01-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2M12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8m1-3h-2v-2h2z'],
  networkCheck: ['M15.9 5c-.17 0-.32.09-.41.23l-.07.15-5.18 11.65c-.16.29-.26.61-.26.96 0 1.11.9 2.01 2.01 2.01.96 0 1.77-.68 1.96-1.59l.01-.03L16.4 5.5c0-.28-.22-.5-.5-.5M2.06 10.06c.51.51 1.33.55 1.89.09 2.76-2.26 6.24-3.18 9.58-2.76l1.19-2.68c-4.35-.78-8.96.3-12.57 3.25-.64.53-.68 1.51-.09 2.1m19.88 0c.59-.59.55-1.57-.1-2.1-1.36-1.11-2.86-1.95-4.44-2.53l-.53 2.82c1.13.47 2.19 1.09 3.17 1.89.58.46 1.39.43 1.9-.08m-4.03 4.03c.6-.6.56-1.63-.14-2.12-.46-.33-.94-.61-1.44-.86l-.55 2.92c.11.07.22.14.32.22.57.4 1.33.32 1.81-.16m-11.83-.01c.5.5 1.27.54 1.85.13.94-.66 2.01-1.06 3.1-1.22l1.28-2.88c-2.13-.06-4.28.54-6.09 1.84-.69.51-.74 1.53-.14 2.13'],
  inbox: ['M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m0 16H5v-3h3.56c.69 1.19 1.97 2 3.45 2s2.75-.81 3.45-2H19zm0-5h-4.99c0 1.1-.9 2-2 2s-2-.9-2-2H5V5h14z'],
  cloudUpload: ['M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96M19 18H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3M8 13h2.55v3h2.9v-3H16l-4-4z'],
  cloudDownload: ['M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96M17 13l-4.65 4.65c-.2.2-.51.2-.71 0L7 13h3V9h4v4z'],
  speed: ['m20.38 8.57-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44z', 'M10.59 15.41a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83'],
  history: ['M11 8v5l4.25 2.52.77-1.28-3.52-2.09V8zm10 2V3l-2.64 2.64C16.74 4.01 14.49 3 12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9h-2c0 3.86-3.14 7-7 7s-7-3.14-7-7 3.14-7 7-7c1.93 0 3.68.79 4.95 2.05L14 10z'],
  router: ['M16 4.2c1.5 0 3 .6 4.2 1.7l.8-.8C19.6 3.7 17.8 3 16 3s-3.6.7-5 2.1l.8.8C13 4.8 14.5 4.2 16 4.2m-3.3 2.5.8.8c.7-.7 1.6-1 2.5-1s1.8.3 2.5 1l.8-.8c-.9-.9-2.1-1.4-3.3-1.4s-2.4.5-3.3 1.4M19 13h-2V9h-2v4H5c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2m0 6H5v-4h14zM6 16h2v2H6zm3.5 0h2v2h-2zm3.5 0h2v2h-2z'],
  computer: ['M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H1c-.55 0-1 .45-1 1s.45 1 1 1h22c.55 0 1-.45 1-1s-.45-1-1-1zM5 6h14c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1H5c-.55 0-1-.45-1-1V7c0-.55.45-1 1-1'],
  radar: ['M19.74 18.33C21.15 16.6 22 14.4 22 12c0-5.52-4.48-10-10-10S2 6.48 2 12s4.48 10 10 10c2.4 0 4.6-.85 6.33-2.26.27-.22.53-.46.78-.71.03-.03.05-.06.07-.08.2-.2.39-.41.56-.62M12 20c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8c0 1.85-.63 3.54-1.69 4.9l-1.43-1.43c.69-.98 1.1-2.17 1.1-3.46 0-3.31-2.69-6-6-6s-6 2.69-6 6 2.69 6 6 6c1.3 0 2.51-.42 3.49-1.13l1.42 1.42C15.54 19.37 13.85 20 12 20m1.92-7.49c.17-.66.02-1.38-.49-1.9l-.02-.02c-.77-.77-2-.78-2.78-.04-.01.01-.03.02-.05.04-.78.78-.78 2.05 0 2.83l.02.02c.52.51 1.25.67 1.91.49l1.51 1.51c-.6.36-1.29.58-2.04.58-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4c0 .73-.21 1.41-.56 2z'],
  wifiTest: ['M15.9 5c-.17 0-.32.09-.41.23l-.07.15-5.18 11.65c-.16.29-.26.61-.26.96 0 1.11.9 2.01 2.01 2.01.96 0 1.77-.68 1.96-1.59l.01-.03L16.4 5.5c0-.28-.22-.5-.5-.5M1 9l2 2c2.88-2.88 6.79-4.08 10.53-3.62l1.19-2.68C9.89 3.84 4.74 5.27 1 9m20 2 2-2c-1.64-1.64-3.55-2.82-5.59-3.57l-.53 2.82c1.5.62 2.9 1.53 4.12 2.75m-4 4 2-2c-.8-.8-1.7-1.42-2.66-1.89l-.55 2.92c.42.27.83.59 1.21.97M5 13l2 2c1.13-1.13 2.56-1.79 4.03-2l1.28-2.88c-2.63-.08-5.3.87-7.31 2.88'],
  sort: ['M4 18h4c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1s.45 1 1 1M3 7c0 .55.45 1 1 1h16c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1m1 6h10c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1s.45 1 1 1'],
  target: ['M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4m8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V2c0-.55-.45-1-1-1s-1 .45-1 1v1.06C6.83 3.52 3.52 6.83 3.06 11H2c-.55 0-1 .45-1 1s.45 1 1 1h1.06c.46 4.17 3.77 7.48 7.94 7.94V22c0 .55.45 1 1 1s1-.45 1-1v-1.06c4.17-.46 7.48-3.77 7.94-7.94H22c.55 0 1-.45 1-1s-.45-1-1-1zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7'],
  copy: ['M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2m0 16H8V7h11z'],
  eyeOff: ['M12 5c-7.35 0-10 7-10 7.0 2.73 4.39 4.92 6.5 7 7.94l1.44 1.44 9.62 9.62 1.27-1.27-2.6-2.6C21.27 15.89 22 12 22 12c-1.44-3.5-4.9-7-10-7m0 2c3.79 0 7.17 2.13 8.82 5.5-.65 1.32-1.5 2.44-2.5 3.36l-1.5-1.5c1.09-.9 1.9-2.05 2.28-3.36-.9-1.79-2.43-3.3-4.33-4.1l-1.4 1.41c-.5-.2-1.05-.31-1.62-.31m-2.61 1.05C7.9 6.1 6.28 7.6 5.32 9.5c.66 1.31 1.5 2.44 2.5 3.36l1.5-1.5c-1.09-.9-1.9-2.05-2.28-3.36C9 7.53 10.5 6 12 6'],
  eye: ['M12 6c3.79 0 7.17 2.13 8.82 5.5C19.17 14.87 15.79 17 12 17s-7.17-2.13-8.82-5.5C4.83 8.13 8.21 6 12 6m0-2C7 4 2.73 7.11 1 11.5 2.73 15.89 7 19 12 19s9.27-3.11 11-7.5C21.27 7.11 17 4 12 4m0 5c1.38 0 2.5 1.12 2.5 2.5S13.38 14 12 14s-2.5-1.12-2.5-2.5S10.62 9 12 9m0-2c-2.48 0-4.5 2.02-4.5 4.5S9.52 16 12 16s4.5-2.02 4.5-4.5S14.48 7 12 7'],
  broadcast: ['M14 12c0 .74-.4 1.38-1 1.72V21c0 .55-.45 1-1 1s-1-.45-1-1v-7.28c-.6-.35-1-.98-1-1.72 0-1.1.9-2 2-2s2 .9 2 2m-3.25-5.87c-2.27.46-4.12 2.28-4.61 4.55-.4 1.86.07 3.62 1.08 4.94.35.45 1.03.47 1.43.07l.07-.07c.34-.34.34-.87.06-1.25-.68-.9-.98-2.1-.66-3.37.35-1.42 1.52-2.57 2.95-2.88C13.69 7.52 16 9.49 16 12c0 .87-.28 1.67-.76 2.32-.3.41-.29.97.07 1.33.44.44 1.17.37 1.54-.14.72-.98 1.15-2.2 1.15-3.51 0-3.72-3.39-6.65-7.25-5.87m.08-4.06c-4.53.51-8.22 4.18-8.76 8.71-.35 2.95.59 5.67 2.32 7.7.37.43 1.03.46 1.43.06l.05-.05c.35-.35.38-.92.05-1.3-1.56-1.83-2.33-4.37-1.7-7.06.7-3.01 3.18-5.39 6.22-5.97C15.53 3.18 20 7.08 20 12c0 1.96-.72 3.76-1.9 5.16-.34.4-.31.98.05 1.35.42.42 1.11.39 1.49-.07C21.11 16.7 22 14.46 22 12c0-5.91-5.13-10.62-11.17-9.93'],
  chain: ['M17 7h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c1.65 0 3 1.35 3 3s-1.35 3-3 3h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c2.76 0 5-2.24 5-5s-2.24-5-5-5m-9 5c0 .55.45 1 1 1h6c.55 0 1-.45 1-1s-.45-1-1-1H9c-.55 0-1 .45-1 1m2 3H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h3c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h3c.55 0 1-.45 1-1s-.45-1-1-1'],
  pause: ['M10 16c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1s-1 .45-1 1v6c0 .55.45 1 1 1m2-14C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8m2-4c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1s-1 .45-1 1v6c0 .55.45 1 1 1'],
  arrows: ['M16 17.01V11c0-.55-.45-1-1-1s-1 .45-1 1v6.01h-1.79c-.45 0-.67.54-.35.85l2.79 2.78c.2.19.51.19.71 0l2.79-2.78c.32-.31.09-.85-.35-.85zM8.65 3.35 5.86 6.14c-.32.31-.1.85.35.85H8V13c0 .55.45 1 1 1s1-.45 1-1V6.99h1.79c.45 0 .67-.54.35-.85L9.35 3.35c-.19-.19-.51-.19-.7 0'],
  help: ['M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8m-1-4h2v2h-2zm1.61-9.96c-2.06-.3-3.88.97-4.43 2.79-.18.58.26 1.17.87 1.17h.2c.41 0 .74-.29.88-.67.32-.89 1.27-1.5 2.3-1.28.95.2 1.65 1.13 1.57 2.1-.1 1.34-1.62 1.63-2.45 2.88 0 .01-.01.01-.01.02-.01.02-.02.03-.03.05-.09.15-.18.32-.25.5-.01.03-.03.05-.04.08-.01.02-.01.04-.02.07-.12.34-.2.75-.2 1.25h2c0-.42.11-.77.28-1.07.02-.03.03-.06.05-.09.08-.14.18-.27.28-.39.01-.01.02-.03.03-.04.1-.12.21-.23.33-.34.96-.91 2.26-1.65 1.99-3.56-.24-1.74-1.61-3.21-3.35-3.47'],
  pin: ['M14 4v5c0 1.12.37 2.16 1 3H9c.65-.86 1-1.9 1-3V4zm3-2H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3V4h1c.55 0 1-.45 1-1s-.45-1-1-1'],
  link: ['M17 7h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c1.65 0 3 1.35 3 3s-1.35 3-3 3h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c2.76 0 5-2.24 5-5s-2.24-5-5-5m-9 5c0 .55.45 1 1 1h6c.55 0 1-.45 1-1s-.45-1-1-1H9c-.55 0-1 .45-1 1m2 3H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h3c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h3c.55 0 1-.45 1-1s-.45-1-1-1'],
  chip: ['M14 9h-4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-4c0-.55-.45-1-1-1m-1 4h-2v-2h2zm8-3c0-.55-.45-1-1-1h-1V7c0-1.1-.9-2-2-2h-2V4c0-.55-.45-1-1-1s-1 .45-1 1v1h-2V4c0-.55-.45-1-1-1s-1 .45-1 1v1H7c-1.1 0-2 .9-2 2v2H4c-.55 0-1 .45-1 1s.45 1 1 1h1v2H4c-.55 0-1 .45-1 1s.45 1 1 1h1v2c0 1.1.9 2 2 2h2v1c0 .55.45 1 1 1s1-.45 1-1v-1h2v1c0 .55.45 1 1 1s1-.45 1-1v-1h2c1.1 0 2-.9 2-2v-2h1c.55 0 1-.45 1-1s-.45-1-1-1h-1v-2h1c.55 0 1-.45 1-1m-5 7H8c-.55 0-1-.45-1-1V8c0-.55.45-1 1-1h8c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1'],
  playCircle: ['m10.8 15.9 4.67-3.5c.27-.2.27-.6 0-.8L10.8 8.1c-.33-.25-.8-.01-.8.4v7c0 .41.47.65.8.4M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8'],
  github: ['M12 1.27a11 11 0 00-3.48 21.46c.55.09.73-.28.73-.55v-1.84c-3.03.64-3.67-1.46-3.67-1.46-.55-1.29-1.28-1.65-1.28-1.65-.92-.65.1-.65.1-.65 1.1 0 1.73 1.1 1.73 1.1.92 1.65 2.57 1.2 3.21.92a2 2 0 01.64-1.47c-2.47-.27-5.04-1.19-5.04-5.5 0-1.1.46-2.1 1.2-2.84a3.76 3.76 0 010-2.93s.91-.28 3.11 1.1c1.8-.49 3.7-.49 5.5 0 2.1-1.38 3.02-1.1 3.02-1.1a3.76 3.76 0 010 2.93c.83.74 1.2 1.74 1.2 2.94 0 4.21-2.57 5.13-5.04 5.4.45.37.82.92.82 2.02v3.03c0 .27.1.64.73.55A11 11 0 0012 1.27'],
  telegram: ['M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z'],
  direct: ['M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2m0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8'],
  ruleMode: ['M17 5.21c0-.45.54-.67.85-.35l2.79 2.79c.2.2.2.51 0 .71l-2.79 2.79c-.31.31-.85.09-.85-.36V9h-3c-.55 0-1-.45-1-1s.45-1 1-1h3zM10 7c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1M6 7c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1m1 10h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-1.79c0-.45-.54-.67-.85-.35l-2.79 2.79c-.2.2-.2.51 0 .71l2.79 2.79c.31.31.85.09.85-.36zm7 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1m4 0c.55 0 1-.45 1-1s-.45-1-1-1-1 .45-1 1 .45 1 1 1'],
};

function Glyph(props) {
  var navPath = props.name.indexOf('nav-') === 0 && NAV_PATHS[props.name.slice(4)];
  var paths = navPath ? [navPath] : MATERIAL_PATHS[props.name];
  if (paths) {
    var size = props.size || 14;
    return createElement('svg', {
      viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor',
      className: cx('clash-proxy-glyph', props.className), 'aria-hidden': true
    }, paths.map(function (path) { return createElement('path', { key: path, d: path }); }));
  }
  var spec = ICON_SPECS[props.name];
  if (!spec) return null;
  return renderIconSpec(spec, props.size || 14,
    cx('clash-proxy-glyph', props.className), props.strokeWidth || 1.7);
}

// Paths from the corresponding MUI navigation icons.

let NAV_PATHS = {
  home: ['m12 5.69 5 4.5V18h-2v-6H9v6H7v-7.81zM12 3 2 12h3v8h6v-6h2v6h6v-8h3z'][0],
  proxies: ['m1 9 2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9m8 8 3 3 3-3c-1.65-1.66-4.34-1.66-6 0m-4-4 2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13'][0],
  profiles: ['M19 15v4H5v-4zm1-2H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-6c0-.55-.45-1-1-1M7 18.5c-.82 0-1.5-.67-1.5-1.5s.68-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5M19 5v4H5V5zm1-2H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1V4c0-.55-.45-1-1-1M7 8.5c-.82 0-1.5-.67-1.5-1.5S6.18 5.5 7 5.5s1.5.68 1.5 1.5S7.83 8.5 7 8.5'][0],
  connections: ['M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2m6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56M12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96M4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56m2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8M12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96M14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2m.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56M16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2z'][0],
  rules: ['M14.59 15.59 16 17l4-4-4-4-1.41 1.41L16.17 12c-1.51-.33-3.73.08-5.17 1.36V6.83l1.59 1.59L14 7l-4-4-4 4 1.41 1.41L9 6.83V21h2v-4c.73-2.58 3.07-3.47 5.17-3z'][0],
  logs: ['M14 17H4v2h10zm6-8H4v2h16zM4 15h16v-2H4zM4 5v2h16V5z'][0],
  test: ['M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h2c0-1.66 1.34-3 3-3s3 1.34 3 3v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2m0 12H6V10h12zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2'][0],
  shield: ['M12 1 3 5v6c0 5.55 3.84 10.74 9 12 9-6.16 1.26-9 6.45-9 12zm0 19c-2.76 0-5-2.24-5-5V6.65c1.44 1.06 3.14 1.72 5 1.8 1.86-.08 3.56-.74 5-1.8V15c0 2.76-2.24 5-5 5z'][0],
  settings: ['M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46c-.09-.16-.26-.25-.44-.25-.06 0-.12.01-.17.03l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1q-.09-.03-.18-.03c-.17 0-.34.09-.43.25l-2 3.46c-.13.22-.07.49.12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65c-.19.15-.24.42-.12.64l2 3.46c.09.16.26.25.44.25.06 0 .12-.01.17-.03l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1q.09.03.18.03c.17 0 .34-.09.43-.25l2-3.46c.12-.22.07-.49-.12-.64zm-1.98-1.71c.04.31.05.52.05.73s-.02.43-.05.73l-.14 1.13.89.7 1.08.84-.7 1.21-1.27-.51-1.04-.42-.9.68c-.43.32-.84.56-1.25.73l-1.06.43-.16 1.13-.2 1.35h-1.4l-.19-1.35-.16-1.13-1.06-.43c-.43-.18-.83-.41-1.23-.71l-.91-.7-1.06.43-1.27.51-.7-1.21 1.08-.84.89-.7-.14-1.13c-.03-.31-.05-.54-.05-.74s.02-.43.05-.73l.14-1.13-.89-.7-1.08-.84.7-1.21 1.27.51 1.04.42.9-.68c.43-.32.84-.56 1.25-.73l1.06-.43.16-1.13.2-1.35h1.39l.19 1.35.16 1.13 1.06.43c.43.18.83.41 1.23.71l.91.7 1.06-.43 1.27-.51.7 1.21-1.07.85-.89.7zM12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4m0 6c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2'][0],
};

function NavIcon(props) {
  return createElement('svg', {
    viewBox: '0 0 24 24',
    width: props.size,
    height: props.size,
    fill: 'currentColor',
    'aria-hidden': 'true'
  }, createElement('path', { d: NAV_PATHS[props.name] }));
}

function VergeBrandIcon() {
  return createElement('svg', {
    viewBox: '0 0 512 512',
    width: 36,
    height: 36,
    fill: 'currentColor',
    'aria-hidden': 'true'
  }, createElement('path', { d: 'M 66.75 243.26 C 64.36 202.61 63.47 160.98 66.14 119.90 Q 67.07 105.54 69.56 90.86 C 71.35 80.37 74.26 67.20 81.13 59.68 C 88.86 51.20 102.34 59.42 109.45 64.46 Q 122.61 73.79 137.56 88.26 Q 154.16 104.32 170.37 120.15 Q 177.39 127.01 185.78 133.69 C 189.58 136.71 194.75 140.48 199.81 139.03 Q 256.12 122.89 312.63 139.17 C 317.17 140.47 322.43 136.89 326.29 133.81 Q 334.64 127.18 341.86 120.15 Q 358.44 104.02 373.87 89.06 Q 389.67 73.75 403.99 63.72 Q 409.86 59.61 416.68 57.20 C 430.17 52.45 435.71 64.65 438.76 74.78 Q 442.82 88.24 444.57 104.64 Q 447.71 133.95 447.66 168.99 Q 447.61 205.59 445.24 243.61 Q 445.21 244.12 445.44 244.57 Q 459.30 271.43 466.56 302.09 C 469.00 312.41 465.64 324.20 461.06 333.82 C 449.65 357.80 430.14 378.99 409.62 396.13 Q 372.77 426.90 329.61 443.00 Q 266.07 466.70 201.80 449.27 C 162.55 438.62 125.61 417.06 95.28 389.88 C 77.45 373.90 60.60 354.63 50.57 332.92 C 46.30 323.66 43.03 312.16 45.33 302.37 Q 52.57 271.58 66.46 244.63 Q 66.80 243.98 66.75 243.26 Z M 129.31 310.72 Q 136.38 328.58 152.74 336.68 C 165.31 342.91 181.44 345.53 194.60 340.75 C 211.72 334.54 209.96 316.29 200.74 304.29 C 190.53 291.00 173.63 283.30 157.10 280.73 C 136.41 277.52 120.03 287.25 129.31 310.72 Z M 304.10 309.36 C 297.35 321.61 299.56 335.79 313.93 340.88 C 326.42 345.31 342.09 343.01 354.08 337.35 Q 374.66 327.63 380.68 304.95 C 386.50 282.97 365.69 278.03 349.30 281.14 C 331.39 284.54 312.80 293.56 304.10 309.36 Z M 244.39 396.99 Q 252.76 401.23 260.59 398.28 Q 271.64 394.13 281.68 382.89 C 290.72 372.77 280.23 368.82 272.04 367.56 Q 253.06 364.63 234.76 367.80 C 228.71 368.85 218.66 372.23 224.67 380.57 Q 231.98 390.72 244.39 396.99 Z' }));
}

// Sidebar entry icon: glyph only, receives { size, active }.

function ClashPanelIcon(props) {
  var size = (props && props.size) || 18;
  return renderIconSpec(ICON_SPECS.brand, size,
    cx('clash-proxy-panel-icon', props && props.active && 'is-active'), 1.5);
}
// ------------------------------------------------------------- plugin entry

let failedGroupIcons = new Set();

return __exports(["ICON_SPECS","renderIconSpec","MATERIAL_PATHS","Glyph","NAV_PATHS","NavIcon","VergeBrandIcon","ClashPanelIcon","failedGroupIcons"]);
  };
  __defs["groups.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// groups.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { SUBGROUP_TYPES } = __req("core.js");
var { nonEmptyString } = __req("guards.js");
function groupsByName(groups) {
  var map = {};
  for (var i = 0; i < groups.length; i += 1) map[groups[i].name] = groups[i];
  return map;
}

function isSubGroupEntry(node, map) {
  if (!node) return false;
  var group = map[node.name];
  if (group) return true;
  return !!(node.type && SUBGROUP_TYPES[node.type] && !group);
}

function groupChildren(group, map) {
  var list = [];
  for (var i = 0; i < group.nodes.length; i += 1) {
    var node = group.nodes[i];
    if (isSubGroupEntry(node, map)) list.push(node);
  }
  return list;
}

function groupPlainNodes(group, map) {
  var list = [];
  for (var i = 0; i < group.nodes.length; i += 1) {
    if (!isSubGroupEntry(group.nodes[i], map)) list.push(group.nodes[i]);
  }
  return list;
}

// Protocol / feature chips shown on the second line of a node cell.

// Capability chips only; the protocol chip is rendered separately.
function flagChips(node) {
  var chips = [];
  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {
    if (node && node[flag] === true) chips.push(flag.toUpperCase());
  });
  return chips;
}

function nodeChips(node) {
  var chips = [];
  var type = nonEmptyString(node && node.type);
  if (type) chips.push(type);
  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {
    if (node && node[flag] === true) chips.push(flag.toUpperCase());
  });
  // No capability chips are invented: only real flags from the controller are shown.
  var name = String((node && node.name) || '');
  // groups-patch
  // Re-added UDP hint from the node name used to be fabricated here; capability chips now come from the controller payload.
  var match = name.match(/\[([^\]]{1,18})\]/g) || [];
  for (var i = 0; i < match.length && chips.length < 4; i += 1) {
    var token = match[i].slice(1, -1).trim();
    if (!token) continue;
    var duplicate = false;
    for (var j = 0; j < chips.length; j += 1) {
      if (chips[j] === token) duplicate = true;
    }
    if (!duplicate) chips.push(token);
  }
  return chips.slice(0, 4);
}

function minOf(list) {
  var value = null;
  for (var i = 0; i < list.length; i += 1) {
    if (value === null || list[i] < value) value = list[i];
  }
  return value;
}

function maxOf(list) {
  var value = null;
  for (var i = 0; i < list.length; i += 1) {
    if (value === null || list[i] > value) value = list[i];
  }
  return value;
}

function averageOf(list) {
  if (!list || !list.length) return null;
  var total = 0;
  var counted = 0;
  for (var i = 0; i < list.length; i += 1) {
    var value = Number(list[i]);
    if (!isFinite(value)) continue;
    total += value;
    counted += 1;
  }
  if (!counted) return null;
  return Math.round(total / counted);
}

function chunkList(list, size) {
  var out = [];
  var step = size > 0 ? size : 1;
  for (var i = 0; i < list.length; i += step) out.push(list.slice(i, i + step));
  return out;
}

function includesText(haystack, needle) {
  if (!needle) return true;
  return String(haystack || '').toLowerCase().indexOf(String(needle).toLowerCase()) >= 0;
}

// Sparkline geometry: map a 0..max window of samples to y coordinates.

function sparklinePoints(values, width, height, pad) {
  var points = [];
  var count = values.length;
  if (!count) return '';
  var max = maxOf(values);
  if (max === null || max <= 0) max = 1;
  var usable = height - pad * 2;
  for (var i = 0; i < count; i += 1) {
    var x = count === 1 ? width / 2 : (width * i) / (count - 1);
    var ratio = values[i] / max;
    if (ratio < 0) ratio = 0;
    if (ratio > 1) ratio = 1;
    var y = height - pad - ratio * usable;
    points.push(Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10);
  }
  return points.join(' ');
}
// ------------------------------------------------------------- HTTP client

return __exports(["groupsByName","isSubGroupEntry","groupChildren","groupPlainNodes","flagChips","nodeChips","minOf","maxOf","averageOf","chunkList","includesText","sparklinePoints"]);
  };
  __defs["guards.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// guards.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function toInt(value) {
  if (typeof value === 'number' && isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim() !== '') {
    var parsed = Number(value.trim());
    if (isFinite(parsed)) return Math.trunc(parsed);
  }
  return null;
}

function toNumberOrNull(value) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    var parsed = Number(value.trim());
    if (isFinite(parsed)) return parsed;
  }
  return null;
}

function firstString() {
  for (var index = 0; index < arguments.length; index += 1) {
    var value = nonEmptyString(arguments[index]);
    if (value) return value;
  }
  return '';
}

function firstInt() {
  for (var index = 0; index < arguments.length; index += 1) {
    var value = toInt(arguments[index]);
    if (value !== null) return value;
  }
  return null;
}

return __exports(["isObject","nonEmptyString","toInt","toNumberOrNull","firstString","firstInt"]);
  };
  __defs["hooks.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// hooks.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { NARROW_WIDTH, STATUS_POLL_MS, TRAFFIC_POLL_MS, TRAFFIC_SAMPLES } = __req("core.js");
var { normalizeTraffic } = __req("normalize.js");
var { useCallback, useEffect, useRef, useState } = __req("react.js");
var { apiGet, failure } = __req("transport.js");
function cx() {
  var out = '';
  for (var i = 0; i < arguments.length; i += 1) {
    var part = arguments[i];
    if (part) out += (out ? ' ' : '') + part;
  }
  return out;
}

function noop() {}

function isThenable(value) {
  return !!value && typeof value.then === 'function';
}
// ------------------------------------------------------------- i18n dictionaries
// Existing keys are preserved verbatim; keys for the Verge-style UI are appended.

function useNarrow() {
  var [narrow, setNarrow] = useState(function () {
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < NARROW_WIDTH;
  });
  useEffect(function () {
    if (typeof window === 'undefined') return undefined;
    function onResize() {
      setNarrow(typeof window.innerWidth === 'number' && window.innerWidth < NARROW_WIDTH);
    }
    window.addEventListener('resize', onResize);
    return function () { window.removeEventListener('resize', onResize); };
  }, []);
  return narrow;
}

// Generic read: re-runs when reloadKey/deps change; stale responses are
// dropped through the cancelled flag. fetcher must be stable (useCallback).

function useResource(fetcher, deps) {
  var [data, setData] = useState(null);
  var [error, setError] = useState(null);
  var [loading, setLoading] = useState(true);
  var [tick, setTick] = useState(0);
  var depsList = (deps || []).slice();
  useEffect(function () {
    var cancelled = false;
    setLoading(true);
    fetcher().then(function (result) {
      if (cancelled) return;
      if (result && result.ok) {
        setData(result.data);
        setError(null);
      } else {
        setError(result || failure('E_UNKNOWN', 'unknown error'));
      }
      setLoading(false);
    });
    return function () { cancelled = true; };
  }, depsList.concat([tick]));
  return {
    data: data,
    error: error,
    loading: loading,
    reload: function () { setTick(function (value) { return value + 1; }); },
    setData: setData,
    setError: setError
  };
}

function useNotice() {
  var [notice, setNotice] = useState(null);
  var timerRef = useRef(null);
  var show = useCallback(function (kind, text) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setNotice({ kind: kind || 'success', text: text });
    timerRef.current = setTimeout(function () { setNotice(null); }, 4500);
  }, []);
  var clear = useCallback(function () {
    if (timerRef.current) clearTimeout(timerRef.current);
    setNotice(null);
  }, []);
  useEffect(function () {
    return function () {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  return [notice, show, clear];
}

function useStatusPolling(loadStatus) {
  useEffect(function () {
    var lastLoad = 0;
    function tick() {
      if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
      var now = Date.now();
      if (now - lastLoad < STATUS_POLL_MS - 200) return;
      lastLoad = now;
      loadStatus(true);
    }
    var timer = setInterval(tick, STATUS_POLL_MS);
    function onVisibilityChange() {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') loadStatus(true);
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
    return function () {
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [loadStatus]);
}


// ------------------------------------------------------------- extra hooks

function emptyTrafficSample() {
  return { up: 0, down: 0 };
}

function useTraffic() {
  var [samples, setSamples] = useState(function () { return []; });
  var [traffic, setTraffic] = useState(null);
  useEffect(function () {
    var cancelled = false;
    var timer = null;
    function load() {
      if (typeof document !== 'undefined' && document.visibilityState &&
          document.visibilityState !== 'visible') return;
      apiGet('/traffic').then(function (result) {
        if (cancelled || !result || !result.ok) return;
        var next = normalizeTraffic(result.data);
        setTraffic(next);
        setSamples(function (previous) {
          var list = previous.concat([{ up: next.up, down: next.down, memoryBytes: next.memoryBytes }]);
          if (list.length > TRAFFIC_SAMPLES) list = list.slice(list.length - TRAFFIC_SAMPLES);
          return list;
        });
      });
    }
    load();
    timer = setInterval(load, TRAFFIC_POLL_MS);
    return function () {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, []);
  return { samples: samples, traffic: traffic };
}

// Poll while the browser tab is visible only; the fetch itself is skipped
// when the page is hidden so a background tab never keeps the host busy.

function useVisibilityPolling(reload, intervalMs) {
  useEffect(function () {
    if (!intervalMs) return undefined;
    var timer = setInterval(function () {
      if (typeof document !== 'undefined' && document.visibilityState &&
          document.visibilityState !== 'visible') return;
      reload();
    }, intervalMs);
    return function () { clearInterval(timer); };
  }, [reload, intervalMs]);
}

function useInterval(callback, intervalMs) {
  var ref = useRef(callback);
  ref.current = callback;
  useEffect(function () {
    if (!intervalMs) return undefined;
    var timer = setInterval(function () { ref.current(); }, intervalMs);
    return function () { clearInterval(timer); };
  }, [intervalMs]);
}

// Slow tick used for relative ages and live durations on rails/cards.

function useNowStamp(intervalMs) {
  var [stamp, setStamp] = useState(function () { return Date.now(); });
  useInterval(function () { setStamp(Date.now()); }, intervalMs || 1000);
  return stamp;
}

function useHydratedRef() {
  var ref = useRef(null);
  return ref;
}

function scrollToRef(ref) {
  if (!ref || !ref.current) return;
  var node = ref.current;
  if (typeof node.scrollIntoView === 'function') {
    try {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      node.scrollIntoView();
    }
  }
}

// ------------------------------------------------------------- styles

return __exports(["cx","noop","isThenable","useNarrow","useResource","useNotice","useStatusPolling","emptyTrafficSample","useTraffic","useVisibilityPolling","useInterval","useNowStamp","useHydratedRef","scrollToRef"]);
  };
  __defs["index.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// index.js — plugin entry: registers the panel in the DSH sidebar and mounts
// the console page. Generated by tools/port-client.mjs.
var { apply: activate } = __req("entry.js");

const name = 'dsh-clash-proxy';
const inject = ['slots', 'locale'];
const apply = activate;

return __exports(["name","inject","apply"]);
  };
  __defs["lib/clipboard.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
function copyText(text) {
  const value = String(text);
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(value).then(
      () => true,
      () => legacyCopy(value)
    );
  }
  return Promise.resolve(legacyCopy(value));
}

function legacyCopy(value) {
  if (typeof document === 'undefined' || !document.body) return false;
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let okay = false;
  try {
    okay = document.execCommand('copy');
  } catch (error) {
    okay = false;
  }
  document.body.removeChild(area);
  return okay;
}

return __exports(["copyText"]);
  };
  __defs["lib/conn-columns.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Connection table columns: the field list, the persisted visibility model and
// the persisted order. The reference keeps a `connection-table-visibility` map
// plus a `connection-table-order` array in local storage and never lets the
// last visible column be hidden.

const COLUMN_VISIBILITY_KEY = 'connection-table-visibility';
const COLUMN_ORDER_KEY = 'connection-table-order';

const CONN_COLUMNS = [
  { id: 'host', labelKey: 'connHost', className: 'clash-proxy-conn-host' },
  { id: 'rule', labelKey: 'connRule', className: 'clash-proxy-conn-rule' },
  { id: 'chains', labelKey: 'connChains', className: 'clash-proxy-conn-chains clash-proxy-is-optional' },
  { id: 'upload', labelKey: 'connUpload', className: 'clash-proxy-is-num clash-proxy-conn-rate' },
  { id: 'download', labelKey: 'connDownload', className: 'clash-proxy-is-num clash-proxy-conn-rate' },
  { id: 'duration', labelKey: 'connDuration', className: 'clash-proxy-is-num' },
  { id: 'process', labelKey: 'connProcess', className: 'clash-proxy-is-optional' },
  { id: 'source', labelKey: 'connSource', className: 'clash-proxy-is-optional' },
  { id: 'destination', labelKey: 'connDestination', className: 'clash-proxy-is-optional' },
  { id: 'network', labelKey: 'connNetwork', className: 'clash-proxy-is-optional' },
  { id: 'type', labelKey: 'connType', className: 'clash-proxy-is-optional' }
];

const DEFAULT_HIDDEN_COLUMNS = ['process', 'source', 'destination', 'network', 'type'];

function columnIds() {
  return CONN_COLUMNS.map((column) => column.id);
}

function defaultVisibility() {
  const out = {};
  for (const column of CONN_COLUMNS) out[column.id] = DEFAULT_HIDDEN_COLUMNS.indexOf(column.id) < 0;
  return out;
}

function defaultOrder() {
  return columnIds();
}

function parseJson(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readRaw(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    return parseJson(storage.getItem(key));
  } catch {
    return null;
  }
}

function readVisibility(storage, key = COLUMN_VISIBILITY_KEY) {
  const out = defaultVisibility();
  const parsed = readRaw(storage, key);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  for (const id of columnIds()) {
    if (typeof parsed[id] === 'boolean') out[id] = parsed[id];
  }
  return out;
}

function readOrder(storage, key = COLUMN_ORDER_KEY) {
  return normalizeOrder(readRaw(storage, key));
}

function normalizeOrder(order) {
  const known = columnIds();
  const out = [];
  if (Array.isArray(order)) {
    for (const id of order) {
      if (typeof id === 'string' && known.indexOf(id) >= 0 && out.indexOf(id) < 0) out.push(id);
    }
  }
  for (const id of known) if (out.indexOf(id) < 0) out.push(id);
  return out;
}

function isVisible(visibility, id) {
  if (!visibility || typeof visibility !== 'object') return true;
  return visibility[id] !== false;
}

function visibleCount(visibility) {
  return columnIds().filter((id) => isVisible(visibility, id)).length;
}

function orderedColumns(order) {
  const byId = {};
  for (const column of CONN_COLUMNS) byId[column.id] = column;
  return normalizeOrder(order).map((id) => byId[id]);
}

function visibleColumns(visibility, order) {
  return orderedColumns(order).filter((column) => isVisible(visibility, column.id));
}

function toggleColumn(visibility, order, id) {
  if (columnIds().indexOf(id) < 0) return visibility;
  if (isVisible(visibility, id) && visibleCount(visibility) <= 1) return visibility;
  const next = Object.assign({}, defaultVisibility(), visibility);
  next[id] = !isVisible(visibility, id);
  return next;
}

function moveColumn(order, id, delta) {
  const next = normalizeOrder(order);
  const from = next.indexOf(id);
  const step = Number(delta) || 0;
  if (from < 0 || !step) return next;
  const to = Math.min(next.length - 1, Math.max(0, from + step));
  if (to === from) return next;
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

function resetColumns() {
  return { visibility: defaultVisibility(), order: defaultOrder() };
}

function writeColumns(storage, visibility, order) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(COLUMN_VISIBILITY_KEY, JSON.stringify(visibility || defaultVisibility()));
    storage.setItem(COLUMN_ORDER_KEY, JSON.stringify(normalizeOrder(order)));
    return true;
  } catch {
    return false;
  }
}

return __exports(["COLUMN_VISIBILITY_KEY","COLUMN_ORDER_KEY","CONN_COLUMNS","DEFAULT_HIDDEN_COLUMNS","columnIds","defaultVisibility","defaultOrder","readVisibility","readOrder","normalizeOrder","isVisible","visibleCount","orderedColumns","visibleColumns","toggleColumn","moveColumn","resetColumns","writeColumns"]);
  };
  __defs["lib/conn-history.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const MAX_CLOSED_CONNECTIONS = 500;

function trackClosed(previousActive, nextActive, closed, limit) {
  const keep = Number.isInteger(limit) && limit > 0 ? limit : MAX_CLOSED_CONNECTIONS;
  const prev = Array.isArray(previousActive) ? previousActive : [];
  const next = Array.isArray(nextActive) ? nextActive : [];
  const kept = Array.isArray(closed) ? closed.slice() : [];
  const alive = new Map();
  for (const entry of next) {
    if (entry && entry.id !== undefined) alive.set(String(entry.id), true);
  }
  const removed = prev.filter((entry) => entry && !alive.has(String(entry.id)));
  if (!removed.length) {
    const trimmed = kept.length > keep ? kept.slice(kept.length - keep) : kept;
    return { closed: trimmed, added: 0 };
  }
  const merged = kept.concat(removed);
  const trimmed = merged.length > keep ? merged.slice(merged.length - keep) : merged;
  return { closed: trimmed, added: removed.length };
}

function closedSummary(closed) {
  const list = Array.isArray(closed) ? closed : [];
  let upload = 0;
  let download = 0;
  for (const entry of list) {
    upload += Number(entry && entry.upload) || 0;
    download += Number(entry && entry.download) || 0;
  }
  return { count: list.length, upload, download };
}

return __exports(["MAX_CLOSED_CONNECTIONS","trackClosed","closedSummary"]);
  };
  __defs["lib/conn-view.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { formatBytes } = __req("text.js");

const CONN_CHAIN_EMPTY = '\u2014';

function chainParts(entry) {
  if (!entry) return [];
  const chains = Array.isArray(entry.chains) ? entry.chains : [];
  const parts = chains.map((item) => String(item || '').trim()).filter(Boolean);
  return parts;
}

function chainText(entry, separator, mapper) {
  const parts = chainParts(entry);
  if (!parts.length) return CONN_CHAIN_EMPTY;
  const labels = typeof mapper === 'function' ? parts.map((name) => mapper(name)) : parts;
  return labels.join(separator === undefined ? ' \u2192 ' : separator);
}

function ruleText(entry, dash) {
  const rule = entry && typeof entry.rule === 'string' ? entry.rule.trim() : '';
  return rule ? rule : dash === undefined ? CONN_CHAIN_EMPTY : dash;
}

function rateText(rate, dash) {
  if (rate === null || rate === undefined || !Number.isFinite(Number(rate))) return dash === undefined ? CONN_CHAIN_EMPTY : dash;
  return formatBytes(Number(rate)) + '/s';
}

function totalText(total, dash) {
  if (total === null || total === undefined) return dash === undefined ? CONN_CHAIN_EMPTY : dash;
  return formatBytes(total) || (dash === undefined ? CONN_CHAIN_EMPTY : dash);
}

function rateTotal(entry, key) {
  if (!entry) return 0;
  return key === 'upSpeed' ? entry.upload || 0 : entry.download || 0;
}

return __exports(["CONN_CHAIN_EMPTY","chainParts","chainText","ruleText","rateText","totalText","rateTotal"]);
  };
  __defs["lib/debounce.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Debouncer used by the proxy filter box, aligned with the reference
// implementation (skid/src/components/proxy/proxy-group-tools.tsx), which wraps
// the head-state write in `useDebounceFn({ wait: 600 })` and flushes it when the
// filter mode closes or the component unmounts.
//
// The scheduler is injectable so tests can drive it without real timers, and the
// last value is retained so `flush()` cannot lose a pending keystroke.

const FILTER_DEBOUNCE_MS = 600;

function createDebouncer(options) {
  const opts = options || {};
  const wait = typeof opts.wait === 'number' && opts.wait >= 0 ? opts.wait : FILTER_DEBOUNCE_MS;
  const schedule = typeof opts.schedule === 'function' ? opts.schedule : setTimeout;
  const cancel = typeof opts.cancel === 'function' ? opts.cancel : clearTimeout;
  const onRun = typeof opts.onRun === 'function' ? opts.onRun : () => {};

  let timer = null;
  let held = null;

  function fire() {
    timer = null;
    const value = held;
    held = null;
    if (value !== null) onRun(value);
  }

  return {
    run(value) {
      held = value;
      if (timer !== null) cancel(timer);
      timer = schedule(fire, wait);
    },
    flush() {
      if (timer === null) return false;
      cancel(timer);
      fire();
      return true;
    },
    cancel() {
      if (timer !== null) cancel(timer);
      timer = null;
      held = null;
    },
    pending() {
      return timer !== null;
    },
  };
}

return __exports(["FILTER_DEBOUNCE_MS","createDebouncer"]);
  };
  __defs["lib/download.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Browser side download helper: the panel runs in the DSH web shell, so it can
// hand a JSON payload to the user as a file without a backend round trip.

function stamp(date) {
  var value = date || new Date();
  var month = String(value.getMonth() + 1).padStart(2, '0');
  var day = String(value.getDate()).padStart(2, '0');
  return value.getFullYear() + '-' + month + '-' + day;
}

function exportJson(data, prefix) {
  if (typeof document === 'undefined' || !data) return false;
  var name = (prefix || 'clash-for-dsh') + '-' + stamp() + '.json';
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  return true;
}

function exportText(text, prefix, extension) {
  if (typeof document === 'undefined' || text == null) return false;
  var ext = extension || 'txt';
  var name = (prefix || 'clash-for-dsh') + '-' + stamp() + '.' + ext;
  var blob = new Blob([String(text)], { type: 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  return true;
}

function exportCsv(header, rows, prefix) {
  if (typeof document === 'undefined' || !rows) return false;
  function cell(value) {
    var text = value == null ? '' : String(value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  var lines = [header.map(cell).join(',')];
  for (var i = 0; i < rows.length; i += 1) lines.push(rows[i].map(cell).join(','));
  return exportText(lines.join('\n') + '\n', prefix, 'csv');
}

return __exports(["stamp","exportJson","exportText","exportCsv"]);
  };
  __defs["lib/env-export.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const PROXY_VARS = ['http_proxy', 'https_proxy', 'all_proxy'];

function envExports(port, type) {
  const url = 'http://127.0.0.1:' + String(port || 0);
  const lines = PROXY_VARS.map((name) => assignment(type, name, url));
  if (type === 'powershell') lines.push('$env:no_proxy=""');
  else if (type === 'shell') lines.push('export no_proxy=""');
  return lines.filter(Boolean).join('\n');
}

function assignment(type, name, url) {
  if (type === 'shell') return 'export ' + name + '=' + url;
  if (type === 'cmd') return 'set ' + name + '=' + url;
  if (type === 'powershell') return '$env:' + name + '="' + url + '"';
  if (type === 'fish') return 'set -x ' + name + ' ' + url;
  if (type === 'nushell') return '$env.' + name + ' = "' + url + '"';
  return '';
}

function envShells() {
  return ['none', 'shell', 'cmd', 'powershell', 'fish', 'nushell'];
}

return __exports(["envExports","envShells"]);
  };
  __defs["lib/filter.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
function compileMatcher(query, flags) {
  const options = flags || {};
  let pattern = String(query == null ? '' : query).trim();
  if (!pattern) return () => true;
  if (!options.regex) pattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (options.whole) pattern = `(?:^|\\W)(?:${pattern})(?=$|\\W)`;
  try {
    const regex = new RegExp(pattern, options.sensitive ? '' : 'i');
    return (value) => regex.test(String(value == null ? '' : value));
  } catch {
    return () => false;
  }
}

function ruleFields(rule) {
  if (!rule) return [];
  return [rule.type, rule.payload, rule.proxy];
}

function filterRules(rules, options) {
  const list = Array.isArray(rules) ? rules : [];
  const opts = options || {};
  const matches = compileMatcher(opts.query, opts.flags);
  const type = opts.type || '';
  return list.filter((rule) => {
    if (type && rule.type !== type) return false;
    return ruleFields(rule).some((field) => matches(field));
  });
}

return __exports(["compileMatcher","ruleFields","filterRules"]);
  };
  __defs["lib/head-state.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Per-group proxy head state, aligned with the reference implementation
// (skid/src/components/proxy/use-head-state.ts).
//
// The reference keeps one HeadState record per group, keyed by profile name, and
// persists it under `proxy-head-state` in localStorage. Three things follow from
// that shape and are worth spelling out, because our earlier single global
// sort/search got them wrong:
//
//   * sorting is per group (one group can be sorted by delay while another stays
//     in the subscription's own order),
//   * filtering is per group and carries its own case / whole-word / regex
//     flags,
//   * the filter box is a transient UI mode (`textState`), not a permanent
//     input, so closing it must not silently drop the applied filter.

const DEFAULT_HEAD_STATE = {
  open: false,
  showType: true,
  sortType: 0,
  filterText: '',
  matchCase: false,
  matchWholeWord: false,
  useRegularExpression: false,
  textState: null,
  testUrl: '',
};

const SORT_TYPES = [0, 1, 2];

function headStateOf(map, groupName) {
  const entry = map && Object.prototype.hasOwnProperty.call(map, groupName) ? map[groupName] : null;
  if (!entry) return { ...DEFAULT_HEAD_STATE };
  return { ...DEFAULT_HEAD_STATE, ...entry };
}

function patchHeadState(map, groupName, patch, defaults) {
  const base = defaults || DEFAULT_HEAD_STATE;
  const next = Object.assign({}, map || {});
  const current = map && map[groupName] ? map[groupName] : {};
  const merged = { ...base, ...current, ...(patch || {}) };
  if (SORT_TYPES.indexOf(merged.sortType) < 0) merged.sortType = base.sortType;
  if (typeof merged.filterText !== 'string') merged.filterText = '';
  next[groupName] = merged;
  return next;
}

function nextSortType(current) {
  const index = SORT_TYPES.indexOf(current);
  const step = index < 0 ? 1 : (index + 1) % SORT_TYPES.length;
  return SORT_TYPES[step];
}

function activeFilter(head) {
  const state = head || DEFAULT_HEAD_STATE;
  const text = String(state.filterText || '').trim();
  if (!text) return null;
  return {
    query: text,
    flags: {
      sensitive: !!state.matchCase,
      whole: !!state.matchWholeWord,
      regex: !!state.useRegularExpression,
    },
  };
}

// Persistence, mirroring `HeadStateStorage = Record<string, Record<string, HeadState>>`
// stored under the `proxy-head-state` key. The storage object is passed in rather
// than read from a global so the round trip is testable without a browser.

const HEAD_STATE_KEY = 'proxy-head-state';

function readHeadStateStore(storage, key) {
  const name = key || HEAD_STATE_KEY;
  if (!storage || typeof storage.getItem !== 'function') return {};
  try {
    const raw = storage.getItem(name);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    return {};
  }
}

function writeHeadStateStore(storage, key, store) {
  const name = key || HEAD_STATE_KEY;
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(name, JSON.stringify(store || {}));
    return true;
  } catch (error) {
    return false;
  }
}

function headStatesUnder(store, profile) {
  const bucket = store && profile ? store[profile] : null;
  return bucket && typeof bucket === 'object' && !Array.isArray(bucket) ? { ...bucket } : {};
}

function withHeadStates(store, profile, map) {
  const key = String(profile || '');
  if (!key) return { ...(store || {}) };
  return { ...(store || {}), [key]: { ...(map || {}) } };
}

function headStateHint(head, say) {
  const parts = [];
  const sortType = head && typeof head.sortType === 'number' ? head.sortType : 0;
  if (sortType === 1) parts.push(say('按延迟', 'by delay'));
  if (sortType === 2) parts.push(say('按名称', 'by name'));
  if (head && head.showType === false) parts.push(say('精简', 'slim'));
  const filter = head && typeof head.filterText === 'string' ? head.filterText.trim() : '';
  if (filter) parts.push('filter: ' + filter);
  return parts.join(' · ');
}

return __exports(["DEFAULT_HEAD_STATE","headStateOf","patchHeadState","nextSortType","activeFilter","HEAD_STATE_KEY","readHeadStateStore","writeHeadStateStore","headStatesUnder","withHeadStates","headStateHint"]);
  };
  __defs["lib/log-filter.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const LEVEL_ALIAS = { warning: 'warn' };

function hiddenCounts(cleared) {
  const map = new Map();
  for (const line of Array.isArray(cleared) ? cleared : []) {
    map.set(line, (map.get(line) || 0) + 1);
  }
  return map;
}

function clearLines(lines, cleared) {
  const hidden = hiddenCounts(cleared);
  const kept = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const count = hidden.get(line) || 0;
    if (count > 0) {
      hidden.set(line, count - 1);
      continue;
    }
    kept.push(line);
  }
  return kept;
}

function levelMatch(entryLevel, selected) {
  if (!selected || selected === 'all') return true;
  return entryLevel === (LEVEL_ALIAS[selected] || selected);
}

function filterLogEntries(lines, options) {
  const opts = options || {};
  const matches = typeof opts.matches === 'function' ? opts.matches : () => true;
  const kept = clearLines(lines, opts.cleared);
  const parsed = typeof opts.parse === 'function' ? kept.map((line) => opts.parse(line)) : kept;
  const scoped = opts.scope || '';
  const entries = parsed.filter((entry) => {
    if (!levelMatch(entry.level, opts.level)) return false;
    if (!matches(entry.message)) return false;
    if (scoped && entry.scope !== scoped) return false;
    return true;
  });
  return opts.newestFirst ? entries.slice().reverse() : entries;
}

return __exports(["LEVEL_ALIAS","hiddenCounts","clearLines","levelMatch","filterLogEntries"]);
  };
  __defs["lib/node-filter.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Node filtering and latency ordering, aligned with the reference
// implementation (skid/src/utils/delay.ts, skid/src/components/proxy/use-filter-sort.ts).
//
// The query box accepts three extra grammars before it falls back to a plain
// substring match:
//   delay>500      delay<=1200     delay=800
//   delay=timeout  delay=error
//   type=trojan
//
// Latency values arrive from the controller with sentinels mixed in (0 means
// "hook timeout", negatives mean "untested", -2 means "testing", >1e5 means
// "error"). Ranking them purely by number puts sentinels in the wrong place,
// which is why the state is classified first and compared second.

const DELAY_TIMEOUT = 10000;
const TESTING = -2;
const IMPLAUSIBLE = 1e5;

function classifyDelay(delay, timeout) {
  const limit = typeof timeout === 'number' && timeout > 0 ? timeout : DELAY_TIMEOUT;
  if (!Number.isFinite(delay)) return 'untested';
  if (delay === TESTING) return 'testing';
  if (delay < 0) return 'untested';
  if (delay > IMPLAUSIBLE) return 'error';
  if (delay === 0 || delay >= limit) return 'timeout';
  return 'measured';
}

const RANK = { measured: 0, timeout: 1, error: 2, testing: 3, untested: 4 };

function compareDelay(a, b, timeout) {
  const left = classifyDelay(a, timeout);
  const right = classifyDelay(b, timeout);
  const diff = RANK[left] - RANK[right];
  if (diff !== 0) return diff;
  if (left !== 'measured') return 0;
  return a - b;
}

const DELAY_QUERY = /delay([=<>])(\d+|timeout|error)/i;
const TYPE_QUERY = /type=(.*)/i;

function parseNodeQuery(query) {
  const text = String(query === undefined || query === null ? '' : query).trim();
  if (!text) return null;
  const delay = DELAY_QUERY.exec(text);
  if (delay) {
    const token = delay[2].toLowerCase();
    const value = token === 'error' ? IMPLAUSIBLE : token === 'timeout' ? 3000 : Number(token);
    return { kind: 'delay', op: delay[1], token, value };
  }
  const type = TYPE_QUERY.exec(text);
  if (type) return { kind: 'type', value: type[1].trim().toLowerCase() };
  return null;
}

function matchNode(node, query, options) {
  const opts = options || {};
  const delayOf = typeof opts.delayOf === 'function' ? opts.delayOf : () => 0;
  const matches = typeof opts.matches === 'function' ? opts.matches : (line, needle) => String(line).includes(needle);
  const spec = parseNodeQuery(query);
  if (!spec) return matches(String((node && node.name) || ''), query);
  if (spec.kind === 'type') {
    return String((node && node.type) || '').toLowerCase().includes(spec.value);
  }
  const value = delayOf(node);
  const delay = classifyDelay(value, opts.timeout);
  if (spec.token === 'error') return spec.op === '=' ? delay === 'error' : false;
  if (spec.token === 'timeout') return spec.op === '=' ? delay === 'timeout' : false;
  if (!Number.isFinite(value) || value < 0) return false;
  if (spec.op === '=') return value === spec.value;
  if (spec.op === '<') return value <= spec.value;
  return value >= spec.value;
}

return __exports(["DELAY_TIMEOUT","classifyDelay","compareDelay","parseNodeQuery","matchNode"]);
  };
  __defs["lib/open-external.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const PROJECT_REPO = 'https://github.com/GzSakura1338/clash-for-dsh';
const CLASH_DOCS = 'https://clash-verge-rev.github.io/index.html';
const TELEGRAM_CHANNEL = 'https://t.me/clash_verge_re';

function openExternal(url, options) {
  const target = options && options.target ? options.target : window;
  if (!target || typeof target.open !== 'function') return false;
  try {
    const handle = target.open(url, '_blank', 'noopener,noreferrer');
    if (handle && typeof handle.focus === 'function') handle.focus();
    return true;
  } catch (err) {
    return false;
  }
}

return __exports(["PROJECT_REPO","CLASH_DOCS","TELEGRAM_CHANNEL","openExternal"]);
  };
  __defs["lib/ordering.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { compareDelay } = __req("lib/node-filter.js");

const SORT_MODES = ['default', 'delay', 'name'];

function sortNodes(nodes, mode, delayOf) {
  const list = Array.isArray(nodes) ? nodes.slice() : [];
  if (mode === 'delay') {
    const read = typeof delayOf === 'function' ? delayOf : () => Infinity;
    return list.sort((a, b) => compareDelay(read(a), read(b), 10000));
  }
  if (mode === 'name') return list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return list;
}

function filterConnections(list, netFilter) {
  if (!Array.isArray(list)) return [];
  if (!netFilter || netFilter === 'all') return list.slice();
  return list.filter((entry) => String((entry && entry.network) || '').toLowerCase() === netFilter);
}

function sortConnections(list, orderKey) {
  const items = Array.isArray(list) ? list.slice() : [];
  if (orderKey === 'upload') return items.sort((a, b) => (b.upload || 0) - (a.upload || 0));
  if (orderKey === 'download') return items.sort((a, b) => (b.download || 0) - (a.download || 0));
  return items.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
}

function orderConnections(list, netFilter, orderKey) {
  return sortConnections(filterConnections(list, netFilter), orderKey);
}

function clampDelay(value) {
  const delay = Number(value);
  if (!Number.isFinite(delay) || delay <= 0) return 0;
  return Math.min(Math.round(delay), 65535);
}

function mergeGroupDelays(previous, groupName, delays) {
  const next = { ...(previous || {}) };
  next[groupName] = delays;
  return next;
}

function effectiveFilter(choices, value) {
  return choices.includes(value) ? value : '';
}

function visibleNodeChips(nodes, options) {
  const list = Array.isArray(nodes) ? nodes : [];
  const opts = options || {};
  const delayOf = typeof opts.delayOf === 'function' ? opts.delayOf : () => 0;
  let next = list;
  if (typeof opts.matcher === 'function') {
    next = next.filter((node) => opts.matcher(node));
  } else if (opts.query && typeof opts.matches === 'function') {
    next = next.filter((node) => opts.matches(node.name, opts.query));
  }
  if (opts.hideUnavailable) {
    next = next.filter((node) => (delayOf(node) || 0) > 0);
  }
  return next;
}

return __exports(["SORT_MODES","sortNodes","filterConnections","sortConnections","orderConnections","clampDelay","mergeGroupDelays","effectiveFilter","visibleNodeChips"]);
  };
  __defs["lib/paths.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
function dirOfFile(file) {
  const value = String(file || '');
  const cut = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'));
  return cut > 0 ? value.slice(0, cut) : '';
}

return __exports(["dirOfFile"]);
  };
  __defs["lib/settings-form.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
function formFromConfig(config) {
  if (!config) return null;
  return {
    mode: config.mode || 'mihomo',
    externalProxyUrl: config.externalProxyUrl || '',
    profilePath: config.profilePath || '',
    subscriptionUserAgent: config.subscriptionUserAgent || '',
    mixedPort: config.mixedPort === null || config.mixedPort === undefined ? '' : String(config.mixedPort),
    clashMode: config.clashMode || 'rule',
    autoStart: !!config.autoStart,
    failMode: config.failMode || 'open',
    noProxyExtra: (config.noProxyExtra || []).join('\n'),
    binaryVersion: config.binaryVersion || '',
    logLevel: config.logLevel || 'info',
    healthIntervalMs: config.healthIntervalMs === null || config.healthIntervalMs === undefined ? '' : String(config.healthIntervalMs),
    autoUpdateProfileHours: config.autoUpdateProfileHours === null || config.autoUpdateProfileHours === undefined ? '' : String(config.autoUpdateProfileHours),
    testUrl: config.testUrl || '',
    startPage: config.startPage || 'home',
    startupScript: config.startupScript || '',
    accentColor: config.accentColor || '',
    railCollapsed: !!config.railCollapsed,
    autoBackupHours: config.autoBackupHours === null || config.autoBackupHours === undefined ? '0' : String(config.autoBackupHours),
    scriptTimeoutMs: config.scriptTimeoutMs === null || config.scriptTimeoutMs === undefined ? '2000' : String(config.scriptTimeoutMs),
    testSites: (config.testSites || []).map((site) => ({ name: site.name, url: site.url })),
    ipv6: !!config.ipv6,
    unifiedDelay: !!config.unifiedDelay
  };
}

function splitNoProxyList(text) {
  return String(text || '')
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function httpOk(value) {
  return /^https?:\/\//i.test(value);
}

function validateForm(form, t) {
  const problems = [];
  if (!form) return problems;
  const portValue = String(form.mixedPort).trim();
  if (portValue !== '') {
    const port = Number(portValue);
    if (!Number.isFinite(port) || Math.floor(port) !== port || port < 0 || port > 65535) problems.push(t('portInvalid'));
  }
  const hoursValue = String(form.autoUpdateProfileHours).trim();
  if (hoursValue !== '') {
    const hours = Number(hoursValue);
    if (!Number.isFinite(hours) || Math.floor(hours) !== hours || hours < 0) problems.push(t('hoursInvalid'));
  }
  const healthValue = String(form.healthIntervalMs).trim();
  if (healthValue !== '') {
    const health = Number(healthValue);
    if (!Number.isFinite(health) || Math.floor(health) !== health || health < 0) problems.push(t('healthInvalid'));
  }
  for (const site of form.testSites || []) {
    if (!String(site.name || '').trim()) problems.push(t('testSiteNameInvalid'));
    else if (!httpOk(String(site.url || '').trim())) problems.push(t('testSiteUrlInvalid'));
  }
  const testUrlValue = String(form.testUrl).trim();
  if (testUrlValue && !httpOk(testUrlValue)) problems.push(t('testUrlInvalid'));
  const externalValue = String(form.externalProxyUrl).trim();
  if (externalValue && !/^(http|https|socks5):\/\//i.test(externalValue)) problems.push(t('externalUrlInvalid'));
  return problems;
}

function buildPayload(form, initial, isEditable) {
  const editable = typeof isEditable === 'function' ? isEditable : () => true;
  const base = formFromConfig(initial);
  const payload = {};
  if (!form || !base) return payload;
  const add = (key, value) => {
    if (base[key] !== form[key] && editable(key)) payload[key] = value;
  };
  add('mode', form.mode);
  add('externalProxyUrl', form.externalProxyUrl.trim());
  add('profilePath', form.profilePath.trim());
  add('subscriptionUserAgent', form.subscriptionUserAgent.trim());
  add('mixedPort', form.mixedPort.trim() === '' ? 0 : Number(form.mixedPort.trim()));
  add('clashMode', form.clashMode);
  add('autoStart', !!form.autoStart);
  add('failMode', form.failMode);
  add('noProxyExtra', splitNoProxyList(form.noProxyExtra));
  add('binaryVersion', form.binaryVersion.trim());
  add('logLevel', form.logLevel);
  add('healthIntervalMs', form.healthIntervalMs.trim() === '' ? 0 : Number(form.healthIntervalMs.trim()));
  add('autoUpdateProfileHours', form.autoUpdateProfileHours.trim() === '' ? 0 : Number(form.autoUpdateProfileHours.trim()));
  add('testUrl', form.testUrl.trim());
  add('startPage', form.startPage);
  add('startupScript', form.startupScript.trim());
  add('accentColor', form.accentColor.trim());
  add('railCollapsed', !!form.railCollapsed);
  add('autoBackupHours', form.autoBackupHours.trim() === '' ? 0 : Number(form.autoBackupHours.trim()));
  add('scriptTimeoutMs', form.scriptTimeoutMs.trim() === '' ? 2000 : Number(form.scriptTimeoutMs.trim()));
  add('ipv6', !!form.ipv6);
  add('unifiedDelay', !!form.unifiedDelay);
  if (JSON.stringify(base.testSites) !== JSON.stringify(form.testSites)) payload.testSites = form.testSites;
  return payload;
}

return __exports(["formFromConfig","splitNoProxyList","validateForm","buildPayload"]);
  };
  __defs["lib/url.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// URL validation shared by the proxy head and the settings form.
//
// The reference implementation checks the custom latency URL before probing
// (`proxy-head.tsx`: `if (testUrl?.trim() && !isValidUrl(testUrl)) { showNotice.warning(...); return }`),
// so an invalid entry has to be caught here rather than turned into a request the
// controller will reject with an opaque 400.

const HTTP_PROTOCOLS = ['http:', 'https:'];

function isHttpUrl(value) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) return false;
  try {
    const parsed = new URL(text);
    return HTTP_PROTOCOLS.includes(parsed.protocol) && parsed.hostname.length > 0;
  } catch (error) {
    return false;
  }
}

function delayUrlOf(testUrl, fallback) {
  const own = String(testUrl === undefined || testUrl === null ? '' : testUrl).trim();
  if (isHttpUrl(own)) return own;
  return String(fallback || '').trim();
}

return __exports(["HTTP_PROTOCOLS","isHttpUrl","delayUrlOf"]);
  };
  __defs["lib/usage.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { formatBytes, formatTime } = __req("text.js");

function sayExpire(t, expire, zh) {
  const at = Number(expire) * (expire > 1e12 ? 1 : 1000);
  if (!isFinite(at) || at <= 0) return '';
  const now = Date.now();
  if (at <= now) return zh ? 'expired ' + formatTime(at) : 'expired ' + formatTime(at);
  const soon = at - now < 7 * 24 * 3600 * 1000;
  const days = Math.max(1, Math.ceil((at - now) / (24 * 3600 * 1000)));
  const label = zh ? (soon ? '即将到期' : '到期') : (soon ? 'expires soon' : 'expires');
  const rest = zh ? `剩 ${days} 天` : `${days} days left`;
  return label + ' ' + formatTime(at) + ' · ' + rest;
}

function usageText(t, extra, zh) {
  if (!extra) return '';
  const used = Number(extra.upload || 0) + Number(extra.download || 0);
  const total = Number(extra.total || 0);
  const parts = [];
  if (total > 0) parts.push(formatBytes(used) + ' / ' + formatBytes(total));
  else if (used > 0) parts.push(formatBytes(used));
  if (extra.expire) parts.push(sayExpire(t, extra.expire, zh));
  return parts.join(' · ');
}

return __exports(["sayExpire","usageText"]);
  };
  __defs["messages.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// messages.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { FRAMEWORK_T, LANG } = __req("core.js");
let MESSAGES = {
  "zh": {
    "panelLabel": "Clash",
    "titleHome": "首页",
    "titleProxies": "代理",
    "titleSubscription": "订阅",
    "titleRules": "规则",
    "titleLogs": "日志",
    "titleSettings": "设置",
    "subtitleHome": "内核状态、节点选择与出口连通性",
    "subtitleProxies": "管理代理分组，切换节点并测试延迟",
    "subtitleSubscription": "订阅地址、配置来源与更新",
    "subtitleRules": "分流规则、命中统计与模式切换",
    "subtitleLogs": "内核与宿主的实时日志",
    "subtitleSettings": "运行时设置、只读信息与自检",
    "langZh": "中",
    "langEn": "EN",
    "languageLabel": "切换界面语言",
    "navLabel": "Clash 导航",
    "refresh": "刷新",
    "save": "保存",
    "saving": "保存中…",
    "loading": "加载中…",
    "retry": "重试",
    "dismiss": "关闭",
    "confirm": "确认",
    "cancel": "取消",
    "noneDash": "—",
    "apiUnavailable": "控制面板接口不可用",
    "apiHint": "Host 未注册面板接口，或插件未在 web profile 中启用。",
    "errorTitle": "请求失败",
    "stateUnconfigured": "未配置",
    "stateStopped": "已停止",
    "stateStarting": "启动中",
    "stateRunning": "运行中",
    "stateStopping": "停止中",
    "stateError": "异常",
    "stateFailed": "已失败",
    "stateUnknown": "未知",
    "cardKernel": "内核状态",
    "fieldState": "状态",
    "fieldUptime": "运行时长",
    "fieldMixedPort": "混合端口",
    "fieldControllerPort": "控制端口",
    "fieldBinary": "程序版本",
    "fieldKernel": "内核版本",
    "fieldMode": "运行模式",
    "fieldFailMode": "故障模式",
    "fieldEgress": "出口策略",
    "fieldSystem": "系统",
    "fieldMemory": "内存",
    "egressAligned": "已安装",
    "egressDrift": "已漂移",
    "start": "启动",
    "stop": "停止",
    "restart": "重启内核",
    "starting": "启动中…",
    "stopping": "停止中…",
    "restarting": "重启中…",
    "stopConfirm": "停止内核会立即中断经代理的请求，确认停止？",
    "restartConfirm": "重启内核会短暂中断代理连接，确认重启？",
    "cardMode": "代理模式",
    "modeHint": "规则模式按分流规则出网；全局模式所有流量走当前节点；直连模式不经代理。",
    "modeNoteGlobal": "全局模式：所有流量走同一节点",
    "modeNoteDirect": "直连模式：流量不经过代理",
    "modeRuleShort": "规则",
    "modeGlobalShort": "全局",
    "modeDirectShort": "直连",
    "modeSwitchDone": "代理模式已切换",
    "cardTest": "出口测试",
    "test": "测试",
    "testing": "测试中…",
    "testOk": "出口可用",
    "testFail": "出口不可用",
    "testStatus": "状态码",
    "testMs": "耗时",
    "testHint": "通过当前出口访问测试地址，验证代理链路是否可用。",
    "cardCurrent": "当前节点",
    "now": "当前",
    "groupEmpty": "暂无分组数据。",
    "nodesUnit": "个节点",
    "cardSubscription": "订阅",
    "subscriptionConfigured": "已配置",
    "subscriptionNotConfigured": "未配置",
    "subscriptionHost": "订阅主机",
    "subscriptionUpdatedAt": "更新时间",
    "updateNow": "立即更新",
    "updating": "正在更新…",
    "subscriptionUpdated": "订阅已更新",
    "refreshNote": "更新会重新下载配置，最长可能需要 2 分钟。",
    "subscriptionWriteOnly": "已保存的订阅地址不会回显；重新保存会覆盖原地址。",
    "subscriptionUrl": "订阅 URL",
    "subscriptionUrlPlaceholder": "https://example.com/subscribe",
    "saveUrl": "保存订阅地址",
    "urlSaved": "订阅地址已保存",
    "urlInvalid": "请输入有效的 http(s) 订阅地址",
    "cardUpdateSubscription": "更新订阅",
    "subscriptionFormHint": "填写机场订阅地址，保存后可立即更新配置。",
    "cardPolicy": "DSH 代理策略",
    "policyInstalled": "已安装",
    "policyMissing": "未安装",
    "policyScope": "仅本 DSH 容器自身的进程树经代理出网；回环地址（localhost / 127.0.0.1）始终直连。",
    "failModeOpen": "open（放行直连）",
    "failModeClosed": "closed（拦截流量）",
    "kernelLastError": "最近错误",
    "proxiesRefresh": "刷新节点",
    "proxiesHintStopped": "内核未运行：启动后可查看节点并切换。",
    "proxiesEmpty": "没有可用的代理分组。",
    "testGroup": "测试全部延迟",
    "groupTesting": "测速中…",
    "groupTestDone": "测速完成",
    "groupExpandAll": "展开全部",
    "groupCollapseAll": "折叠全部",
    "groupCollapse": "收起",
    "hideUnavailable": "隐藏不可用节点",
    "notSupportedHere": "当前容器内不可用（无系统代理/ TUN 权限）",
    "groupExpand": "展开",
    "switchDone": "已切换节点",
    "nodeUntested": "未测试",
    "nodeTimeout": "超时",
    "delayUnit": "ms",
    "rulesUnit": "条规则",
    "rulesFiltered": "显示",
    "rulesRendered": "已渲染",
    "rulesShowAll": "显示全部",
    "rulesShowLess": "收起列表",
    "rulesSearch": "搜索规则",
    "rulesSearchPlaceholder": "按类型、内容或策略过滤",
    "rulesIndex": "序号",
    "rulesType": "类型",
    "rulesPayload": "内容",
    "rulesProxy": "策略",
    "rulesHits": "命中",
    "rulesEmpty": "没有规则。",
    "rulesSearchEmpty": "没有匹配的规则。",
    "rulesHintStopped": "内核未运行：启动后可查看规则。",
    "rulesModeDone": "分流模式已切换",
    "logsAutoRefresh": "日志每 3 秒自动刷新",
    "logLevelAll": "全部",
    "logLevelInfo": "信息",
    "logLevelWarning": "警告",
    "logLevelError": "错误",
    "logFollow": "跟随最新",
    "logsEmpty": "暂无日志。",
    "logLineCount": "行数",
    "settingsRuntime": "运行时设置",
    "settingsRuntimeHint": "改动通过 POST /config 保存；部分字段需要重启内核后生效。",
    "settingsAdvanced": "高级设置",
    "settingsAdvancedHint": "网络、日志与健康检查。",
    "settingsReload": "重新加载",
    "settingsNoChanges": "没有改动。",
    "settingsSaved": "设置已保存",
    "settingsSavedRestart": "设置已保存；端口或代理模式等改动需要重启内核后生效。",
    "settingsMode": "运行模式",
    "settingsModeHint": "内置 mihomo 由插件管理内核；外部代理直接复用已有代理地址。",
    "settingsModeMihomo": "内置 mihomo",
    "settingsModeExternal": "外部代理",
    "settingsExternalUrl": "外部代理 URL",
    "settingsExternalUrlHint": "仅“外部代理”模式使用，例如 http://127.0.0.1:7890。",
    "settingsSubAgent": "订阅 User-Agent",
    "settingsSubAgentHint": "部分机场需要特定 UA 才会返回完整配置，留空使用默认值。",
    "settingsProfilePath": "配置文件路径",
    "settingsProfilePathHint": "订阅更新或本地导入写入的 YAML 路径。",
    "settingsMixedPort": "混合端口",
    "settingsMixedPortHint": "0 表示自动选择空闲端口；改动通常需要重启内核。",
    "settingsClashMode": "分流模式",
    "settingsAutoStart": "自动启动",
    "settingsAutoStartHint": "宿主启动时自动启用内核。",
    "settingsFailMode": "故障模式",
    "settingsFailModeHint": "启动失败时放行直连或拦截流量。",
    "settingsNoProxyExtra": "额外直连地址",
    "settingsNoProxyExtraHint": "逗号或换行分隔，追加到 NO_PROXY。",
    "settingsBinaryVersion": "内核二进制版本",
    "settingsBinaryVersionHint": "可指定 mihomo 版本号，留空使用默认版本。",
    "logScope": "模块",
    "logScopeAll": "全部模块",
    "settingsLogLevel": "日志级别",
    "settingsLogLevelHint": "控制内核日志详细程度。",
    "settingsHealthInterval": "健康检查间隔",
    "settingsHealthIntervalHint": "毫秒；0 表示关闭自动健康检查。",
    "settingsAutoUpdate": "订阅自动更新间隔",
    "settingsAutoUpdateHint": "小时；0 表示关闭自动更新。",
    "settingsTestUrl": "测试 URL",
    "settingsTestUrlHint": "用于延迟与出口连通性测试。",
    "settingsReadonly": "只读信息",
    "settingsDataDir": "数据目录",
    "settingsRuntimePath": "运行时配置路径",
    "settingsKernelVersion": "内核版本",
    "settingsSubscriptionSource": "订阅来源",
    "settingsUrlConfigured": "已配置（不回显）",
    "settingsUrlNotConfigured": "未配置",
    "settingsDiagnose": "运行诊断",
    "settingsDiagnosing": "诊断中…",
    "settingsDiagTitle": "诊断结果",
    "settingsDiagAllOk": "全部检查通过",
    "settingsDiagHasFail": "存在未通过的检查",
    "settingsDiagAt": "生成时间",
    "settingsDiagLogs": "最近日志",
    "settingsDiagIdle": "点击“运行诊断”查看 Host 自检结果。",
    "checkBinary": "内核二进制",
    "checkRuntimeConfig": "运行时配置",
    "checkProxyPolicy": "出口代理策略",
    "checkKernel": "内核进程",
    "checkController": "控制接口",
    "checkSubscription": "订阅",
    "portInvalid": "混合端口必须是 0–65535 的整数",
    "hoursInvalid": "自动更新间隔必须是非负整数",
    "healthInvalid": "健康检查间隔必须是非负整数",
    "testUrlInvalid": "测试 URL 必须以 http:// 或 https:// 开头",
    "externalUrlInvalid": "外部代理 URL 必须以 http://、https:// 或 socks5:// 开头",
    "settingsInvalidTitle": "参数有误",
    "logLevelOptionSilent": "静默",
    "logLevelOptionError": "错误",
    "logLevelOptionWarning": "警告",
    "logLevelOptionInfo": "信息",
    "logLevelOptionDebug": "调试",
    "unitDay": "天",
    "unitHour": "小时",
    "unitMinute": "分",
    "unitSecond": "秒",
    "emptyGeneric": "暂无数据",
    "filterPlaceholder": "过滤条件",
    "filterCase": "区分大小写",
    "filterWhole": "全字匹配",
    "clearFilter": "清空筛选",
    "filterRegex": "正则表达式",
    "emptyInbox": "空空如也",
    "pauseLogs": "暂停日志",
    "resumeLogs": "恢复日志",
    "clearLogs": "清除",
    "exportLogs": "导出日志",
    "ruleTypeFilter": "规则类型",
    "ruleTypeAll": "全部类型",
    "ruleNoMatch": "没有匹配的规则",
    "reverseLogs": "反转顺序",
    "networkCard": "网络设置",
    "systemProxy": "系统代理",
    "tunMode": "虚拟网卡模式",
    "networkInfo": "系统代理已启用，您的应用将通过代理访问网络",
    "profileFrom": "来自",
    "profileSwitch": "当前配置",
    "profileSwitchDone": "已切换配置",
    "ruleEntry": "规则入口",
    "nodeEntry": "节点",
    "trafficWindow": "10 分钟",
    "uploadSpeed": "上传速度",
    "downloadSpeed": "下载速度",
    "kernelMemory": "内核占用",
    "trafficStats": "流量统计",
    "websiteTests": "网站测试",
    "fieldTestUrl": "测试地址",
    "fieldTestUrlHint": "延迟测试使用的 URL，留空则用默认 generate_204",
    "fieldTestSites": "测速站点",
    "fieldTestSitesHint": "首页网站测试卡里列出的站点",
    "testSiteName": "站点名称",
    "testSiteUrl": "站点地址",
    "addSite": "添加站点",
    "remove": "删除",
    "testSiteNameInvalid": "站点名称不能为空",
    "testSiteUrlInvalid": "站点地址必须是 http(s) URL",
    "ipInfo": "IP 信息",
    "ipAddress": "出口 IP",
    "ipCountry": "国家/地区",
    "ipColo": "接入点",
    "ipWarp": "WARP",
    "disabled": "未启用",
    "modeRuleNote": "基于预设规则智能判断流量走向，提供灵活的代理策略",
    "modeGlobalNote": "通过当前代理发送所有流量",
    "modeDirectNote": "所有流量直接连接",
    "unlockTest": "解锁测试",
    "noUnlockTest": "暂无解锁测试项目",
    "nodeTest": "节点测速",
    "testAll": "测试全部",
    "language": "语言设置",
    "theme": "主题模式",
    "themeLight": "浅色",
    "themeDark": "深色",
    "themeSystem": "系统",
    "searchSettings": "搜索设置",
    "systemSettings": "系统设置",
    "runningMode": "运行模式",
    "basicSettings": "Verge 基础设置",
    "advancedSettings": "Verge 高级设置",
    "clashSettings": "Clash 设置",
    "autoLaunch": "开机自启",
    "silentLaunch": "静默启动",
    "lanAccess": "局域网连接",
    "dnsOverride": "DNS 覆写",
    "ipv6": "IPv6",
    "externalController": "外部控制",
    "webInterface": "网页界面",
    "clashCore": "Clash 内核",
    "updateGeoData": "更新 GeoData",
    "geoUpdated": "已请求更新 GeoData",
    "geoUpdateFailed": "GeoData 更新失败",
    "trafficTunnels": "流量隧道管理",
    "copyEnvType": "复制环境变量",
    "copyEnvHint": "选择 shell 后把 http(s)_proxy 复制到剪贴板",
    "copyEnvNone": "不复制",
    "copyEnvDone": "已复制环境变量",
    "copyEnvFailed": "复制失败，请手动复制",
    "startPage": "启动页面",
    "startupScript": "启动脚本",
    "fieldStartupScript": "启动脚本",
    "fieldStartupScriptHint": "内核启动后执行的绝对路径（留空关闭）",
    "fieldStartupScript": "Startup script",
    "fieldStartupScriptHint": "absolute path run after the kernel starts (empty disables)",
    "fieldAccentColor": "主题色",
    "fieldAccentColorHint": "十六进制颜色，留空用默认",
    "fieldRailCollapsed": "收起侧边栏",
    "fieldRailCollapsedHint": "始终以窄栏显示",
    "fieldAutoBackup": "自动备份间隔",
    "fieldAutoBackupHint": "小时，0 关闭；备份写入 backups/ 保留最近 10 份",
    "fieldScriptTimeout": "脚本超时",
    "fieldScriptTimeoutHint": "毫秒，1–10000；覆盖 merge/script 里 JS 的执行时限",
    "backupDir": "备份目录",
    "copyFailed": "复制失败：",
    "backupNow": "立即备份",
    "backupNowAction": "备份",
    "backupDone": "已写入一份备份",
    "backupFailed": "备份失败",
    "themeSettings": "主题设置",
    "interfaceSettings": "界面设置",
    "miscSettings": "杂项设置",
    "hotkeySettings": "热键设置",
    "backupSettings": "备份设置",
    "currentConfig": "当前配置",
    "configDirectory": "配置目录",
    "coreDirectory": "内核目录",
    "logsDirectory": "日志目录",
    "checkUpdates": "检查更新",
    "coreLatest": "已是最新",
    "coreAvailable": "有新版本可下载",
    "coreReady": "已下载，重启内核后生效",
    "coreUpdateFailed": "内核更新失败",
    "developerTools": "开发者工具",
    "exportDiagnose": "导出诊断",
    "diagnoseExportFailed": "诊断导出失败",
    "liteModeSettings": "轻量模式设置",
    "exit": "退出",
    "exportDiagnostics": "导出诊断信息",
    "vergeVersion": "Verge 版本",
    "configure": "设置",
    "open": "打开",
    "check": "检查",
    "export": "导出",
    "update": "更新",
    "defaultValue": "默认",
    "notConfigured": "未配置",
    "unifiedDelay": "统一延迟",
    "chainProxy": "链式代理",
    "profileUsage": "已使用 / 总量",
    "sortNodes": "排序",
    "findNode": "搜索节点",
    "brandName": "Clash Verge",
    "titleConnections": "连接",
    "titleTest": "测试",
    "pageTitleHome": "首页",
    "pageTitleProxies": "代理组",
    "pageTitleSubscription": "订阅",
    "pageTitleConnections": "连接",
    "pageTitleRules": "规则",
    "pageTitleLogs": "日志",
    "pageTitleTest": "测试",
    "pageTitleSettings": "设置",
    "pageTitleUnlock": "媒体解锁",
    "titleUnlock": "解锁",
    "subtitleUnlock": "流媒体与 AI 服务在当前节点下的可见地区",
    "subtitleConnections": "实时连接、代理链路与累计流量",
    "subtitleTest": "按分组批量测速，掌握节点延迟分布",
    "trafficTitle": "流量",
    "trafficUp": "上传",
    "trafficDown": "下载",
    "trafficHint": "每 2 秒采样",
    "memoryLabel": "内存",
    "cardSystem": "系统",
    "egressGeneration": "代数", "egressCheck": "校验出口", "nodeQueryHint": "支持 delay>500、delay=timeout、delay=error、type=trojan", "showType": "显示协议", "showTypeOn": "点击隐藏协议与能力标签", "showTypeOff": "点击显示协议与能力标签", "groupTestUrl": "测速地址", "groupLocate": "定位当前节点", "groupLocateHint": "展开分组并滚动到当前选中的节点", "groupTestUrlHint": "为本组设置独立的延迟测试地址，留空则使用全局设置", "groupTestUrlPlaceholder": "http://cp.cloudflare.com/generate_204", "groupTestUrlInvalid": "测速地址无效，请填写 http(s) 链接",
    "egressCheckDone": "出口策略已对齐",
    "kernelSettings": "内核设置",
    "hintKernel": "控制 mihomo 内核进程",
    "hintMode": "切换 mihomo 的分流模式",
    "hintTest": "通过当前出口访问测试地址",
    "hintCurrent": "各分组当前生效的节点",
    "hintSystem": "插件路径与订阅来源",
    "groupNoteManual": "手动指定",
    "groupNoteAuto": "自动选择",
    "groupNoteFallback": "故障转移",
    "groupNoteBalance": "负载均衡",
    "groupNoteRelay": "链式代理",
    "subProfileFileName": "profile.yaml",
    "udpUnsupported": "分组级 UDP 开关不在 mihomo 控制面",
    "groupTestNodes": "测延迟",
    "groupChildren": "子分组",
    "groupFocusHint": "切换到该分组",
    "nodeFailed": "失败",
    "testGroupSelect": "分组",
    "testStart": "开始测试",
    "testStop": "停止测试",
    "testRunning": "测试中…",
    "testProgress": "已测",
    "testPending": "待测",
    "testFastest": "最快",
    "testSlowest": "最慢",
    "testAverage": "平均",
    "testNoResult": "暂无测试结果",
    "testSelectHint": "选择分组后点击开始测试。",
    "testDone": "测试完成",
    "testCancelled": "测试已取消",
    "testGroupEmpty": "该分组没有可测试的节点。",
    "connHost": "主机",
    "connRule": "规则",
    "connChains": "链路",
    "connUpload": "上传量",
    "connDownload": "下载量",
    "connDuration": "时长",
    "connNetwork": "网络",
    "connProcess": "进程",
    "connSource": "来源",
    "connDestination": "目标",
    "connType": "类型",
    "connColumns": "列",
    "connColumnReset": "恢复默认列",
    "connColumnUp": "上移",
    "connColumnDown": "下移",
    "connCloseAllConfirm": "确认清空",
    "connCloseAll": "清空全部",
    "connClose": "关闭",
    "connCloseSelected": "关闭选中", "connTabActive": "活动中", "connTabClosed": "已关闭", "connClearClosed": "清空已关闭",
    "connSelectAll": "全选",
    "connSearch": "搜索连接",
    "connSearchPlaceholder": "按主机、规则或进程过滤",
    "connEmpty": "暂无连接。",
    "connSelected": "已选择",
    "connCloseDone": "连接已关闭",
    "connClosedAll": "已关闭全部连接",
    "connNetAll": "全部",
    "connOrderDefault": "连接时间",
    "connOrderUpload": "上传速率",
    "connOrderDownload": "下载速率",
    "nodeMenuTest": "测试延迟",
    "nodeMenuCopy": "复制节点名",
    "nodeMenuSelect": "设为当前",
    "nodeMenuCopied": "已复制节点名",
    "nodeMenuTest": "Test latency",
    "nodeMenuCopy": "Copy name",
    "nodeMenuSelect": "Use this node",
    "nodeMenuCopied": "node name copied",
    "openDocs": "打开文档",
    "openTelegram": "打开 Telegram 频道",
    "openRepo": "打开项目仓库",
    "openDocs": "Open the docs",
    "openTelegram": "Open the Telegram channel",
    "openRepo": "Open the project repository",
    "sortDefault": "默认排序",
    "sortDelay": "延迟排序",
    "sortName": "名称排序",
    "connTotals": "累计流量",
    "exportConnections": "导出连接",
    "subUrlLabel": "订阅文件链接",
    "subImport": "导入",
    "subNew": "新建",
    "subUsageNote": "流量信息由订阅提供方决定，暂不解析",
    "subDisplayName": "订阅名称",
    "subImportDone": "订阅已导入并更新",
    "subCreateDone": "订阅地址已保存",
    "subEmpty": "尚未配置订阅。",
    "ageJustNow": "刚刚",
    "ageTemplate": "{n} {unit}前",
    "cardExtMerge": "全局扩展覆写配置",
    "cardExtScript": "全局扩展脚本",
    "extUnsupported": "当前插件暂不支持该功能",
    "chipMerge": "Merge",
    "chipScript": "Script",
    "settingsGroupGeneral": "通用设置",
    "settingsGroupKernel": "内核设置",
    "settingsGroupSubscription": "订阅设置",
    "settingsGroupAdvanced": "高级设置",
    "settingsDiagCard": "诊断",
    "settingsMemory": "内存占用",
    "settingsMemoryHint": "刷新页面或点击刷新时更新",
    "cardProxies": "节点组",
    "cardTunnels": "隧道",
    "cardTunnelsHint": "运行配置中的 tunnels 条目",
    "tunnelValid": "有效",
    "tunnelInvalid": "不可用",
    "cardTunnels": "Tunnels",
    "cardTunnelsHint": "Tunnel entries of the running config",
    "tunnelValid": "valid",
    "tunnelInvalid": "unusable",
    "cardProxiesHint": "点击节点即可切换；可对每个分组单独测速"
  },
  "en": {
    "panelLabel": "Clash",
    "titleHome": "Overview",
    "titleProxies": "Proxies",
    "titleSubscription": "Subscription",
    "titleRules": "Rules",
    "titleLogs": "Logs",
    "titleSettings": "Settings",
    "subtitleHome": "Kernel status, selected nodes and egress connectivity",
    "subtitleProxies": "Manage proxy groups, switch nodes and test latency",
    "subtitleSubscription": "Subscription URL, profile source and updates",
    "subtitleRules": "Routing rules, hit counts and mode switching",
    "subtitleLogs": "Live logs from the kernel and the host",
    "subtitleSettings": "Runtime settings, read-only info and diagnostics",
    "langZh": "中",
    "langEn": "EN",
    "languageLabel": "Switch interface language",
    "navLabel": "Clash navigation",
    "refresh": "Refresh",
    "save": "Save",
    "saving": "Saving…",
    "loading": "Loading…",
    "retry": "Retry",
    "dismiss": "Dismiss",
    "confirm": "Confirm",
    "cancel": "Cancel",
    "noneDash": "—",
    "apiUnavailable": "Control panel API unavailable",
    "apiHint": "The host has not registered the panel API, or the plugin is not active in this web profile.",
    "errorTitle": "Request failed",
    "stateUnconfigured": "Unconfigured",
    "stateStopped": "Stopped",
    "stateStarting": "Starting",
    "stateRunning": "Running",
    "stateStopping": "Stopping",
    "stateError": "Error",
    "stateFailed": "Failed",
    "stateUnknown": "Unknown",
    "cardKernel": "Kernel status",
    "fieldState": "State",
    "fieldUptime": "Uptime",
    "fieldMixedPort": "Mixed port",
    "fieldControllerPort": "Controller port",
    "fieldBinary": "Binary version",
    "fieldKernel": "Kernel version",
    "fieldMode": "Run mode",
    "fieldFailMode": "Fail mode",
    "fieldEgress": "Egress policy",
    "fieldSystem": "System",
    "fieldMemory": "Memory",
    "egressAligned": "installed",
    "egressDrift": "drifted",
    "start": "Start",
    "stop": "Stop",
    "restart": "Restart kernel",
    "starting": "Starting…",
    "stopping": "Stopping…",
    "restarting": "Restarting…",
    "stopConfirm": "Stopping the kernel interrupts proxied requests immediately. Stop now?",
    "restartConfirm": "Restarting the kernel briefly interrupts proxy connections. Restart now?",
    "cardMode": "Proxy mode",
    "modeHint": "Rule mode routes by rules; Global sends everything through the selected node; Direct bypasses the proxy.",
    "modeNoteGlobal": "Global mode: all traffic uses one node",
    "modeNoteDirect": "Direct mode: traffic bypasses the proxy",
    "modeRuleShort": "Rule",
    "modeGlobalShort": "Global",
    "modeDirectShort": "Direct",
    "modeSwitchDone": "Proxy mode switched",
    "cardTest": "Egress test",
    "test": "Test",
    "testing": "Testing…",
    "testOk": "Egress reachable",
    "testFail": "Egress unreachable",
    "testStatus": "Status code",
    "testMs": "Duration",
    "testHint": "Request the test URL through the current egress to verify the proxy chain.",
    "cardCurrent": "Current nodes",
    "now": "Now",
    "groupEmpty": "No proxy groups available.",
    "nodesUnit": "nodes",
    "cardSubscription": "Subscription",
    "subscriptionConfigured": "Configured",
    "subscriptionNotConfigured": "Not configured",
    "subscriptionHost": "Subscription host",
    "subscriptionUpdatedAt": "Last updated",
    "updateNow": "Update now",
    "updating": "Updating…",
    "subscriptionUpdated": "Subscription updated",
    "refreshNote": "Updating re-downloads the profile; it may take up to 2 minutes.",
    "subscriptionWriteOnly": "The saved subscription URL is never echoed back; saving again replaces it.",
    "subscriptionUrl": "Subscription URL",
    "subscriptionUrlPlaceholder": "https://example.com/subscribe",
    "saveUrl": "Save subscription URL",
    "urlSaved": "Subscription URL saved",
    "urlInvalid": "Enter a valid http(s) subscription URL",
    "cardUpdateSubscription": "Update subscription",
    "subscriptionFormHint": "Enter the provider subscription URL, save it, then update the profile.",
    "cardPolicy": "DSH proxy policy",
    "policyInstalled": "Installed",
    "policyMissing": "Not installed",
    "policyScope": "Only this DSH container process tree is proxied; loopback (localhost / 127.0.0.1) always stays direct.",
    "failModeOpen": "open (allow direct)",
    "failModeClosed": "closed (block traffic)",
    "kernelLastError": "Last error",
    "proxiesRefresh": "Refresh proxies",
    "proxiesHintStopped": "The kernel is not running: start it to list and switch nodes.",
    "proxiesEmpty": "No proxy groups available.",
    "testGroup": "Test all delays",
    "groupTesting": "Testing…",
    "groupTestDone": "Latency test finished",
    "groupExpandAll": "Expand all",
    "groupCollapseAll": "Collapse all",
    "groupCollapse": "Collapse",
    "hideUnavailable": "Hide unavailable",
    "notSupportedHere": "unsupported in this container (no system proxy / TUN rights)",
    "reasonTun": "no NET_ADMIN or /dev/net/tun inside the container",
    "reasonSystemProxy": "no desktop session, the system proxy cannot be written",
    "reasonSilentLaunch": "needs a tray and login item, unavailable here",
    "reasonLanAccess": "the controller is pinned to 127.0.0.1 and never exposed to the LAN",
    "reasonDns": "DNS is forced by the enhance pipeline and cannot be disabled",
    "groupExpand": "Expand",
    "switchDone": "Node switched",
    "nodeUntested": "Untested",
    "nodeTimeout": "Timeout",
    "delayUnit": "ms",
    "rulesUnit": "rules",
    "rulesFiltered": "showing",
    "rulesRendered": "rendered",
    "rulesShowAll": "Show all",
    "rulesShowLess": "Show less",
    "rulesSearch": "Search rules",
    "rulesSearchPlaceholder": "Filter by type, payload or policy",
    "rulesIndex": "No.",
    "rulesType": "Type",
    "rulesPayload": "Payload",
    "rulesProxy": "Policy",
    "rulesHits": "Hits",
    "rulesEmpty": "No rules.",
    "rulesSearchEmpty": "No matching rules.",
    "rulesHintStopped": "The kernel is not running: start it to list rules.",
    "rulesModeDone": "Routing mode switched",
    "logsAutoRefresh": "Logs refresh every 3 s",
    "logLevelAll": "All",
    "logLevelInfo": "Info",
    "logLevelWarning": "Warning",
    "logLevelError": "Error",
    "logFollow": "Follow latest",
    "logsEmpty": "No log lines yet.",
    "logLineCount": "Lines",
    "settingsRuntime": "Runtime settings",
    "settingsRuntimeHint": "Changes are saved through POST /config; some fields need a kernel restart.",
    "settingsAdvanced": "Advanced settings",
    "settingsAdvancedHint": "Network, logging and health checks.",
    "settingsReload": "Reload",
    "settingsNoChanges": "No changes.",
    "settingsSaved": "Settings saved",
    "settingsSavedRestart": "Settings saved; port or mode changes take effect after a kernel restart.",
    "settingsMode": "Run mode",
    "settingsModeHint": "Managed mihomo runs its own kernel; external proxy reuses an existing proxy address.",
    "settingsModeMihomo": "managed mihomo",
    "settingsModeExternal": "external proxy",
    "settingsExternalUrl": "External proxy URL",
    "settingsExternalUrlHint": "Only used in external mode, e.g. http://127.0.0.1:7890.",
    "settingsSubAgent": "Subscription User-Agent",
    "settingsSubAgentHint": "Some providers require a specific UA; leave empty for the default.",
    "settingsProfilePath": "Profile path",
    "settingsProfilePathHint": "YAML path written by subscription updates or local imports.",
    "settingsMixedPort": "Mixed port",
    "settingsMixedPortHint": "0 picks a free port automatically; changes usually need a kernel restart.",
    "settingsClashMode": "Routing mode",
    "settingsAutoStart": "Auto start",
    "settingsAutoStartHint": "Start the kernel automatically when the host boots.",
    "settingsFailMode": "Fail mode",
    "settingsFailModeHint": "When startup fails, allow direct traffic or block traffic.",
    "settingsNoProxyExtra": "Extra direct hosts",
    "settingsNoProxyExtraHint": "Comma or newline separated; appended to NO_PROXY.",
    "settingsBinaryVersion": "Kernel binary version",
    "settingsBinaryVersionHint": "Optional mihomo version; leave empty for the default build.",
    "logScope": "Module",
    "logScopeAll": "All modules",
    "settingsLogLevel": "Log level",
    "settingsLogLevelHint": "Controls kernel log verbosity.",
    "settingsHealthInterval": "Health-check interval",
    "settingsHealthIntervalHint": "Milliseconds; 0 disables automatic health checks.",
    "settingsAutoUpdate": "Subscription auto-update",
    "settingsAutoUpdateHint": "Hours; 0 disables automatic updates.",
    "settingsTestUrl": "Test URL",
    "settingsTestUrlHint": "Used for latency and egress connectivity tests.",
    "settingsReadonly": "Read-only info",
    "settingsDataDir": "Data directory",
    "settingsRuntimePath": "Runtime config path",
    "settingsKernelVersion": "Kernel version",
    "settingsSubscriptionSource": "Subscription source",
    "settingsUrlConfigured": "configured (not echoed)",
    "settingsUrlNotConfigured": "not configured",
    "settingsDiagnose": "Run diagnostics",
    "settingsDiagnosing": "Diagnosing…",
    "settingsDiagTitle": "Diagnostics",
    "settingsDiagAllOk": "All checks passed",
    "settingsDiagHasFail": "Some checks failed",
    "settingsDiagAt": "Generated at",
    "settingsDiagLogs": "Recent log",
    "settingsDiagIdle": "Click \"Run diagnostics\" to inspect the host self-checks.",
    "checkBinary": "Kernel binary",
    "checkRuntimeConfig": "Runtime config",
    "checkProxyPolicy": "Egress proxy policy",
    "checkKernel": "Kernel process",
    "checkController": "Controller API",
    "checkSubscription": "Subscription",
    "portInvalid": "Mixed port must be an integer in 0–65535",
    "hoursInvalid": "Auto-update interval must be a non-negative integer",
    "healthInvalid": "Health-check interval must be a non-negative integer",
    "testUrlInvalid": "Test URL must start with http:// or https://",
    "externalUrlInvalid": "External proxy URL must start with http://, https:// or socks5://",
    "settingsInvalidTitle": "Invalid values",
    "logLevelOptionSilent": "silent",
    "logLevelOptionError": "error",
    "logLevelOptionWarning": "warning",
    "logLevelOptionInfo": "info",
    "logLevelOptionDebug": "debug",
    "unitDay": "d",
    "unitHour": "h",
    "unitMinute": "m",
    "unitSecond": "s",
    "emptyGeneric": "No data",
    "filterPlaceholder": "Filter",
    "filterCase": "Match case",
    "filterWhole": "Match whole word",
    "clearFilter": "Clear filter",
    "filterRegex": "Regular expression",
    "emptyInbox": "Nothing here",
    "pauseLogs": "Pause logs",
    "resumeLogs": "Resume logs",
    "clearLogs": "Clear",
    "exportLogs": "Export logs",
    "ruleTypeFilter": "Rule type",
    "ruleTypeAll": "All types",
    "ruleNoMatch": "no rule matched",
    "reverseLogs": "Reverse order",
    "networkCard": "Network settings",
    "systemProxy": "System proxy",
    "tunMode": "TUN mode",
    "networkInfo": "System proxy and TUN are managed by the host",
    "profileFrom": "Source",
    "profileSwitch": "Active profile",
    "profileSwitchDone": "profile switched",
    "ruleEntry": "Rule entry",
    "nodeEntry": "Node",
    "trafficWindow": "10 minutes",
    "uploadSpeed": "Upload speed",
    "downloadSpeed": "Download speed",
    "kernelMemory": "Core memory",
    "trafficStats": "Traffic statistics",
    "websiteTests": "Website tests",
    "fieldTestUrl": "Test URL",
    "fieldTestUrlHint": "URL used for the latency probe; empty falls back to generate_204",
    "fieldTestSites": "Test sites",
    "fieldTestSitesHint": "Hosts listed on the home test card",
    "testSiteName": "Site name",
    "testSiteUrl": "Site address",
    "addSite": "Add site",
    "remove": "Remove",
    "testSiteNameInvalid": "a site needs a name",
    "testSiteUrlInvalid": "a site address must be an http(s) url",
    "ipInfo": "IP information",
    "ipAddress": "Exit IP",
    "ipCountry": "Country",
    "ipColo": "Colo",
    "ipWarp": "WARP",
    "disabled": "disabled",
    "modeRuleNote": "Routes traffic according to the configured rules",
    "modeGlobalNote": "Routes all traffic through the chosen proxy",
    "modeDirectNote": "Connects directly for all traffic",
    "unlockTest": "Unlock tests",
    "noUnlockTest": "No unlock tests",
    "nodeTest": "Node latency test",
    "testAll": "Test all",
    "language": "Language",
    "theme": "Theme",
    "themeLight": "Light",
    "themeDark": "Dark",
    "themeSystem": "System",
    "searchSettings": "Search settings",
    "systemSettings": "System settings",
    "runningMode": "Running mode",
    "basicSettings": "Verge basic settings",
    "advancedSettings": "Verge advanced settings",
    "clashSettings": "Clash settings",
    "autoLaunch": "Launch at startup",
    "silentLaunch": "Silent startup",
    "lanAccess": "LAN access",
    "dnsOverride": "DNS override",
    "ipv6": "IPv6",
    "externalController": "External controller",
    "webInterface": "Web interface",
    "clashCore": "Clash core",
    "updateGeoData": "Update GeoData",
    "geoUpdated": "GeoData update requested",
    "geoUpdateFailed": "GeoData update failed",
    "trafficTunnels": "Traffic tunnels",
    "copyEnvType": "Copy env vars",
    "copyEnvHint": "Pick a shell to copy the proxy variables to the clipboard",
    "copyEnvNone": "none",
    "copyEnvDone": "proxy variables copied",
    "copyEnvFailed": "copy failed, copy manually",
    "startPage": "Startup page",
    "startupScript": "Startup script",
    "fieldAccentColor": "Accent colour",
    "fieldAccentColorHint": "hex colour, empty keeps the default",
    "fieldRailCollapsed": "Collapse the sidebar",
    "fieldRailCollapsedHint": "always render the narrow rail",
    "fieldAutoBackup": "Backup interval",
    "fieldAutoBackupHint": "hours, 0 disables; files go to backups/ and the last ten are kept",
    "fieldScriptTimeout": "Script timeout",
    "fieldScriptTimeoutHint": "milliseconds, 1–10000; caps the JS overlay scripts run inside",
    "backupDir": "Backup folder",
    "copyFailed": "copy failed: ",
    "backupNow": "Backup now",
    "backupNowAction": "Backup",
    "backupDone": "backup written",
    "backupFailed": "backup failed",
    "themeSettings": "Theme settings",
    "interfaceSettings": "Interface settings",
    "miscSettings": "Miscellaneous settings",
    "hotkeySettings": "Hotkey settings",
    "backupSettings": "Backup settings",
    "currentConfig": "Current configuration",
    "configDirectory": "Configuration directory",
    "coreDirectory": "Core directory",
    "logsDirectory": "Logs directory",
    "checkUpdates": "Check for updates",
    "coreLatest": "Up to date",
    "coreAvailable": "Update available",
    "coreUpdateFailed": "core update failed",
    "developerTools": "Developer tools",
    "exportDiagnose": "Export diagnostics",
    "diagnoseExportFailed": "diagnostics export failed",
    "liteModeSettings": "Lite mode settings",
    "exit": "Exit",
    "exportDiagnostics": "Export diagnostic information",
    "vergeVersion": "Verge version",
    "configure": "Configure",
    "open": "Open",
    "check": "Check",
    "export": "Export",
    "update": "Update",
    "defaultValue": "Default",
    "notConfigured": "Not configured",
    "unifiedDelay": "Unified delay",
    "chainProxy": "Chained proxy",
    "profileUsage": "Used / total",
    "sortNodes": "Sort",
    "findNode": "Search nodes",
    "brandName": "Clash Verge",
    "titleConnections": "Connections",
    "titleTest": "Test",
    "pageTitleHome": "Overview",
    "pageTitleProxies": "Proxy groups",
    "pageTitleSubscription": "Subscriptions",
    "pageTitleConnections": "Connections",
    "pageTitleRules": "Rules",
    "pageTitleLogs": "Logs",
    "pageTitleTest": "Latency test",
    "pageTitleSettings": "Settings",
    "pageTitleUnlock": "Media unlock",
    "titleUnlock": "Unlock",
    "subtitleUnlock": "Where streaming and AI services are reachable from the active node",
    "subtitleConnections": "Live connections, proxy chains and traffic totals",
    "subtitleTest": "Batch-test latency across nodes in a group",
    "trafficTitle": "Traffic",
    "trafficUp": "Up",
    "trafficDown": "Down",
    "trafficHint": "sampled every 2 s",
    "memoryLabel": "Memory",
    "cardSystem": "System",
    "egressGeneration": "generation", "egressCheck": "Check egress", "nodeQueryHint": "Accepts delay>500, delay=timeout, delay=error and type=trojan", "showType": "Show protocol", "showTypeOn": "Click to hide protocol and capability tags", "showTypeOff": "Click to show protocol and capability tags", "groupTestUrl": "Test URL", "groupLocate": "Locate current node", "groupLocateHint": "Expand the group and scroll to the selected node", "groupTestUrlHint": "Override the latency test URL for this group; empty uses the global setting", "groupTestUrlInvalid": "Test URL is invalid; use an http(s) link", "groupTestUrlPlaceholder": "http://cp.cloudflare.com/generate_204", "groupTestUrlInvalid": "测速地址无效，请填写 http(s) 链接",
    "egressCheckDone": "Egress policy is aligned",
    "kernelSettings": "Core settings",
    "hintKernel": "Control the mihomo kernel process",
    "hintMode": "Switch the mihomo routing mode",
    "hintTest": "Request the test URL through the current egress",
    "hintCurrent": "Node in effect for each group",
    "hintSystem": "Plugin paths and subscription source",
    "groupNoteManual": "manual select",
    "groupNoteAuto": "auto select",
    "groupNoteFallback": "failover",
    "groupNoteBalance": "load balance",
    "groupNoteRelay": "relay",
    "subProfileFileName": "profile.yaml",
    "udpUnsupported": "per-group UDP is not exposed by the mihomo API",
    "groupTestNodes": "Test delay",
    "groupChildren": "Sub-groups",
    "groupFocusHint": "Switch to this group",
    "nodeFailed": "Failed",
    "testGroupSelect": "Group",
    "testStart": "Start test",
    "testStop": "Stop test",
    "testRunning": "Testing…",
    "testProgress": "Tested",
    "testPending": "Pending",
    "testFastest": "Fastest",
    "testSlowest": "Slowest",
    "testAverage": "Average",
    "testNoResult": "No results yet",
    "testSelectHint": "Pick a group, then start the test.",
    "testDone": "Test finished",
    "testCancelled": "Test cancelled",
    "testGroupEmpty": "This group has no nodes to test.",
    "connHost": "Host",
    "connRule": "Rule",
    "connChains": "Chains",
    "connUpload": "Upload",
    "connDownload": "Download",
    "connDuration": "Duration",
    "connNetwork": "Network",
    "connProcess": "Process",
    "connSource": "Source",
    "connDestination": "Destination",
    "connType": "Type",
    "connColumns": "Columns",
    "connColumnReset": "Reset columns",
    "connColumnUp": "Move up",
    "connColumnDown": "Move down",
    "connCloseAllConfirm": "Confirm close",
    "connCloseAll": "Close all",
    "connClose": "Close",
    "connCloseSelected": "Close selected", "connTabActive": "Active", "connTabClosed": "Closed", "connClearClosed": "Clear closed",
    "connSelectAll": "Select all",
    "connSearch": "Search connections",
    "connSearchPlaceholder": "Filter by host, rule or process",
    "connEmpty": "No connections.",
    "connSelected": "Selected",
    "connCloseDone": "Connection closed",
    "connClosedAll": "All connections closed",
    "connNetAll": "All",
    "connOrderDefault": "Start time",
    "connOrderUpload": "Upload",
    "connOrderDownload": "Download",
    "sortDefault": "Sort by default",
    "sortDelay": "Sort by delay",
    "sortName": "Sort by name",
    "connTotals": "Traffic totals",
    "exportConnections": "Export connections",
    "subUrlLabel": "Subscription file URL",
    "subImport": "Import",
    "subNew": "New",
    "subUsageNote": "Traffic quota is decided by the subscription provider and is not parsed here",
    "subDisplayName": "Subscription name",
    "subImportDone": "Subscription imported and updated",
    "subCreateDone": "Subscription URL saved",
    "subEmpty": "No subscription configured.",
    "ageJustNow": "just now",
    "ageTemplate": "{n} {unit} ago",
    "cardExtMerge": "Global merge overrides",
    "cardExtScript": "Global extension script",
    "extUnsupported": "Not supported by this plugin yet",
    "chipMerge": "Merge",
    "chipScript": "Script",
    "settingsGroupGeneral": "General settings",
    "settingsGroupKernel": "Kernel settings",
    "settingsGroupSubscription": "Subscription settings",
    "settingsGroupAdvanced": "Advanced settings",
    "settingsDiagCard": "Diagnostics",
    "settingsMemory": "Memory usage",
    "settingsMemoryHint": "Updated on page load or refresh",
    "cardProxies": "Proxy groups",
    "cardProxiesHint": "Click a node to switch; test latencies per group"
  }
};
// ------------------------------------------------------------- icons
//
// Every glyph is inline SVG so text never needs a check mark, a cross or
// emoji. Icons are
// described as small element specs to keep the bundle compact and to avoid
// any external asset or font dependency.

function messagesFor(lang) {
  return lang === 'en' ? MESSAGES.en : MESSAGES.zh;
}

// Panel-local translator: the console defaults to Chinese no matter which
// locale the shell binds, and the header toggle switches to the English
// dictionary for the current session.

function makeT(lang) {
  return function (key) {
    var dict = messagesFor(lang);
    var value = dict[key];
    if (typeof value === 'string') return value;
    if (lang !== 'zh' && typeof FRAMEWORK_T === 'function') {
      var bound = FRAMEWORK_T(key);
      if (typeof bound === 'string' && bound !== key) return bound;
    }
    var fallback = MESSAGES.en[key];
    return typeof fallback === 'string' ? fallback : key;
  };
}

function resolveT(props) {
  if (props && typeof props.t === 'function') return props.t;
  return makeT(LANG);
}

function setPanelLang(value) {
  LANG = value === 'en' ? 'en' : 'zh';
}
// ------------------------------------------------------------- helpers

return __exports(["MESSAGES","messagesFor","makeT","resolveT","setPanelLang"]);
  };
  __defs["normalize.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// normalize.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { firstInt, firstString, isObject, nonEmptyString, toInt, toNumberOrNull } = __req("guards.js");
var { timestampMs } = __req("text.js");
function normalizeError(raw) {
  if (isObject(raw)) {
    return {
      code: nonEmptyString(raw.code),
      message: nonEmptyString(raw.message)
    };
  }
  if (typeof raw === 'string' && raw.trim()) return { code: '', message: raw.trim() };
  return null;
}

function normalizeStatus(data) {
  if (!isObject(data)) return null;
  var subscription = isObject(data.subscription) ? data.subscription : {};
  return {
    enabled: data.enabled === true || data.state === 'running' || data.state === 'starting',
    state: nonEmptyString(data.state) || 'unknown',
    mixedPort: firstInt(data.mixedPort, data.mixed_port),
    controllerPort: firstInt(data.controllerPort, data.controller_port),
    mode: nonEmptyString(data.mode),
    externalProxyUrlHost: nonEmptyString(data.externalProxyUrlHost),
    clashMode: nonEmptyString(data.clashMode),
    binaryVersion: nonEmptyString(data.binaryVersion),
    kernelVersion: firstString(data.kernelVersion, data.version),
    subscription: {
      configured: subscription.configured === true || !!nonEmptyString(subscription.host),
      host: nonEmptyString(subscription.host),
      updatedAt: subscription.updatedAt !== undefined ? subscription.updatedAt : null
    },
    policyInstalled: data.policyInstalled === true,
    failMode: nonEmptyString(data.failMode),
    lastError: normalizeError(data.lastError),
    startedAt: toNumberOrNull(data.startedAt),
    uptimeMs: toNumberOrNull(data.uptimeMs),
    autoStart: data.autoStart === true
  };
}

function normalizeSubscription(data) {
  var raw = isObject(data) && isObject(data.subscription) ? data.subscription : data;
  if (!isObject(raw)) return null;
  return {
    configured: raw.configured === true || !!nonEmptyString(raw.host),
    host: nonEmptyString(raw.host),
    updatedAt: raw.updatedAt !== undefined ? raw.updatedAt : null,
    profilePath: nonEmptyString(raw.profilePath)
  };
}

function normalizeConfig(data) {
  var raw = isObject(data) && isObject(data.config) ? data.config : data;
  if (!isObject(raw)) return null;
  var extra = Array.isArray(raw.noProxyExtra) ? raw.noProxyExtra : [];
  return {
    mode: nonEmptyString(raw.mode) || 'mihomo',
    externalProxyUrl: nonEmptyString(raw.externalProxyUrl),
    externalProxyUrlConfigured: raw.externalProxyUrlConfigured === true || !!nonEmptyString(raw.externalProxyUrl),
    profilePath: nonEmptyString(raw.profilePath),
    subscriptionUrlConfigured: raw.subscriptionUrlConfigured === true,
    subscriptionUserAgent: nonEmptyString(raw.subscriptionUserAgent),
    mixedPort: firstInt(raw.mixedPort) !== null ? firstInt(raw.mixedPort) : 0,
    clashMode: nonEmptyString(raw.clashMode) || 'rule',
    autoStart: raw.autoStart === true,
    failMode: raw.failMode === 'closed' ? 'closed' : 'open',
    noProxyExtra: extra.map(function (item) { return String(item).trim(); }).filter(Boolean),
    binaryVersion: nonEmptyString(raw.binaryVersion),
    logLevel: nonEmptyString(raw.logLevel) || 'info',
    healthIntervalMs: firstInt(raw.healthIntervalMs) !== null ? firstInt(raw.healthIntervalMs) : 0,
    autoUpdateProfileHours: firstInt(raw.autoUpdateProfileHours) !== null ? firstInt(raw.autoUpdateProfileHours) : 0,
    testUrl: nonEmptyString(raw.testUrl),
    editableFields: Array.isArray(raw.editableFields) ? raw.editableFields.map(function (item) { return String(item); }) : [],
    dataDir: nonEmptyString(raw.dataDir),
    runtimeConfigPath: nonEmptyString(raw.runtimeConfigPath)
  };
}

var FLAG_KEYS = ['udp', 'xudp', 'tfo', 'mptcp', 'smux'];

function memberOf(node, registry) {
  var nodeName = '';
  if (typeof node === 'string') nodeName = node;
  else if (isObject(node)) nodeName = nonEmptyString(node.name);
  if (!nodeName) return null;
  var known = isObject(registry[nodeName]) ? registry[nodeName] : null;
  var delay = null;
  if (isObject(node) && typeof node.delay === 'number' && isFinite(node.delay)) delay = node.delay;
  if (delay === null && known && typeof known.delay === 'number' && isFinite(known.delay)) delay = known.delay;
  var type = isObject(node) ? nonEmptyString(node.type) : '';
  if (!type && known) type = nonEmptyString(known.type);
  var member = { name: nodeName, type: type, delay: delay };
  FLAG_KEYS.forEach(function (flag) {
    var value = isObject(node) && typeof node[flag] === 'boolean' ? node[flag] : (known ? known[flag] === true : false);
    if (value) member[flag] = true;
  });
  return member;
}
function normalizeProxies(data) {
  var groups = [];
  if (!isObject(data)) return { groups: groups };
  var registry = isObject(data.nodes) ? data.nodes : {};
  var source = Array.isArray(data.groups) ? data.groups : [];
  source.forEach(function (raw) {
    if (!isObject(raw)) return;
    var name = nonEmptyString(raw.name);
    if (!name) return;
    var list = Array.isArray(raw.all) ? raw.all : (Array.isArray(raw.nodes) ? raw.nodes : []);
    var nodes = [];
    list.forEach(function (node) {
      var member = memberOf(node, registry);
      if (member) nodes.push(member);
    });
    groups.push({
      name: name,
      type: nonEmptyString(raw.type),
      now: nonEmptyString(raw.now),
      icon: nonEmptyString(raw.icon),
      nodes: nodes
    });
  });
  return { groups: groups };
}

function normalizeRules(data, status) {
  var rules = [];
  var source = isObject(data) && Array.isArray(data.rules) ? data.rules : [];
  source.forEach(function (raw, index) {
    if (!isObject(raw)) return;
    var extra = isObject(raw.extra) ? raw.extra : {};
    rules.push({
      index: firstInt(raw.index) !== null ? firstInt(raw.index) : index + 1,
      type: nonEmptyString(raw.type),
      payload: raw.payload != null ? String(raw.payload) : '',
      proxy: firstString(raw.proxy, raw.target, raw.policy),
      size: firstInt(raw.size),
      disabled: extra.disabled === true,
      hitCount: firstInt(extra.hitCount, extra.hits),
      hitAt: extra.hitAt !== undefined ? extra.hitAt : null,
      missCount: firstInt(extra.missCount),
      missAt: extra.missAt !== undefined ? extra.missAt : null
    });
  });
  var mode = '';
  if (isObject(data)) mode = firstString(data.mode, data.clashMode);
  if (!mode && status) mode = status.clashMode;
  mode = mode.toLowerCase();
  if (mode !== 'rule' && mode !== 'global' && mode !== 'direct') mode = '';
  return { mode: mode, rules: rules };
}

// POST /proxies/delay returns { ok, data: { results: [{ name, delay, error? }] } }.

function normalizeDelays(data) {
  var delays = {};
  if (!isObject(data)) return delays;
  var results = Array.isArray(data.results) ? data.results : [];
  results.forEach(function (entry) {
    if (!isObject(entry)) return;
    var name = firstString(entry.name, entry.node);
    if (!name) return;
    var delay = null;
    if (typeof entry.delay === 'number' && isFinite(entry.delay)) delay = entry.delay;
    else if (entry.error) delay = -1;
    delays[name] = delay;
  });
  if (Array.isArray(data.delays)) {
    data.delays.forEach(function (entry) {
      if (!isObject(entry)) return;
      var name = firstString(entry.name, entry.node);
      if (name) delays[name] = toNumberOrNull(entry.delay);
    });
  }
  return delays;
}

function normalizeTestResult(data) {
  if (!isObject(data)) return { ok: null, status: null, ms: null, url: '' };
  var status = firstInt(data.status, data.statusCode);
  var ok = null;
  if (data.ok === true) ok = true;
  else if (data.ok === false) ok = false;
  else if (status !== null) ok = status >= 200 && status < 400;
  return {
    ok: ok,
    status: status,
    ms: firstInt(data.ms, data.durationMs, data.elapsedMs),
    url: nonEmptyString(data.url)
  };
}

function normalizeDiagnose(data) {
  if (!isObject(data)) return null;
  var checks = [];
  var source = Array.isArray(data.checks) ? data.checks : [];
  source.forEach(function (raw) {
    if (!isObject(raw)) return;
    checks.push({
      name: nonEmptyString(raw.name) || 'check',
      ok: raw.ok === true,
      detail: nonEmptyString(raw.detail)
    });
  });
  return {
    generatedAt: data.generatedAt !== undefined ? data.generatedAt : null,
    state: nonEmptyString(data.state),
    mode: nonEmptyString(data.mode),
    checks: checks,
    lastError: normalizeError(data.lastError),
    logs: Array.isArray(data.logs) ? data.logs.map(function (item) { return String(item); }) : [],
    logEntries: Array.isArray(data.logEntries) ? data.logEntries.filter(isObject).map(function (entry) {
      return {
        time: String(entry.time || ''),
        level: String(entry.level || ''),
        scope: String(entry.scope || ''),
        message: String(entry.message || '')
      };
    }) : []
  };
}

function normalizeLogs(data) {
  if (!isObject(data)) return { lines: [], count: 0 };
  var lines = Array.isArray(data.lines) ? data.lines.map(function (item) { return String(item == null ? '' : item); }) : [];
  return { lines: lines, count: toInt(data.count) !== null ? toInt(data.count) : lines.length };
}

function statusIsOn(status) {
  return !!status && (status.state === 'running' || status.state === 'starting');
}

function stateLabelKey(state) {
  if (state === 'running') return 'stateRunning';
  if (state === 'starting') return 'stateStarting';
  if (state === 'stopping') return 'stateStopping';
  if (state === 'stopped') return 'stateStopped';
  if (state === 'unconfigured') return 'stateUnconfigured';
  if (state === 'error') return 'stateError';
  if (state === 'failed') return 'stateFailed';
  return 'stateUnknown';
}

function stateTone(state) {
  if (state === 'running') return 'success';
  if (state === 'starting' || state === 'stopping') return 'warn';
  if (state === 'error') return 'error';
  return 'muted';
}

function checkLabelKey(name) {
  var map = {
    binary: 'checkBinary',
    'runtime-config': 'checkRuntimeConfig',
    'proxy-policy': 'checkProxyPolicy',
    kernel: 'checkKernel',
    controller: 'checkController',
    subscription: 'checkSubscription'
  };
  return map[name] || '';
}


// ------------------------------------------------------------- label sanitation
//
// Node / group / subscription names come from the provider and commonly embed
// regional-indicator flag emoji, which render as tofu boxes in this browser.
// sanitizeLabel() turns a flag pair into a plain 2-letter code that is drawn
// with a small monospace chip, and strips every remaining pictograph. The
// original string is kept for API calls and DOM hooks; only display text and
// title attributes go through this helper.

function normalizeTraffic(data) {
  if (!isObject(data)) {
    return { up: 0, down: 0, upTotal: 0, downTotal: 0, memoryBytes: null, memoryLimitBytes: null };
  }
  return {
    up: toNumberOrNull(data.up) || 0,
    down: toNumberOrNull(data.down) || 0,
    upTotal: toNumberOrNull(data.upTotal) || 0,
    downTotal: toNumberOrNull(data.downTotal) || 0,
    memoryBytes: toNumberOrNull(data.memoryBytes),
    memoryLimitBytes: toNumberOrNull(data.memoryLimitBytes)
  };
}

function destinationText(entry) {
  var host = nonEmptyString(entry.host);
  if (host) return host;
  var ip = nonEmptyString(entry.destinationIP);
  var port = firstInt(entry.destinationPort);
  if (!ip) return '';
  return port !== null ? ip + ':' + port : ip;
}

function normalizeConnections(data) {
  var raw = isObject(data) ? data : {};
  var list = Array.isArray(raw.connections) ? raw.connections : [];
  var connections = [];
  for (var index = 0; index < list.length; index += 1) {
    var entry = list[index];
    if (!isObject(entry)) continue;
    var id = firstString(entry.id, entry.ID);
    if (!id) continue;
    var chains = [];
    if (Array.isArray(entry.chains)) {
      for (var c = 0; c < entry.chains.length; c += 1) {
        var chain = nonEmptyString(entry.chains[c]);
        if (chain) chains.push(chain);
      }
    }
    connections.push({
      id: id,
      host: destinationText(entry),
      destinationIP: nonEmptyString(entry.destinationIP),
      destinationPort: firstInt(entry.destinationPort),
      sourceIP: nonEmptyString(entry.sourceIP),
      sourcePort: firstInt(entry.sourcePort),
      network: nonEmptyString(entry.network),
      type: nonEmptyString(entry.type),
      processPath: nonEmptyString(entry.processPath),
      rule: nonEmptyString(entry.rule),
      rulePayload: entry.rulePayload === null || entry.rulePayload === undefined ? '' : String(entry.rulePayload),
      chains: chains,
      upload: toNumberOrNull(entry.upload) || 0,
      download: toNumberOrNull(entry.download) || 0,
      upSpeed: toNumberOrNull(entry.upSpeed),
      downSpeed: toNumberOrNull(entry.downSpeed),
      start: entry.start === undefined ? null : entry.start,
      startMs: timestampMs(entry.start)
    });
  }
  return {
    uploadTotal: toNumberOrNull(raw.uploadTotal) || 0,
    downloadTotal: toNumberOrNull(raw.downloadTotal) || 0,
    memoryBytes: toNumberOrNull(raw.memoryBytes),
    connections: connections
  };
}

// ------------------------------------------------------------- proxy helpers

return __exports(["normalizeError","normalizeStatus","normalizeSubscription","normalizeConfig","normalizeProxies","normalizeRules","normalizeDelays","normalizeTestResult","normalizeDiagnose","normalizeLogs","statusIsOn","stateLabelKey","stateTone","checkLabelKey","normalizeTraffic","destinationText","normalizeConnections"]);
  };
  __defs["panel.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// panel.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { TrafficWidget } = __req("charts.js");
var { LANG, NAV_ITEMS, PAGE_META } = __req("core.js");
var { detectHostZoom, ensureStyles } = __req("css.js");
var { NavIcon, VergeBrandIcon } = __req("glyphs.js");
var { CLASH_DOCS, PROJECT_REPO, TELEGRAM_CHANNEL, openExternal } = __req("lib/open-external.js");
var { cx, useNarrow, useNotice, useStatusPolling, useTraffic } = __req("hooks.js");
var { makeT, setPanelLang } = __req("messages.js");
var { apiGet } = __req("transport.js");
var { normalizeError, normalizeStatus, stateLabelKey } = __req("normalize.js");
var { Button, CardError, Notice } = __req("primitives.js");
var { createElement, useCallback, useEffect, useRef, useState } = __req("react.js");
var { ConnectionsPage } = __req("tabs/connections.js");
var { HomePage } = __req("tabs/home.js");
var { LogsPage } = __req("tabs/logs.js");
var { ProfileLibraryPage } = __req("tabs/profile-library.js");
var { UnlockPage } = __req("tabs/unlock.js");
var { ProxiesPage } = __req("tabs/proxies.js");
var { RulesPage } = __req("tabs/rules.js");
var { SettingsPage } = __req("tabs/settings.js");
var { TestPage } = __req("tabs/test.js");
function ClashProxyPage(props) {
  var [page, setPage] = useState(props.initialPage || 'home');
  var [startPageApplied, setStartPageApplied] = useState(false);
  useEffect(function () {
    if (startPageApplied || props.initialPage) return;
    setStartPageApplied(true);
    apiGet('/config').then(function (result) {
      var wanted = result && result.ok && result.data ? String(result.data.startPage || '') : '';
      if (wanted && NAV_ITEMS.some(function (item) { return item.id === wanted; })) setPage(wanted);
    }).catch(function () {});
  }, [startPageApplied]);

  var [railPinned, setRailPinned] = useState(false);
  var [accent, setAccent] = useState('');
  var [lang, setLang] = useState(LANG);
  var [theme, setTheme] = useState(function () {
    try {
      var stored = localStorage.getItem('clash-proxy-theme');
      return stored === 'light' || stored === 'dark' ? stored : 'system';
    }
    catch (error) { return 'system'; }
  });

  function changeTheme(value) {
    setTheme(value);
    try { localStorage.setItem('clash-proxy-theme', value); } catch (error) {}
    saveAppearance({ theme: value === 'system' ? 'auto' : value });
  }
  var [status, setStatus] = useState(null);
  var [statusError, setStatusError] = useState(null);
  var [refreshToken, setRefreshToken] = useState(0);
  var [dirty, setDirty] = useState(false);
  var saveRef = useRef(null);
  var [notice, showNotice, clearNotice] = useNotice();
  var { samples: trafficSamples, traffic } = useTraffic();
  var narrow = useNarrow() || railPinned;
  var t = makeT(lang);

  // The host page may apply a CSS zoom (DSH's UI scale) above the panel.
  // Cancel it so one design pixel maps to one CSS pixel, matching the
  // standalone Clash Verge Rev layout.
  var panelRef = useRef(null);

  var loadStatus = useCallback(function () {
    apiGet('/status').then(function (result) {
      if (result && result.ok) {
        setStatus(normalizeStatus(result.data));
        setStatusError(null);
      } else {
        setStatusError(normalizeError(result && result.error));
      }
    });
  }, []);

  useEffect(function () {
    var el = panelRef.current;
    if (el) {
      var timers = [];
      var cancelHostZoom = function () {
        var hostZoom = detectHostZoom(el.parentElement);
        var next = hostZoom === 1 ? '' : String(1 / hostZoom);
        if (el.style.zoom !== next) el.style.zoom = next;
      };
      // The host sets its UI scale during boot, which can land after this
      // effect; retry a few times so the compensation is deterministic.
      [0, 60, 200, 600, 1500].forEach(function (delay) {
        timers.push(setTimeout(cancelHostZoom, delay));
      });
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(cancelHostZoom);
      if (el._clashZoomCleanup) el._clashZoomCleanup();
      el._clashZoomCleanup = function () { timers.forEach(clearTimeout); };
    }
    ensureStyles();
    if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
    loadStatus();
    return undefined;
  }, [loadStatus]);

  useStatusPolling(loadStatus);

  useEffect(function () {
    setDirty(false);
    saveRef.current = null;
  }, [page]);

  useEffect(function () {
    setPanelLang(lang);
  }, [lang]);

  useEffect(function () {
    apiGet('/config').then(function (result) {
      if (!result || !result.ok || !result.data) return;
      var config = result.data;
      setRailPinned(!!config.railCollapsed);
      if (typeof config.accentColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(config.accentColor)) setAccent(config.accentColor);
      if (config.language === 'zh' || config.language === 'en') setLang(config.language);
      if (config.theme === 'light' || config.theme === 'dark') setTheme(config.theme);
      else if (config.theme === 'auto') setTheme('system');
    }).catch(function () {});
  }, []);

  function refresh() {
    setRefreshToken(function (value) { return value + 1; });
    loadStatus();
  }

  function registerSave(fn) {
    saveRef.current = fn;
  }

  function saveConfig() {
    if (typeof saveRef.current === 'function') saveRef.current();
  }

  function changePage(next) {
    if (next === page) return;
    setPage(next);
  }

  function saveAppearance(patch) {
    apiPost('/config', patch).then(function () {}).catch(function () {});
  }
  function changeLang(next) {
    if (next === lang) return;
    setLang(next);
    setPanelLang(next);
    saveAppearance({ language: next });
  }

  var stateText = status ? t(stateLabelKey(status.state)) : t('stateUnknown');
  var meta = PAGE_META[page] || PAGE_META.home;
  var [ruleQuery, setRuleQuery] = useState('');
  function focusRules(value) {
    setRuleQuery(value || '');
    setPage('rules');
  }
  var pageProps = {
    t: t,
    status: status,
    statusError: statusError,
    refresh: refresh,
    refreshToken: refreshToken,
    refreshStatus: loadStatus,
    onDirtyChange: setDirty,
    registerSave: registerSave,
    notice: showNotice,
    ruleQuery: ruleQuery,
    focusRules: focusRules,
    narrow: narrow,
    traffic: traffic,
    trafficSamples: trafficSamples,
    navigate: changePage,
    lang: lang,
    changeLang: changeLang,
    theme: theme,
    changeTheme: changeTheme
  };
  var pageNode;
  if (page === 'proxies') pageNode = createElement(ProxiesPage, pageProps);
  else if (page === 'subscription') pageNode = createElement(ProfileLibraryPage, pageProps);
  else if (page === 'connections') pageNode = createElement(ConnectionsPage, pageProps);
  else if (page === 'rules') pageNode = createElement(RulesPage, pageProps);
  else if (page === 'logs') pageNode = createElement(LogsPage, pageProps);
  else if (page === 'test') pageNode = createElement(TestPage, pageProps);
  else if (page === 'settings') pageNode = createElement(SettingsPage, pageProps);
  else if (page === 'unlock') pageNode = createElement(UnlockPage, pageProps);
  else pageNode = createElement(HomePage, pageProps);

  var pageLinks = [
    createElement(Button, { key: 'docs', iconOnly: true, icon: 'help', label: t('openDocs'), onClick: function () { openExternal(CLASH_DOCS); } }),
    createElement(Button, { key: 'telegram', iconOnly: true, icon: 'telegram', label: t('openTelegram'), onClick: function () { openExternal(TELEGRAM_CHANNEL); } }),
    createElement(Button, { key: 'github', iconOnly: true, icon: 'github', label: t('openRepo'), onClick: function () { openExternal(PROJECT_REPO); } })
  ];
  var accentStyle = accent ? { '--clash-primary': accent, '--clash-primary-fill': accent, '--clash-primary-hover': accent, '--clash-ring': accent } : null;
  return createElement('div', { className: 'clash-proxy-panel', lang: lang, 'data-clash-theme': theme, ref: panelRef, style: accentStyle },
    createElement('aside', {
      className: cx('clash-proxy-rail', narrow ? 'is-narrow' : null),
      'data-clash-rail': '1'
    },
      createElement('div', {
        className: cx('clash-proxy-brand', narrow ? 'is-narrow' : null),
        'data-clash-status': status ? (status.state || 'unknown') : 'unknown',
        title: stateText
      },
        createElement('div', { className: 'clash-proxy-brand-glyph' },
          createElement(VergeBrandIcon)
        ),
        createElement('span', { className: 'clash-proxy-brand-name' }, t('brandName'))
      ),
      createElement('nav', { className: 'clash-proxy-nav', 'aria-label': t('panelLabel') },
        NAV_ITEMS.map(function (item) {
          var active = item.id === page;
          return createElement('button', {
            key: item.id,
            type: 'button',
            className: cx('clash-proxy-nav-item', active ? 'is-active' : null, narrow ? 'is-narrow' : null),
            'data-clash-page': item.id,
            'aria-current': active ? 'page' : undefined,
            title: t(item.labelKey),
            onClick: function () { changePage(item.id); }
          },
            createElement('span', { className: 'clash-proxy-nav-icon' },
              createElement(NavIcon, { name: item.icon, size: 24 })
            ),
            createElement('span', { className: 'clash-proxy-nav-label' }, t(item.labelKey))
          );
        })
      ),
      createElement(TrafficWidget, {
        t: t,
        traffic: traffic,
        samples: trafficSamples,
        narrow: narrow
      }),
      createElement('div', { className: cx('clash-proxy-rail-foot', narrow ? 'is-narrow' : null) },
        createElement('div', { className: 'clash-proxy-rail-foot-row' },
          createElement('span', null, status ? (status.binaryVersion || '—') : '—'),
          createElement('span', null, status ? stateText : '')
        ),
        createElement('div', { className: 'clash-proxy-rail-foot-row' },
          createElement('span', null, t('fieldMixedPort')),
          createElement('span', null, status && status.mixedPort ? String(status.mixedPort) : t('noneDash'))
        )
      )
    ),
    createElement('main', { className: 'clash-proxy-main' },
      createElement('header', { className: 'clash-proxy-header' },
        createElement('div', { className: 'clash-proxy-header-text' },
          createElement('h1', { className: 'clash-proxy-header-title' }, t(meta.titleKey)),
          createElement('div', { className: 'clash-proxy-header-sub' }, t(meta.subtitleKey))
        ),
        createElement('div', { className: 'clash-proxy-header-actions' },
          dirty ? createElement(Button, {
            variant: 'primary',
            small: true,
            icon: 'check',
            label: t('save'),
            onClick: saveConfig
          }) : null,
          page === 'settings' ? pageLinks : null,
          page === 'home' ? [
            createElement(Button, { key: 'help', iconOnly: true, icon: 'help', label: t('titleTest'), onClick: function () { changePage('test'); } }),
            createElement(Button, { key: 'feedback', iconOnly: true, icon: 'telegram', label: t('titleLogs'), onClick: function () { changePage('logs'); } }),
            createElement(Button, { key: 'github', iconOnly: true, icon: 'github', label: t('titleSettings'), onClick: function () { changePage('settings'); } })
          ] : null
        )
      ),
      createElement('div', { className: 'clash-proxy-scroll' },
        createElement('div', {
          className: 'clash-proxy-content',
          'data-clash-tab-content': page
        },
          createElement(Notice, {
            notice: notice,
            dismissLabel: t('dismiss'),
            onDismiss: clearNotice
          }),
          page !== 'settings' ? createElement(CardError, {
            t: t,
            error: statusError,
            onDismiss: function () { setStatusError(null); }
          }) : null,
          pageNode
        )
      )
    )
  );
}

// ------------------------------------------------------------- home page

return __exports(["ClashProxyPage"]);
  };
  __defs["primitives.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// primitives.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { Glyph } = __req("glyphs.js");
var { cx } = __req("hooks.js");
var { createElement } = __req("react.js");
var { delayText, delayTone, formatDelayClass, sanitizeLabel } = __req("text.js");
function LabelText(props) {
  var sanitized = sanitizeLabel(props.value);
  var title = props.title === false ? null : (props.title || sanitized.plain || null);
  var parts = sanitized.parts.map(function (part, index) {
    if (part.kind === 'code') {
      return createElement('span', { key: 'c' + index, className: 'clash-proxy-country' }, part.value);
    }
    return createElement('span', { key: 't' + index, className: 'clash-proxy-label-text' }, part.value);
  });
  if (!parts.length && sanitized.plain) parts = [createElement('span', { key: 't0' }, sanitized.plain)];
  return createElement('span', {
    className: cx('clash-proxy-label', props.wrap ? 'is-wrap' : null, props.className),
    title: title
  }, parts);
}

function Card(props) {
  var title = props.title;
  var head = null;
  if (title || props.subtitle || props.actions) {
    head = createElement('div', { className: 'clash-proxy-card-head' },
      createElement('div', { className: 'clash-proxy-card-heading' },
        title ? createElement('h3', { className: 'clash-proxy-card-title' },
          props.icon ? createElement(Glyph, { name: props.icon, size: 14 }) : null,
          typeof title === 'string' ? createElement(LabelText, { value: title }) : title
        ) : null,
        props.subtitle ? createElement('div', { className: 'clash-proxy-card-subtitle' },
      typeof props.subtitle === 'string' ? createElement(LabelText, { value: props.subtitle }) : props.subtitle) : null
      ),
      props.actions ? createElement('div', { className: 'clash-proxy-card-actions' }, props.actions) : null
    );
  }
  return createElement('section', {
    className: cx('clash-proxy-card', props.className, props.muted ? 'is-muted' : null),
    'data-clash-card': '1',
    'data-clash-group': props.group === undefined ? undefined : props.group
  }, head, createElement('div', {
    className: cx('clash-proxy-card-body', props.flush ? 'is-flush' : null, props.tight ? 'is-tight' : null)
  }, props.children));
}

function Row(props) {
  var settings = props.settings === true;
  return createElement('div', {
    className: cx(settings ? 'clash-proxy-settings-row' : 'clash-proxy-row', !settings && props.stack ? 'is-stack' : null, props.className)
  },
    props.label === undefined ? null : createElement('div', { className: settings ? 'clash-proxy-settings-label' : 'clash-proxy-row-label' },
      typeof props.label === 'string' ? createElement(LabelText, { value: props.label, title: false }) : props.label,
      props.hint ? createElement('span', { className: settings ? 'clash-proxy-settings-hint' : 'clash-proxy-row-hint' }, props.hint) : null
    ),
    createElement('div', {
      className: cx(settings ? 'clash-proxy-settings-control' : 'clash-proxy-row-control',
        settings ? (props.grow ? 'is-wide' : null) : (props.grow ? 'is-grow' : null))
    }, props.control)
  );
}

function KV(props) {
  return createElement('div', { className: cx('clash-proxy-kv', props.className), title: typeof props.kvTitle === 'string' && props.kvTitle ? props.kvTitle : undefined },
    createElement('span', { className: 'clash-proxy-kv-key' }, props.k),
    createElement('span', { className: cx('clash-proxy-kv-value', props.mono ? 'clash-proxy-mono' : null) },
      props.mono && typeof props.v === 'string' ? props.v : kValue(props.v))
  );
}

function kValue(value) {
  if (typeof value === 'string') return createElement(LabelText, { value: value, wrap: true, title: false });
  return value === undefined || value === null ? '' : value;
}

function Segmented(props) {
  var options = props.options || [];
  return createElement('div', {
    className: cx('clash-proxy-segmented', props.small ? 'is-small' : null, props.block ? 'is-block' : null, props.className),
    role: 'group',
    'aria-label': props.ariaLabel
  }, options.map(function (option) {
    var active = option.value === props.value;
    return createElement('button', {
      key: String(option.value),
      type: 'button',
      className: cx('clash-proxy-segment', active ? 'is-active' : null),
      'aria-pressed': active ? 'true' : 'false',
      disabled: props.disabled || option.disabled ? true : undefined,
      onClick: props.disabled ? undefined : function () { if (props.onChange) props.onChange(option.value); }
    }, option.icon ? createElement(Glyph, { name: option.icon, size: 20 }) : null, option.label);
  }));
}

function dataAttributes(props) {
  var extra = {};
  for (var key in props) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
    if (key.indexOf('data-') === 0) extra[key] = props[key];
  }
  return extra;
}

function Button(props) {
  var variant = props.variant || 'default';
  return createElement('button', Object.assign({
    type: 'button',
    className: cx('clash-proxy-btn',
      variant === 'primary' ? 'is-primary' : null,
      variant === 'danger' ? 'is-danger' : null,
      variant === 'ghost' ? 'is-ghost' : null,
      props.small ? 'is-small' : null,
      props.iconOnly ? 'is-icon' : null,
      props.wide ? 'is-wide' : null,
      props.busy ? 'is-busy' : null,
      props.className),
    disabled: props.disabled || props.busy ? true : undefined,
    'aria-label': props.ariaLabel || (props.iconOnly ? props.label : undefined),
    title: props.title,
    'data-clash-busy': props.busy ? 'true' : undefined,
    onClick: props.disabled || props.busy ? undefined : props.onClick
  }, dataAttributes(props)),
    props.icon ? createElement(Glyph, { name: props.icon, size: props.small ? 11 : 13 }) : null,
    props.iconOnly ? null : (props.label === undefined ? null : props.label)
  );
}

function Switch(props) {
  return createElement('button', {
    type: 'button',
    role: 'switch',
    className: cx('clash-proxy-switch', props.checked ? 'is-on' : null, props.className),
    'aria-checked': props.checked ? 'true' : 'false',
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    onClick: props.disabled ? undefined : function () { if (props.onChange) props.onChange(!props.checked); }
  }, createElement('span', { className: 'clash-proxy-switch-knob' }));
}

function Input(props) {
  return createElement('input', {
    className: cx('clash-proxy-input', props.mono ? 'is-mono' : null, props.compact ? 'is-compact' : null, props.className),
    type: props.type || 'text',
    value: props.value === undefined || props.value === null ? '' : props.value,
    placeholder: props.placeholder,
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    maxLength: props.maxLength,
    onChange: props.onChange,
    onKeyDown: props.onKeyDown,
    spellCheck: false,
    autoComplete: 'off'
  });
}

function Textarea(props) {
  return createElement('textarea', {
    className: cx('clash-proxy-textarea', props.className),
    value: props.value === undefined || props.value === null ? '' : props.value,
    placeholder: props.placeholder,
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    onChange: props.onChange,
    spellCheck: false
  });
}

function Select(props) {
  var options = props.options || [];
  return createElement('div', { className: cx('clash-proxy-select-wrap', props.className) },
    createElement('select', {
      className: 'clash-proxy-select',
      value: props.value,
      'aria-label': props.ariaLabel,
      disabled: props.disabled ? true : undefined,
      onChange: props.onChange
    }, options.map(function (option) {
      return createElement('option', { key: String(option.value), value: option.value }, option.label);
    })),
    createElement(Glyph, { name: 'chevronDown', size: 11 })
  );
}

function StatusDot(props) {
  return createElement('span', {
    className: cx('clash-proxy-status-dot', props.tone ? 'is-' + props.tone : null, props.className),
    title: props.title,
    'aria-hidden': 'true'
  });
}

function Chip(props) {
  return createElement('span', {
    className: cx('clash-proxy-chip', props.tone ? 'is-' + props.tone : null, props.className),
    title: props.title
  }, props.label);
}

function DelayPill(props) {
  var t = props.t;
  var tone = delayTone(props.delay);
  var className = tone === 'untested' ? 'is-untested' : formatDelayClass(props.delay);
  var text = props.short && tone === 'error' ? t('nodeTimeout') : delayText(t, props.delay);
  return createElement('span', {
    className: cx('clash-proxy-delay', className, props.className),
    title: tone === 'untested' ? t('nodeUntested') : text,
    'data-clash-delay': props.delay === null || props.delay === undefined || Number(props.delay) <= 0
      ? '-1'
      : String(Math.round(Number(props.delay)))
  }, text);
}

function MonoPath(props) {
  return createElement('span', { className: 'clash-proxy-mono' }, props.text);
}

function Loading(props) {
  return createElement('div', { className: 'clash-proxy-loading' },
    createElement('span', { className: 'clash-proxy-spinner', 'aria-hidden': 'true' }),
    createElement('span', null, props.text || props.label || (typeof props.t === 'function' ? props.t('loading') : ''))
  );
}

function EmptyState(props) {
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
}

function Banner(props) {
  var tone = props.tone || 'info';
  return createElement('div', { className: cx('clash-proxy-banner', tone === 'info' ? null : 'is-' + tone) },
    props.icon ? createElement(Glyph, { name: props.icon, size: 14 }) : null,
    createElement('div', { className: 'clash-proxy-banner-body' },
      createElement('div', { className: 'clash-proxy-banner-title' }, props.title,
        props.code ? createElement('span', { className: 'clash-proxy-banner-code' }, props.code) : null),
      props.message ? createElement('div', { className: 'clash-proxy-banner-msg' }, props.message) : null
    ),
    props.onDismiss ? createElement('span', { className: 'clash-proxy-banner-dismiss' },
      createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: props.dismissLabel, onClick: props.onDismiss })
    ) : null
  );
}

function CardError(props) {
  if (!props.error) return null;
  var t = props.t;
  return createElement(Banner, {
    tone: 'error',
    title: t('errorTitle'),
    code: props.error.code,
    message: props.error.message,
    dismissLabel: t('dismiss'),
    onDismiss: props.onDismiss
  });
}

function Notice(props) {
  if (!props.notice) return null;
  return createElement('div', { className: 'clash-proxy-notice' },
    createElement('span', { className: 'clash-proxy-notice-text' }, props.notice.text),
    createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: props.dismissLabel, onClick: props.onDismiss })
  );
}

// ------------------------------------------------------------- traffic widget

return __exports(["LabelText","Card","Row","KV","kValue","Segmented","Button","Switch","Input","Textarea","Select","StatusDot","Chip","DelayPill","MonoPath","Loading","EmptyState","Banner","CardError","Notice"]);
  };
  __defs["react.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// react.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var React = __req("react");
let createElement = React.createElement;

let Fragment = React.Fragment || 'fragment';

let useState = React.useState;

let useEffect = React.useEffect;

let useMemo = React.useMemo;

let useRef = React.useRef;

let useCallback = React.useCallback;

let useLayoutEffect = React.useLayoutEffect || React.useEffect;

// ------------------------------------------------------------- small utils

return __exports(["createElement","Fragment","useState","useEffect","useMemo","useRef","useCallback","useLayoutEffect"]);
  };
  __defs["tabs/connections.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/connections.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { CONNECTIONS_POLL_MS } = __req("core.js");
var { Glyph } = __req("glyphs.js");
var { cx, useInterval, useNowStamp, useResource } = __req("hooks.js");
var { destinationText, normalizeConnections, normalizeError } = __req("normalize.js");
var { Button, Card, CardError, Input, LabelText, Segmented } = __req("primitives.js");
var { Fragment, createElement, useCallback, useEffect, useRef, useState } = __req("react.js");
var { formatBytes, formatDuration, plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");
var { orderConnections } = __req("lib/ordering.js");
var { compileMatcher } = __req("lib/filter.js");
var { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } = __req("lib/conn-view.js");
var { closedSummary, trackClosed } = __req("lib/conn-history.js");
var { exportCsv } = __req("lib/download.js");
var { CONN_COLUMNS, defaultVisibility, isVisible, moveColumn, readOrder, readVisibility, resetColumns, toggleColumn, visibleColumns, writeColumns } = __req("lib/conn-columns.js");
function connectionChainText(entry) {
  var chains = entry && entry.chains ? entry.chains : [];
  if (!chains.length) return '';
  var labels = [];
  for (var i = 0; i < chains.length; i += 1) labels.push(plainLabel(chains[i]));
  return labels.join(' \u203A ');
}

function ConnectionsPage(props) {
  var t = props.t;
  var [flags, setFlags] = useState({});
  var [query, setQuery] = useState('');
  var [netFilter, setNetFilter] = useState('all');
  var [orderKey, setOrderKey] = useState('default');
  var [connTab, setConnTab] = useState('active');
  var [closedList, setClosedList] = useState([]);
  var activeRef = useRef([]);
  var closedRef = useRef([]);
  var [selectedId, setSelectedId] = useState(null);
  var [checked, setChecked] = useState({});
  var [layout, setLayout] = useState('table');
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
  }, []);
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
  }
  var [closingBatch, setClosingBatch] = useState(false);
  var [clearing, setClearing] = useState(false);
  var [closingId, setClosingId] = useState(null);
  var [actionError, setActionError] = useState(null);
  var nowMs = useNowStamp(1000);

  var resource = useResource(useCallback(function () {
    return apiGet('/connections');
  }, [props.refreshToken]), [props.refreshToken]);

  useInterval(function () {
    if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
    resource.reload();
  }, CONNECTIONS_POLL_MS);

  var payload = normalizeConnections(resource.data);
  var connections = payload.connections || [];
  useEffect(function () {
    if (!resource.data) return undefined;
    var tracked = trackClosed(activeRef.current, connections, closedRef.current);
    activeRef.current = connections;
    closedRef.current = tracked.closed;
    var next = tracked.closed;
    setClosedList(function (previous) { return (previous.length === next.length && previous.every(function (entry, index) { return entry.id === next[index].id; })) ? previous : next; });
  }, [resource.data]);
  var needle = query.trim();
  var matches = filterMatcher(query, flags);
  var visible = needle ? connections.filter(function (entry) {
    return matches(entry.host) ||
      matches(entry.destinationIP) ||
      matches(entry.rule) ||
      matches(entry.rulePayload) ||
      matches(entry.processPath) ||
      matches(entry.chains.join(' '));
  }) : connections;

  if (connTab === 'closed') {
    var closedVisible = needle ? closedList.filter(function (entry) {
      return matches(entry.host) || matches(entry.destinationIP) || matches(entry.rule) || matches(entry.rulePayload) || matches(entry.chains.join(' '));
    }) : closedList;
    visible = orderConnections(closedVisible, netFilter, orderKey);
  } else {
    visible = orderConnections(visible, netFilter, orderKey);
  }

  var [confirmCloseAll, setConfirmCloseAll] = useState(false);
  function closeAll() {
    if (clearing) return;
    if (!confirmCloseAll) { setConfirmCloseAll(true); return; }
    setConfirmCloseAll(false);
    setClearing(true);
    setActionError(null);
    apiPost('/connections/close', {}).then(function (result) {
      setClearing(false);
      if (result && result.ok) {
        setSelectedId(null);
        props.notice('success', t('connClosedAll'));
        resource.reload();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  var checkedIds = Object.keys(checked).filter(function (id) { return checked[id]; });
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
  function closeOne(id, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    if (!id || closingId) return;
    setClosingId(id);
    setActionError(null);
    apiPost('/connections/close', { id: id }).then(function (result) {
      setClosingId(null);
      if (result && result.ok) {
        setSelectedId(null);
        props.notice('success', t('connCloseDone'));
        resource.reload();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function selectRow(id) {
    setSelectedId(function (previous) { return previous === id ? null : id; });
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement(Card, { flush: true, tight: true, className: 'clash-proxy-connections-card' },
      createElement('div', { className: 'clash-proxy-page-actions clash-proxy-connection-actions' },
        createElement(Button, { small: true, icon: 'download', label: t('exportConnections'), onClick: function () {
          exportCsv(
            [t('connHost'), t('connRule'), t('connChain'), t('connNetwork'), t('connUpload'), t('connDownload'), t('connTime')],
            visible.map(function (entry) {
              return [entry.host, entry.rule, entry.chains.join(' > '), entry.network, entry.upload, entry.download, entry.start];
            }),
            'clash-for-dsh-connections'
          );
        } }),
        createElement('span', null, t('connDownload') + ' ' + (formatBytes(payload.downloadTotal) || '0 B')),
        createElement('span', null, t('connUpload') + ' ' + (formatBytes(payload.uploadTotal) || '0 B')),
        confirmCloseAll
          ? createElement(Button, { variant: 'danger', small: true, label: t('connCloseAllConfirm'), busy: clearing,
            'data-clash-close-all-confirm': '1', onClick: closeAll })
          : createElement(Button, { variant: 'primary', small: true, label: t('connCloseAll'), busy: clearing,
            'data-clash-close-all': '1', disabled: !connections.length, onClick: closeAll })
      ),
      createElement('div', { className: 'clash-proxy-list-filter' },
        createElement('span', { className: 'clash-proxy-connection-count' }, t('connTotals') + ' ' + connections.length),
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
        }) : null,
        createElement(Segmented, {
          value: layout,
          options: [
            { value: 'table', label: t('connLayoutTable') },
            { value: 'list', label: t('connLayoutList') }
          ],
          onChange: changeLayout
        }),
        createElement(Segmented, {
          small: true,
          value: netFilter,
          options: [
            { value: 'all', label: t('connNetAll') },
            { value: 'tcp', label: 'TCP' },
            { value: 'udp', label: 'UDP' }
          ],
          onChange: setNetFilter
        }),
        createElement(Segmented, {
          small: true,
          value: orderKey,
          options: [
            { value: 'default', label: t('connOrderDefault') },
            { value: 'upload', label: t('connOrderUpload') },
            { value: 'download', label: t('connOrderDownload') }
          ],
          onChange: setOrderKey
        }),
        createElement(Button, {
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
              }, '\u2191'),
              createElement('button', {
                type: 'button',
                className: 'clash-proxy-column-move',
                title: t('connColumnDown'),
                'aria-label': t('connColumnDown'),
                'data-clash-column-down': column.id,
                onClick: function () { shiftColumn(column.id, 1); }
              }, '\u2193')
            );
          }),
          createElement('button', {
            type: 'button',
            className: 'clash-proxy-column-reset',
            'data-clash-column-reset': '1',
            onClick: resetAllColumns
          }, t('connColumnReset'))
        ) : null,
        createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),
        createElement(Button, {
          small: true,
          icon: 'close',
          variant: checkedIds.length ? 'danger' : undefined,
          disabled: !checkedIds.length,
          busy: closingBatch,
          label: t('connCloseSelected') + (checkedIds.length ? ' (' + checkedIds.length + ')' : '') + (connTab === 'closed' ? ' · ' + t('connTabClosed') : ''),
          onClick: closeChecked
        })
      ),
      !visible.length ? createElement(InboxState, { className: 'clash-proxy-inbox-centered', text: resource.loading ? t('loading') : t('emptyInbox') }) :
      layout === 'list' ? createElement('div', { className: 'clash-proxy-conn-list' },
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
      createElement('div', { className: 'clash-proxy-table-wrap' },
        createElement('table', { className: 'clash-proxy-table' },
          createElement('thead', null,
            createElement('tr', null,
              createElement('th', { className: 'clash-proxy-is-check' },
                createElement('input', {
                  type: 'checkbox',
                  checked: checkedIds.length > 0,
                  onChange: toggleAllChecked,
                  ariaLabel: t('connSelectAll')
                })
              ),
              shownColumns.map(function (column) {
                return createElement('th', { key: column.id, className: column.className }, t(column.labelKey));
              }),
              createElement('th', null, '')
            )
          ),
          createElement('tbody', null,
            visible.map(function (entry) {
              var selected = selectedId === entry.id;
              return createElement('tr', {
                key: entry.id || entry.host + ':' + entry.start,
                'data-clash-conn': String(entry.id || ''),
                className: selected ? 'is-selected' : undefined,
                onClick: function () { selectRow(entry.id); }
              },
                createElement('td', { className: 'clash-proxy-is-check' },
                  createElement('input', {
                    type: 'checkbox',
                    checked: Boolean(checked[entry.id]),
                    'data-clash-check': String(entry.id || ''),
                    onClick: function (event) { toggleChecked(entry.id, event); },
                    onChange: function () {}
                  })
                ),
                shownColumns.map(function (column) {
                  return connCell(column, entry, { t: t, nowMs: nowMs, focusRules: props.focusRules });
                }),
                createElement('td', null,
                  createElement('div', { className: 'clash-proxy-conn-actions' },
                    selected ? createElement(Button, {
                      small: true,
                      variant: 'danger',
                      icon: 'close',
                      label: t('connClose'),
                      busy: closingId === entry.id,
                      onClick: function (event) { closeOne(entry.id, event); }
                    }) : null
                  )
                )
              );
            })
          )
        )
      )
    )
  );
}

// ------------------------------------------------------------- rules page

function connRuleCell(entry, ctx) {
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

function connCell(column, entry, ctx) {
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

function speedCell(entry, key, t) {
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rateText(entry[key], t('noneDash'))),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, totalText(rateTotal(entry, key), t('noneDash'))));
}

function SearchFilter(props) {
  var flags = [
    ['Aa', 'sensitive', props.t('filterCase')],
    ['ab', 'whole', props.t('filterWhole')],
    ['.*', 'regex', props.t('filterRegex')]
  ];
  return createElement('div', { className: 'clash-proxy-filter' },
    createElement(Input, {
      value: props.value,
      onChange: function (event) { props.onChange(event.target.value); },
      placeholder: props.t('filterPlaceholder'),
      ariaLabel: props.t('filterPlaceholder')
    }),
    createElement('div', { className: 'clash-proxy-filter-flags' },
      flags.map(function (flag) {
        return createElement('button', {
          type: 'button', key: flag[1], title: flag[2], 'aria-label': flag[2],
          'aria-pressed': !!props.flags[flag[1]],
          onClick: function () {
            props.onFlags(Object.assign({}, props.flags, { [flag[1]]: !props.flags[flag[1]] }));
          }
        }, flag[0]);
      })
    ),
    props.value || Object.keys(props.flags || {}).some(function (key) { return props.flags[key]; })
      ? createElement('button', { type: 'button', className: 'clash-proxy-filter-clear', 'data-clash-filter-clear': '1',
        title: props.t('clearFilter'), 'aria-label': props.t('clearFilter'),
        onClick: function () { props.onChange(''); props.onFlags({}); } },
        createElement(Glyph, { name: 'close', size: 13 }))
      : null
  );
}

function filterMatcher(query, flags) {
  var pattern = query.trim();
  if (!pattern) return function () { return true; };
  if (!flags.regex) pattern = pattern.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
  if (flags.whole) pattern = '(?:^|\\W)(?:' + pattern + ')(?=$|\\W)';
  try {
    var regex = new RegExp(pattern, flags.sensitive ? '' : 'i');
    return function (value) { return regex.test(String(value || '')); };
  } catch (error) {
    return function () { return false; };
  }
}

function InboxState(props) {
  return createElement('div', { className: cx('clash-proxy-inbox', props.className) },
    createElement(Glyph, { name: 'inbox', size: 64 }),
    createElement('span', null, props.text)
  );
}

return __exports(["connectionChainText","ConnectionsPage","connRuleCell","connCell","speedCell","SearchFilter","filterMatcher","InboxState"]);
  };
  __defs["tabs/core-row.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { createElement, useState } = __req("react.js");
var { apiPost } = __req("transport.js");
var { Button, Row } = __req("primitives.js");

function CoreRow(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const version = (props.status && props.status.kernelVersion) || '';
  const installed = (props.status && props.status.coreVersion) || '';

  function update() {
    setBusy(true);
    setNote('');
    apiPost('/core/update', {})
      .then((result) => {
        const data = result && result.data ? result.data : result;
        setNote(say('已下载 ', 'downloaded ') + ((data && data.version) || ''));
        if (props.refresh) props.refresh();
        return null;
      })
      .catch((error) => setNote(error && error.code ? error.code : 'E_INTERNAL'))
      .finally(() => setBusy(false));
  }

  const label = installed || version || '-';
  const text = note ? label + ' · ' + note : label;

  return createElement(Row, {
    key: 'core',
    settings: true,
    label: props.t('clashCore'),
    control: createElement('div', { className: 'clash-proxy-rows-inline' },
      createElement('span', { className: 'clash-proxy-settings-value' }, text),
      createElement(Button, {
        variant: 'ghost',
        label: say('更新内核', 'Update core'),
        busy: busy,
        onClick: update,
      }),
    ),
  });
}

return __exports(["CoreRow"]);
  };
  __defs["tabs/home.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/home.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { TrafficGraph } = __req("charts.js");
var { MODE_LABEL_KEYS, MODE_VALUES } = __req("core.js");
var { Glyph } = __req("glyphs.js");
var { nodeChips } = __req("groups.js");
var { useInterval, useNowStamp, useResource } = __req("hooks.js");
var { normalizeConfig, normalizeConnections, normalizeDelays, normalizeError, normalizeProxies, normalizeRules, normalizeTestResult, normalizeTraffic, stateLabelKey, stateTone, statusIsOn } = __req("normalize.js");
var { Banner, Button, Card, CardError, Chip, DelayPill, KV, Segmented, Select, StatusDot, Switch } = __req("primitives.js");
var { Fragment, createElement, useCallback, useState } = __req("react.js");
var { IpCard } = __req("tabs/net-card.js");
var { InboxState } = __req("tabs/connections.js");
var { formatBytes, formatMemory, formatRate, formatTime, formatUptime, plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");
function currentNodes(groups) {
  return (groups || []).map(function (group) {
    var node = null;
    for (var i = 0; i < group.nodes.length; i += 1) {
      if (group.nodes[i].name === group.now) { node = group.nodes[i]; break; }
    }
    return { group: group, node: node };
  });
}

function kernelActions(view) {
  var t = view.t;
  if (!view.status || view.status.state === 'stopped' || view.status.state === 'unconfigured') {
    return [
      createElement(Button, {
        key: 'start',
        variant: 'primary',
        small: true,
        icon: 'play',
        label: t('start'),
        busy: view.busy === 'start',
        onClick: function () { view.run('start'); }
      })
    ];
  }
  return [
    createElement(Button, {
      key: 'stop',
      variant: 'danger',
      small: true,
      icon: 'stop',
      label: t('stop'),
      disabled: view.busy !== null && view.busy !== 'stop',
      busy: view.busy === 'stop',
      onClick: function () { view.ask('stop'); }
    }),
    createElement(Button, {
      key: 'restart',
      small: true,
      icon: 'restart',
      label: t('restart'),
      disabled: view.busy !== null && view.busy !== 'restart',
      busy: view.busy === 'restart',
      onClick: function () { view.ask('restart'); }
    })
  ];
}

function HomePage(props) {
  var t = props.t;
  var [groupName, setGroupName] = useState('');
  var [nodeBusy, setNodeBusy] = useState(false);
  var [currentDelay, setCurrentDelay] = useState(null);
  var [busy, setBusy] = useState(null);
  var [confirmAction, setConfirmAction] = useState(null);
  var [actionError, setActionError] = useState(null);
  var [modeBusy, setModeBusy] = useState(false);
  var [testBusy, setTestBusy] = useState(false);
  var [testResult, setTestResult] = useState(null);
  var [testError, setTestError] = useState(null);
  var nowMs = useNowStamp(1000);

  var proxiesResource = useResource(useCallback(function () {
    return apiGet('/proxies');
  }, [props.refreshToken]), [props.refreshToken]);

  var configResource = useResource(useCallback(function () {
    return apiGet('/config');
  }, [props.refreshToken]), [props.refreshToken]);

  var traffic = props.traffic || normalizeTraffic(null);
  var status = props.status;
  var rulesResource = useResource(useCallback(function () {
    return apiGet('/rules');
  }, [props.refreshToken]), [props.refreshToken]);
  var homeRules = normalizeRules(rulesResource.data, status).rules || [];
  var homeRuleCounts = {};
  var homeMatchTarget = '';
  for (var hr = 0; hr < homeRules.length; hr += 1) {
    var hrRule = homeRules[hr] || {};
    if (typeof hrRule.proxy === 'string' && hrRule.proxy) {
      homeRuleCounts[hrRule.proxy] = (homeRuleCounts[hrRule.proxy] || 0) + 1;
    }
    if (!homeMatchTarget && hrRule.type === 'Match' && typeof hrRule.proxy === 'string') homeMatchTarget = hrRule.proxy;
  }
  var proxies = normalizeProxies(proxiesResource.data);
  var config = normalizeConfig(configResource.data);
  var groups = proxies.groups || [];
  var entries = currentNodes(groups);
  var current = entries.find(function (entry) { return entry.group.name === groupName; }) ||
    entries.find(function (entry) { return entry.group.type === 'Selector' && entry.group.name !== 'GLOBAL'; }) || entries[0];
  var nodes = current ? current.group.nodes : [];
  var selected = current && current.node;
  var delay = selected && currentDelay && currentDelay.name === selected.name && currentDelay.group === current.group.name
    ? currentDelay.delay : selected && selected.delay;
  var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);
  var system = systemResource.data || null;
  var subscription = status && status.subscription;
  var profileResource = useResource(useCallback(function () { return apiGet('/profiles'); }, [props.refreshToken]), [props.refreshToken]);
  var profileItems = (profileResource.data && profileResource.data.items) || [];
  var activeProfile =
    profileItems.find(function (item) { return item.uid === (profileResource.data && profileResource.data.current); }) || null;

  function switchProfile(uid) {
    if (!uid || uid === (activeProfile && activeProfile.uid)) return;
    apiPost('/profiles/' + uid + '/select', {}).then(function (result) {
      if (result && result.ok) { props.notice('success', t('profileSwitchDone')); props.refreshStatus(); props.refresh(); }
      else setActionError(normalizeError(result && result.error));
    });
  }
  var subExtra = (subscription && subscription.extra) || {};
  var subUsed = (subExtra.upload || 0) + (subExtra.download || 0);
  var subTotal = subExtra.total || 0;
  var subUsage = formatBytes(subUsed) + ' / ' + (subTotal ? formatBytes(subTotal) : '\u2014');
  var subPercent = subTotal ? Math.min(100, Math.round((subUsed * 100) / subTotal)) : 0;
  var source = subscription && subscription.host ? subscription.host.split('://')[0] : t('noneDash');
  var connectionsResource = useResource(useCallback(function () {
    return apiGet('/connections');
  }, [props.refreshToken]), [props.refreshToken]);
  useInterval(function () {
    if (statusIsOn(status)) connectionsResource.reload();
  }, 3000);
  var connections = normalizeConnections(connectionsResource.data).connections.length;

  function changeNode(name) {
    if (!current || current.group.now === name || nodeBusy) return;
    setNodeBusy(true);
    setActionError(null);
    apiPost('/proxies/select', { group: current.group.name, node: name }).then(function (result) {
      setNodeBusy(false);
      if (result && result.ok) {
        proxiesResource.reload();
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function measureCurrent() {
    if (!selected || nodeBusy) return;
    setNodeBusy(true);
    setActionError(null);
    apiPost('/proxies/delay', { group: current.group.name, nodes: [selected.name] }).then(function (result) {
      setNodeBusy(false);
      if (result && result.ok) {
        setCurrentDelay({ group: current.group.name, name: selected.name, delay: normalizeDelays(result.data)[selected.name] });
        proxiesResource.reload();
      } else setActionError(normalizeError(result && result.error));
    });
  }
  var uptimeMs = null;
  if (status && status.startedAt) {
    uptimeMs = Math.max(0, nowMs - status.startedAt);
  } else if (status) {
    uptimeMs = status.uptimeMs;
  }
  var stateText = status ? t(stateLabelKey(status.state)) : t('stateUnknown');
  var modeValue = status && status.clashMode ? status.clashMode : 'rule';
  var modeIcons = { rule: 'directions', global: 'language', direct: 'multiStop' };
  var modeOptions = MODE_VALUES.map(function (value) {
    return { value: value, label: t(MODE_LABEL_KEYS[value]), icon: modeIcons[value] };
  });

  function run(action) {
    setConfirmAction(null);
    setBusy(action);
    setActionError(null);
    apiPost('/' + action).then(function (result) {
      setBusy(null);
      if (result && result.ok) {
        props.notice('success', t(action === 'start' ? 'start' : action === 'stop' ? 'stop' : 'restart'));
        props.refresh();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function ask(action) {
    setActionError(null);
    setConfirmAction(action);
  }

  function changeMode(next) {
    if (next === modeValue || modeBusy) return;
    setModeBusy(true);
    setActionError(null);
    apiPost('/rules/mode', { mode: next }).then(function (result) {
      setModeBusy(false);
      if (result && result.ok) {
        props.notice('success', t('modeSwitchDone'));
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function runTest() {
    setTestBusy(true);
    setTestError(null);
    apiPost('/test').then(function (result) {
      setTestBusy(false);
      if (result && result.ok) {
        setTestResult(normalizeTestResult(result.data));
      } else {
        setTestError(normalizeError(result && result.error));
      }
    });
  }

  var confirmText = confirmAction === 'stop' ? t('stopConfirm') : confirmAction === 'restart' ? t('restartConfirm') : null;

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-home' },
      createElement(Card, {
        className: 'clash-proxy-home-subscription',
        title: t('titleSubscription'),
        icon: 'cloudUpload',
        actions: createElement(Button, {
          label: t('titleSubscription'), icon: 'nav-profiles',
          onClick: function () { props.navigate('subscription'); }
        })
      },
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'nav-profiles', size: 18 }),
          createElement('span', { className: 'clash-proxy-home-profile-select' },
            createElement(Select, { value: activeProfile ? activeProfile.uid : '', ariaLabel: t('profileSwitch'),
              options: profileItems.length
                ? profileItems.map(function (item) { return { value: item.uid, label: item.name }; })
                : [{ value: '', label: t('noneDash') }],
              onChange: function (event) { switchProfile(event.target.value); } })
          )
        ),
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'history', size: 18 }),
          t('subscriptionUpdatedAt') + ': ' + (subscription && subscription.updatedAt ? formatTime(subscription.updatedAt) : t('noneDash'))
        ),
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'speed', size: 18 }),
          t('profileUsage') + ': ' + subUsage
        ),
        createElement('small', { className: 'clash-proxy-profile-percent' }, String(subPercent) + '%'),
        createElement('div', { className: 'clash-proxy-profile-progress', title: t('subUsageNote') }, createElement('div', { className: 'clash-proxy-profile-progress-fill', style: { width: String(subPercent) + '%' } }))
      ),
      createElement(Card, {
        className: 'clash-proxy-home-current',
        title: t('cardCurrent'),
        icon: 'networkCheck',
        actions: createElement(Fragment, null,
          createElement(Button, { iconOnly: true, icon: 'wifiTest', label: t('groupTestNodes'), disabled: !selected, busy: nodeBusy, onClick: measureCurrent }),
          createElement(Button, { iconOnly: true, icon: 'sort', label: t('sortNodes'), disabled: true }),
          createElement(Button, { label: t('titleProxies'), icon: 'chevronRight', onClick: function () { props.navigate('proxies'); } })
        )
      },
        current ? createElement(Fragment, null,
          createElement('div', { className: 'clash-proxy-current-chip' },
            createElement('div', null,
              createElement('div', { className: 'clash-proxy-current-name' }, plainLabel(current.group.now)),
              createElement('div', { className: 'clash-proxy-current-types' },
                selected ? nodeChips(selected).map(function (chip) { return createElement(Chip, { key: chip, label: chip }); }) : null
              )
            ),
            delay > 0 ? createElement('span', { className: 'clash-proxy-current-delay' }, Math.round(delay)) : null
          ),
          createElement('fieldset', { className: 'clash-proxy-current-select' },
            createElement('legend', null, t('ruleEntry')),
            createElement(Select, { value: current.group.name, onChange: function (event) { setGroupName(event.target.value); },
              options: groups.map(function (group) { return { value: group.name, label: plainLabel(group.name) }; }), ariaLabel: t('ruleEntry') }),
            createElement('small', { className: 'clash-proxy-current-hint' },
              props.focusRules
                ? createElement('button', { type: 'button', className: 'clash-proxy-rule-link', 'data-clash-home-rule-link': encodeURIComponent(current.group.name),
                  onClick: function () { props.focusRules(current.group.name); } },
                  (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +
                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))
                : (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +
                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))
          ),
          createElement('fieldset', { className: 'clash-proxy-current-select' },
            createElement('legend', null, t('nodeEntry')),
            createElement(Select, { value: current.group.now, disabled: nodeBusy,
              onChange: function (event) { changeNode(event.target.value); },
              options: nodes.map(function (node) { return { value: node.name, label: plainLabel(node.name) }; }), ariaLabel: t('nodeEntry') }),
            delay > 0 ? createElement('span', { className: 'clash-proxy-current-delay' }, Math.round(delay)) : null
          )
        ) : createElement(InboxState, { text: proxiesResource.loading ? t('loading') : t('groupEmpty') })
      ),
      createElement(Card, { title: t('networkCard'), icon: 'nav-profiles', className: 'clash-proxy-home-network' },
        createElement(Segmented, {
          options: [{ value: 'system', label: t('systemProxy'), icon: 'computer' }, { value: 'tun', label: t('tunMode'), icon: 'troubleshoot' }],
          value: 'system', disabled: true, block: true, ariaLabel: t('networkCard')
        }),
        createElement('div', { className: 'clash-proxy-mode-note' }, t('networkInfo'), ' ', createElement(Glyph, { name: 'help', size: 13 })),
        createElement('div', { className: 'clash-proxy-network-control' },
          createElement('div', null,
            createElement(Glyph, { name: 'playCircle', size: 24 }),
            t('systemProxy'),
            createElement(Glyph, { name: 'nav-settings', size: 18 }),
            createElement(Switch, { checked: false, disabled: true, ariaLabel: t('systemProxy') })
          )
        )
      ),
      createElement(Card, {
        className: 'clash-proxy-home-mode',
        title: t('cardMode'),
        subtitle: t('hintMode'),
        icon: 'router'
      },
        createElement(Segmented, {
          options: modeOptions,
          value: modeValue,
          onChange: changeMode,
          disabled: modeBusy,
          block: true,
          ariaLabel: t('fieldMode')
        }),
        createElement('div', { className: 'clash-proxy-mode-note' }, t(modeValue === 'global' ? 'modeGlobalNote' : modeValue === 'direct' ? 'modeDirectNote' : 'modeRuleNote'))
      ),
      createElement(Card, {
        className: 'clash-proxy-home-span clash-proxy-home-traffic',
        title: t('trafficStats'),
        icon: 'speed'
      },
        createElement('div', { className: 'clash-proxy-home-plot', 'aria-label': t('trafficHint') },
          createElement('span', null, t('trafficUp')),
          createElement('span', null, t('trafficDown')),
          createElement('small', { className: 'clash-proxy-plot-window' }, t('trafficWindow')),
          createElement(TrafficGraph, { samples: props.trafficSamples }),
          createElement('small', { className: 'clash-proxy-plot-count' }, props.lang === 'zh'
            ? '数据点：' + props.trafficSamples.length + ' | 压缩后：' + props.trafficSamples.length + ' | 帧率：15'
            : 'Samples: ' + props.trafficSamples.length + ' | Compressed: ' + props.trafficSamples.length + ' | FPS: 15'),
          createElement('small', { className: 'clash-proxy-plot-smooth' }, props.lang === 'zh' ? '平滑' : 'Smooth')
        ),
        createElement('div', { className: 'clash-proxy-home-metrics' },
          [
            [t('uploadSpeed'), 'arrowUp', formatRate(traffic.up) || '0.00 B/s', 'upload'],
            [t('downloadSpeed'), 'arrowDown', formatRate(traffic.down) || '0.00 B/s', 'download'],
            [props.lang === 'zh' ? '活跃连接' : 'Active connections', 'link', String(connections), 'connections'],
            [t('connUpload'), 'cloudUploadRounded', formatBytes(traffic.upTotal) || '0.00 B', 'upload'],
            [t('connDownload'), 'cloudDownload', formatBytes(traffic.downTotal) || '0.00 B', 'download'],
            [t('kernelMemory'), 'chip', formatMemory(traffic.memoryBytes) || '0.00 B', 'memory']
          ].map(function (metric, index) {
            return createElement('div', { key: index, className: 'clash-proxy-home-metric is-' + metric[3] },
              createElement(Glyph, { name: metric[1], size: 22 }),
              createElement('div', null, metric[0], createElement('strong', null, metric[2]))
            );
          })
        )
      ),
      createElement(Card, {
        className: 'clash-proxy-home-test',
        title: t('websiteTests'),
        icon: 'wifiTest'
      },
        createElement('div', { className: 'clash-proxy-test-result' },
          createElement(Button, {
            small: true,
            variant: 'primary',
            icon: 'play',
            label: t('test'),
            busy: testBusy,
            onClick: runTest
          }),
          testResult ? createElement(Chip, {
            label: testResult.ok ? t('testOk') : t('testFail'),
            tone: testResult.ok ? 'success' : 'error'
          }) : null,
          testResult && testResult.status ? createElement(Chip, {
            label: t('testStatus') + ' ' + String(testResult.status)
          }) : null,
          testResult ? createElement(DelayPill, { t: t, delay: testResult.ms }) : createElement('span', { className: 'clash-proxy-muted' }, t('testHint'))
        ),
        testResult && testResult.url ? createElement('div', { className: 'clash-proxy-test-url' }, plainLabel(testResult.url)) : null,
        createElement(CardError, { t: t, error: testError, onDismiss: function () { setTestError(null); } })
      ),
      createElement(IpCard, { t: t, refreshToken: props.refreshToken }),
      createElement(Card, {
        className: 'clash-proxy-home-kernel',
        title: t('cardKernel'),
        subtitle: t('hintKernel'),
        icon: 'activity',
        actions: createElement(Fragment, null,
          createElement(Button, { variant: 'ghost', icon: 'refresh', label: t('egressCheck'), 'data-clash-egress-check': '1',
            onClick: function () {
              apiPost('/egress/check').then(function (result) {
                var fieldLabel = { mixed: t('fieldMixedPort'), controller: t('fieldControllerPort'), mode: t('cardMode'), generation: t('egressGeneration') };
                var changeText = result.changes && result.changes.length
                  ? result.changes.map(function (change) { return (fieldLabel[change.field] || change.field) + ' ' + change.from + ' ' + String.fromCharCode(8594) + ' ' + change.to; }).join('  ')
                  : (result.detail || t('egressDrift'));
                props.notice('success', result.aligned ? t('egressCheckDone') : changeText);
                props.refreshStatus();
              }).catch(function (err) {
                props.notice('error', normalizeError(err));
              });
            } }),
          props.navigate
            ? createElement(Button, { variant: 'ghost', icon: 'settings', label: t('kernelSettings'), 'data-clash-kernel-settings': '1',
              onClick: function () { props.navigate('settings'); } })
            : null
        )
      },
        createElement('div', { className: 'clash-proxy-state-line' },
          createElement(StatusDot, { tone: status ? stateTone(status.state) : 'muted' }),
          createElement('span', { className: 'clash-proxy-state-text' }, stateText),
          createElement('span', { className: 'clash-proxy-state-meta' },
            t('fieldUptime') + ' ' + formatUptime(t, uptimeMs))
        ),
        createElement(KV, { k: t('fieldMixedPort'), v: status && status.mixedPort ? String(status.mixedPort) : t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldControllerPort'), v: status && status.controllerPort ? String(status.controllerPort) : t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldBinary'), v: (status && status.binaryVersion) || t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldKernel'), v: (status && status.kernelVersion) || t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldEgress'), v: status ? (status.egressDrift ? t('egressDrift') : status.policyInstalled ? t('egressAligned') : t('disabled')) : t('noneDash'), kvTitle: status && status.egressDetail ? status.egressDetail : undefined }),
        createElement(KV, { k: t('fieldFailMode'), v: status && status.failMode === 'closed' ? t('failModeClosed') : t('failModeOpen') }),
        status && status.lastError ? createElement(Banner, {
          tone: 'error',
          title: t('kernelLastError'),
          message: status.lastError
        }) : null,
        confirmAction ? createElement(Banner, {
          tone: 'warn',
          title: confirmText,
          dismissLabel: t('cancel'),
          onDismiss: function () { setConfirmAction(null); }
        }) : null,
        confirmAction ? createElement('div', { className: 'clash-proxy-kernel-actions' },
          createElement(Button, {
            variant: confirmAction === 'stop' ? 'danger' : 'primary',
            small: true,
            label: t('confirm'),
            onClick: function () { run(confirmAction); }
          }),
          createElement(Button, {
            variant: 'ghost',
            small: true,
            label: t('cancel'),
            onClick: function () { setConfirmAction(null); }
          })
        ) : null,
        createElement('div', { className: 'clash-proxy-kernel-actions' },
          kernelActions({
            t: t,
            status: status,
            busy: busy,
            run: run,
            ask: ask
          })
        )
      ),
      createElement(Card, {
        title: t('cardSystem'),
        subtitle: t('hintSystem'),
        icon: 'nav-settings'
      },
        createElement(KV, { k: t('fieldSystem'), v: system ? system.platform + ' ' + system.release + ' / ' + system.arch : t('noneDash') }),
        createElement(KV, { k: t('fieldMemory'), v: system ? formatBytes(system.memoryBytes) : t('noneDash') }),
        createElement(KV, {
          k: t('settingsDataDir'),
          v: (config && config.dataDir) || t('noneDash'),
          mono: true
        }),
        createElement(KV, {
          k: t('settingsSubscriptionSource'),
          v: status && status.subscription && status.subscription.host ? status.subscription.host : t('noneDash'),
          mono: true
        }),
        createElement(KV, {
          k: t('fieldFailMode'),
          v: status && status.failMode === 'closed' ? t('failModeClosed') : t('failModeOpen')
        })
      )
    )
  );
}

// ------------------------------------------------------------- proxies page

return __exports(["currentNodes","kernelActions","HomePage"]);
  };
  __defs["tabs/logs.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/logs.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { DEFAULT_LOG_LINES, LOGS_POLL_MS, LOG_LEVEL_VALUES } = __req("core.js");
var { cx, useInterval, useResource } = __req("hooks.js");
var { normalizeLogs, statusIsOn } = __req("normalize.js");
var { Button, Card, Select } = __req("primitives.js");
var { exportText } = __req("lib/download.js");
var { filterLogEntries } = __req("lib/log-filter.js");
var { createElement, useCallback, useState } = __req("react.js");
var { InboxState, SearchFilter, filterMatcher } = __req("tabs/connections.js");
var { parseLogLine, plainLabel } = __req("text.js");
var { apiGet } = __req("transport.js");
function LogsPage(props) {
  var t = props.t;
  var [level, setLevel] = useState('all');
  var [query, setQuery] = useState('');
  var [flags, setFlags] = useState({});
  var [paused, setPaused] = useState(false);
  var [newestFirst, setNewestFirst] = useState(false);
  var [cleared, setCleared] = useState([]);
  var resource = useResource(useCallback(function () {
    return apiGet('/logs?lines=' + DEFAULT_LOG_LINES);
  }, [props.refreshToken]), [props.refreshToken]);

  useInterval(function () {
    if (paused || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return;
    if (statusIsOn(props.status)) resource.reload();
  }, LOGS_POLL_MS);

  var entries = (resource.data && resource.data.entries) || [];
  var scopes = [];
  entries.forEach(function (entry) { if (entry.scope && scopes.indexOf(entry.scope) < 0) scopes.push(entry.scope); });
  scopes.sort();
  var [scope, setScope] = useState('');
  var activeScope = scopes.indexOf(scope) >= 0 ? scope : '';
  var lines = normalizeLogs(resource.data).lines;
  var visible = filterLogEntries(lines, {
    cleared: cleared, level: level, scope: activeScope, newestFirst: newestFirst,
    matches: filterMatcher(query, flags), parse: parseLogLine
  });

  return createElement(Card, { flush: true, className: 'clash-proxy-logs-card' },
    createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, { iconOnly: true, icon: paused ? 'playCircle' : 'pause', label: paused ? t('resumeLogs') : t('pauseLogs'),
        onClick: function () { setPaused(!paused); } }),
      createElement(Button, { iconOnly: true, icon: 'arrows', label: t('reverseLogs'),
        onClick: function () { setNewestFirst(!newestFirst); } }),
      createElement(Button, { iconOnly: true, icon: 'download', label: t('exportLogs'),
        onClick: function () { exportText(visible.map(function (entry) { return entry.raw || entry.message; }).join('\n'), 'clash-for-dsh-logs', 'log'); } }),
      createElement(Button, { variant: 'primary', label: t('clearLogs'), onClick: function () { setCleared(lines); } })
    ),
    createElement('div', { className: 'clash-proxy-list-filter' },
      createElement(Select, {
        value: level, onChange: function (event) { setLevel(event.target.value); },
        options: LOG_LEVEL_VALUES.map(function (value) { return { value: value, label: value.toUpperCase() }; }),
        ariaLabel: t('settingsLogLevel')
      }),
      createElement(Select, {
        value: activeScope, onChange: function (event) { setScope(event.target.value); },
        options: [{ value: '', label: t('logScopeAll') }].concat(scopes.map(function (name) { return { value: name, label: name }; })),
        ariaLabel: t('logScope'), 'data-clash-log-scope': activeScope
      }),
      createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags })
    ),
    visible.length ? createElement('div', { className: 'clash-proxy-loglist' },
      visible.map(function (entry, index) {
        return createElement('div', { key: 'log-' + index, className: 'clash-proxy-logline', 'data-clash-log-line': '1' },
          createElement('span', { className: 'clash-proxy-log-time' }, entry.time),
          createElement('span', { className: cx('clash-proxy-log-level', 'is-' + entry.level) }, entry.level),
          createElement('span', { className: 'clash-proxy-log-msg', title: plainLabel(entry.message) }, plainLabel(entry.message))
        );
      })
    ) : createElement(InboxState, { className: 'clash-proxy-inbox-centered', text: resource.loading ? t('loading') : t('emptyInbox') })
  );
}

// ------------------------------------------------------------- test page

return __exports(["LogsPage"]);
  };
  __defs["tabs/net-card.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Exit IP card for the home page: the country and colo the active egress
// answers from, read through the cloudflare trace endpoint.

var { createElement, useEffect, useState } = __req("react.js");
var { apiGet } = __req("transport.js");
var { Card, Button, InboxState, KV, Loading } = __req("primitives.js");
var { normalizeError } = __req("normalize.js");

function IpCard(props) {
  const t = props.t;
  const [state, setState] = useState({ data: null, error: null, busy: true });

  async function load() {
    setState({ data: null, error: null, busy: true });
    try {
      const data = await apiGet('/network/ip');
      setState({ data, error: null, busy: false });
    } catch (err) {
      setState({ data: null, error: normalizeError(err), busy: false });
    }
  }

  useEffect(() => {
    load();
  }, [props.refreshToken]);

  const data = state.data;
  return createElement(Card, {
    title: t('ipInfo'),
    icon: 'pin',
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: t('refresh'), busy: state.busy, onClick: load }),
  },
    state.busy && !data ? createElement(Loading, { label: t('loading') }) : null,
    state.error ? createElement(InboxState, { text: state.error }) : null,
    data ? createElement('div', null,
      createElement(KV, { k: t('ipAddress'), v: data.ip || t('noneDash'), mono: true }),
      createElement(KV, { k: t('ipCountry'), v: data.country || t('noneDash') }),
      createElement(KV, { k: t('ipColo'), v: data.colo || t('noneDash'), mono: true }),
      createElement(KV, { k: t('ipWarp'), v: data.warp === 'off' ? t('disabled') : (data.warp || t('noneDash')) })
    ) : null
  );
}

return __exports(["IpCard"]);
  };
  __defs["tabs/profile-library.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Profile library page — the Clash Verge profile manager: subscription source,
// profile list (remote/local/merge/script/rules/proxies/groups), activation,
// inline editor and reorder. Hand-written: tools/port-client.mjs never touches
// this file (it only deletes what its manifest lists).

var { createElement, useEffect, useMemo, useRef, useState } = __req("react.js");
var { apiGet, apiPost, apiRequest } = __req("transport.js");
var { Button, Card, Chip, EmptyState, Input, Loading, Segmented, Select, StatusDot, Switch, Textarea } = __req("primitives.js");
var { normalizeError } = __req("normalize.js");
var { formatAge, formatBytes, formatTime } = __req("text.js");
var { usageText } = __req("lib/usage.js");

const LIBRARY_STYLE_ID = 'clash-proxy-library-styles';
const TYPE_LABELS = {
  remote: { zh: '远程', en: 'Remote', tone: 'primary' },
  local: { zh: '本地', en: 'Local', tone: '' },
  merge: { zh: '合并', en: 'Merge', tone: 'warning' },
  script: { zh: '脚本', en: 'Script', tone: 'warning' },
  rules: { zh: '规则', en: 'Rules', tone: '' },
  proxies: { zh: '节点', en: 'Proxies', tone: '' },
  groups: { zh: '策略组', en: 'Groups', tone: '' },
};
const send = (path, method, body) => apiRequest(path, { method, body: body === undefined ? {} : body });
const CREATE_TYPES = ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups'];
const MAX_IMPORT_BYTES = 32 * 1024;

const LIBRARY_CSS = `
.clash-proxy-lib { display: flex; flex-direction: column; gap: 10px; }
.clash-proxy-lib-drop { border-radius: 8px; padding: 2px; }
.clash-proxy-lib-row { display: flex; align-items: center; gap: 10px; cursor: grab; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 8px; background: var(--background-color); }
.clash-proxy-lib-backups { display: flex; flex-direction: column; gap: 8px; }
.clash-proxy-lib-row.is-current { border-color: var(--primary-main); }
.clash-proxy-lib-row:active { cursor: grabbing; }
.clash-proxy-lib-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.clash-proxy-lib-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.clash-proxy-lib-sub { font-size: 11px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.clash-proxy-lib-actions { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }
.clash-proxy-lib-paste { flex: 1 1 100%; min-height: 84px; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--background-color); color: var(--clash-text-1); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; resize: vertical; }
.clash-proxy-lib-dav { border-top: 1px solid var(--divider-color); padding-top: 8px; }
.clash-proxy-lib-create { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.clash-proxy-lib-create .clash-proxy-input { flex: 1 1 220px; min-width: 160px; }
.clash-proxy-lib-option { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; align-items: center; margin-bottom: 8px; }
.clash-proxy-lib-editor { display: flex; flex-direction: column; gap: 8px; }
.clash-proxy-lib-editor textarea.clash-proxy-textarea { min-height: 300px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.clash-proxy-lib-editor-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
`;

function ensureLibraryStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(LIBRARY_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = LIBRARY_STYLE_ID;
  style.textContent = LIBRARY_CSS;
  document.head.appendChild(style);
}

function ProfileLibraryPage(props) {
  const t = props.t;
  const zh = props.lang === 'zh';
  const say = (zhText, enText) => (zh ? zhText : enText);
  const notice = props.notice || function () {};

  const [library, setLibrary] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [createType, setCreateType] = useState('remote');
  const [createContent, setCreateContent] = useState('');
  const [createName, setCreateName] = useState('');
  const [createSource, setCreateSource] = useState('');
  const [subscribeUrl, setSubscribeUrl] = useState('');
  const [summary, setSummary] = useState(null);
  const [editing, setEditing] = useState(null);
  const [backupFile, setBackupFile] = useState('');
  const [backupDraft, setBackupDraft] = useState(null);
  const [dav, setDav] = useState({ url: '', dir: '' });
  const [davAuth, setDavAuth] = useState({ username: '', password: '' });
  const [davName, setDavName] = useState('');
  const [davNames, setDavNames] = useState([]);
  const backupInput = useRef(null);

  function exportBackup() {
    apiGet('/backup')
      .then((data) => {
        const name = 'clash-for-dsh-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        anchor.click();
        URL.revokeObjectURL(url);
      })
      .catch((err) => setError(err));
  }

  function pickBackup() {
    if (backupInput.current) backupInput.current.click();
  }

  function onPickBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    file.text()
      .then((text) => {
        setBackupFile(file.name);
        setBackupDraft(JSON.parse(text));
      })
      .catch((err) => { setBackupFile(file.name); setBackupDraft(null); setError(err); });
  }

  function restoreBackup() {
    if (!backupDraft) return;
    setBusy('restore');
    send('/backup/restore', 'POST', backupDraft)
      .then(() => { setBackupDraft(null); setBackupFile(''); return loadLibrary(); })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  const [draft, setDraft] = useState('');
  const [optionDraft, setOptionDraft] = useState({ userAgent: '', updateIntervalHours: '12', allowAutoUpdate: false });

  useEffect(ensureLibraryStyles, []);

  function load() {
    apiGet('/profiles').then((result) => {
      if (result.ok) {
        setLibrary(result.data);
        setError(null);
      } else setError(normalizeError(result.error));
    });
    apiGet('/subscription').then((result) => {
      if (result.ok) setSummary(result.data.subscription || result.data);
    });
  }

  useEffect(load, [props.refreshToken]);

  async function activate(uid) {
    setBusy('select:' + uid);
    const result = await apiPost('/profiles/' + uid + '/select', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('已切换到该配置', 'profile activated'));
    load();
    if (props.refreshStatus) props.refreshStatus();
  }

  async function saveSubscription() {
    if (!subscribeUrl.trim()) return;
    setBusy('subscription');
    const result = await apiPost('/subscription', { url: subscribeUrl.trim() });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    setSubscribeUrl('');
    notice(say('订阅地址已保存', 'subscription saved'));
    load();
  }

  async function refreshSubscription() {
    setBusy('refresh-subscription');
    const result = await apiPost('/subscription/refresh', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('订阅已更新', 'subscription refreshed'));
    load();
    if (props.refreshStatus) props.refreshStatus();
  }

  async function refreshItem(uid) {
    setBusy('refresh:' + uid);
    const result = await apiPost('/profiles/' + uid + '/refresh', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('配置已更新', 'profile refreshed'));
    load();
  }

  async function removeItem(uid) {
    setBusy('delete:' + uid);
    const result = await send('/profiles/' + uid, 'DELETE');
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('配置已删除', 'profile deleted'));
    load();
  }

  function openEditor(item) {
    const option = item.option || {};
    const draftOption = {
      userAgent: option.userAgent || '',
      updateIntervalHours: String(option.updateIntervalHours === undefined ? 12 : option.updateIntervalHours),
      allowAutoUpdate: !!option.allowAutoUpdate,
    };
    if (item.type === 'remote') {
      setEditing({ uid: item.uid, name: item.name, type: item.type });
      setOptionDraft(draftOption);
      setDraft('');
      return;
    }
    setBusy('load:' + item.uid);
    apiGet('/profiles/' + item.uid + '/file').then((result) => {
      setBusy('');
      if (!result.ok) return setError(normalizeError(result.error));
      setEditing({ uid: item.uid, name: item.name, type: item.type });
      setOptionDraft(draftOption);
      setDraft((result.data || {}).text || '');
      if (props.onDirtyChange) props.onDirtyChange(true);
    });
  }

  async function saveEditor() {
    if (!editing) return;
    setBusy('save:' + editing.uid);
    const option = {
      userAgent: optionDraft.userAgent.trim(),
      updateIntervalHours: Math.max(0, Number(optionDraft.updateIntervalHours) || 0),
      allowAutoUpdate: !!optionDraft.allowAutoUpdate,
    };
    const result = editing.type === 'remote'
      ? await send('/profiles/' + editing.uid, 'PATCH', { option })
      : await send('/profiles/' + editing.uid + '/file', 'PUT', { text: draft });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('内容已保存', 'file saved'));
    setEditing(null);
    if (props.onDirtyChange) props.onDirtyChange(false);
    load();
  }

  function closeEditor() {
    setEditing(null);
    if (props.onDirtyChange) props.onDirtyChange(false);
  }

  async function createProfile() {
    const body = { type: createType };
    if (createName.trim()) body.name = createName.trim();
    if (createType === 'remote') {
      if (!createSource.trim()) return notice(say('远程配置需要 URL', 'remote profile needs a URL'));
      body.url = createSource.trim();
    } else if (createSource.trim()) {
      body.file = createSource.trim();
    }
    if (createType !== 'remote' && createContent.trim()) body.content = createContent;
    setBusy('create');
    const result = await apiPost('/profiles', body);
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    setCreateName('');
    setCreateSource('');
    setCreateContent('');
    notice(say('配置已创建', 'profile created'));
    load();
  }

  const importInput = useRef(null);

  function pickImport() {
    if (importInput.current) importInput.current.click();
  }

  function onPickImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    importFile(file);
  }

  function onDropFile(event) {
    event.preventDefault();
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;
    importFile(file);
  }

  function importFile(file) {
    if (file.size > MAX_IMPORT_BYTES) {
      return notice(say('文件超过 32 KiB，请改用订阅或分割配置', 'file is over 32 KiB, use a subscription instead'));
    }
    setBusy('import');
    file.text()
      .then((text) => apiPost('/profiles', { type: 'local', name: file.name, content: text }))
      .then((result) => {
        if (!result.ok) { setError(normalizeError(result.error)); return; }
        notice(say('配置已导入', 'profile imported'));
        load();
      })
      .catch((err) => setError(normalizeError(err)))
      .finally(() => { setBusy(''); if (importInput.current) importInput.current.value = ''; });
  }

  async function dropOn(sourceUid, targetUid) {
    if (!sourceUid || !targetUid || sourceUid === targetUid) return;
    const items = (library && library.items) || [];
    const from = items.findIndex((item) => item.uid === sourceUid);
    const to = items.findIndex((item) => item.uid === targetUid);
    if (from < 0 || to < 0) return;
    const uids = items.map((item) => item.uid);
    uids.splice(to, 0, uids.splice(from, 1)[0]);
    setBusy('reorder');
    const result = await apiPost('/profiles/reorder', { uids });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    load();
  }

  async function move(uid, delta) {
    const items = (library && library.items) || [];
    const index = items.findIndex((item) => item.uid === uid);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= items.length) return;
    const uids = items.map((item) => item.uid);
    uids.splice(target, 0, uids.splice(index, 1)[0]);
    setBusy('reorder');
    const result = await apiPost('/profiles/reorder', { uids });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    load();
  }

  const items = (library && library.items) || [];
  const current = library && library.current;
  const summaryHost = summary && summary.host ? summary.host : '';
  const summaryAge = summary && summary.updatedAt ? formatAge(t, summary.updatedAt) : '';
  const summaryUsage = usageText(t, summary && summary.extra, zh);
  const usageSuffix = summaryUsage ? ' · ' + summaryUsage : '';

  const listRows = useMemo(() => items.map((item) => {
    const meta = TYPE_LABELS[item.type] || { zh: item.type, en: item.type, tone: '' };
    const active = item.uid === current;
    const usage = usageText(t, item.extra, zh);
    return createElement('div', {
      key: item.uid,
      className: 'clash-proxy-lib-row' + (active ? ' is-current' : ''),
      'data-clash-profile': item.uid,
      draggable: true,
      onDragStart: (event) => { if (event.dataTransfer) { event.dataTransfer.setData('text/plain', item.uid); event.dataTransfer.effectAllowed = 'move'; } },
      onDragOver: (event) => { event.preventDefault(); },
      onDrop: (event) => {
        event.preventDefault();
        const source = (event.dataTransfer && event.dataTransfer.getData('text/plain')) || '';
        dropOn(source, item.uid);
      },
    },
      createElement(StatusDot, { tone: active ? 'success' : '' }),
      createElement('div', { className: 'clash-proxy-lib-main' },
        createElement('span', { className: 'clash-proxy-lib-name' }, item.name || item.uid),
        createElement('span', { className: 'clash-proxy-lib-sub' },
          meta[zh ? 'zh' : 'en'],
          item.urlHost ? ' · ' + item.urlHost : '',
          item.type === 'remote' && item.option && item.option.updateIntervalHours
            ? ' · ' + say(item.option.updateIntervalHours + 'h 自动更新', 'auto every ' + item.option.updateIntervalHours + 'h')
            : '',
          usage ? ' · ' + usage : '',
          item.updated ? ' · ' + formatAge(t, item.updated) : ''
        )
      ),
      createElement(Chip, { label: meta[zh ? 'zh' : 'en'], tone: meta.tone || undefined }),
      createElement('div', { className: 'clash-proxy-lib-actions' },
        active ? null : createElement(Button, { small: true, label: say('激活', 'Use'), busy: busy === 'select:' + item.uid, onClick: () => activate(item.uid) }),
        createElement(Button, { small: true, iconOnly: true, icon: 'chevronRight', ariaLabel: say('上移', 'Move up'), onClick: () => move(item.uid, -1) }),
        createElement(Button, { small: true, iconOnly: true, icon: 'chevronRight', ariaLabel: say('下移', 'Move down'), onClick: () => move(item.uid, 1) }),
        createElement(Button, { small: true, label: say('编辑', 'Edit'), onClick: () => openEditor(item) }),
        item.type === 'remote' ? createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: say('刷新', 'Refresh'), busy: busy === 'refresh:' + item.uid, onClick: () => refreshItem(item.uid) }) : null,
        createElement(Button, { small: true, variant: 'danger', iconOnly: true, icon: 'close', ariaLabel: say('删除', 'Delete'), busy: busy === 'delete:' + item.uid, onClick: () => removeItem(item.uid) })
      )
    );
  }), [items, current, busy, zh]);

  const subscriptionCard = createElement(Card, {
    title: say('订阅来源', 'Subscription'),
    icon: 'globe',
    subtitle: summaryHost
      ? summaryHost + (summaryAge ? ' · ' + summaryAge : '') + usageSuffix
      : say('尚未配置订阅地址', 'no subscription configured'),
    actions: createElement(Button, { small: true, icon: 'refresh', label: say('更新', 'Update'), busy: busy === 'refresh-subscription', onClick: refreshSubscription })
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement(Input, {
        value: subscribeUrl,
        placeholder: say('粘贴订阅链接（会写入凭据，不回显）', 'paste a subscription URL (stored as a credential)'),
        ariaLabel: say('订阅地址', 'subscription url'),
        onChange: (event) => setSubscribeUrl(event.target.value)
      }),
      createElement(Button, { label: say('保存', 'Save'), variant: 'primary', busy: busy === 'subscription', onClick: saveSubscription })
    )
  );

  const createCard = createElement(Card, {
    title: say('新建配置', 'New profile'),
    icon: 'folder',
    subtitle: say('远程订阅、本地文件、合并、脚本与覆盖片段', 'remote, local, merge, script and override fragments')
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement(Segmented, {
        small: true,
        value: createType,
        options: CREATE_TYPES.map((type) => ({ value: type, label: (TYPE_LABELS[type] || {})[zh ? 'zh' : 'en'] || type })),
        onChange: setCreateType
      }),
      createElement(Input, { value: createName, placeholder: say('名称（可选）', 'name (optional)'), onChange: (event) => setCreateName(event.target.value) }),
      createElement(Input, {
        value: createSource,
        placeholder: createType === 'remote' ? say('订阅 URL', 'subscription URL') : say('文件名（可留空）', 'file name (optional)'),
        onChange: (event) => setCreateSource(event.target.value)
      }),
      createType === 'remote' ? null : createElement('textarea', {
        className: 'clash-proxy-lib-paste',
        'data-clash-paste': '1',
        rows: 5,
        spellCheck: false,
        value: createContent,
        placeholder: say('粘贴 YAML 内容（可选，留空则使用模板）', 'paste YAML content (optional, a template is used when empty)'),
        onChange: (event) => setCreateContent(event.target.value)
      }),
      createElement(Button, { label: say('创建', 'Create'), variant: 'primary', busy: busy === 'create', onClick: createProfile }),
      createElement('input', {
        type: 'file',
        ref: importInput,
        accept: '.yaml,.yml,.txt',
        style: { display: 'none' },
        onChange: onPickImport
      }),
      createElement(Button, { label: say('导入文件', 'Import file'), icon: 'upload', busy: busy === 'import', onClick: pickImport })
    )
  );

  const listCard = createElement(Card, {
    title: say('配置文件', 'Profiles'),
    icon: 'profile',
    subtitle: say('激活即重启内核；合并/脚本按列表顺序参与增强', 'activation restarts the kernel; merge/script apply in list order'),
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: say('刷新列表', 'Reload'), onClick: load })
  },
    createElement('div', {
      className: 'clash-proxy-lib-drop',
      onDragOver: (event) => { event.preventDefault(); },
      onDrop: onDropFile,
    },
      items.length ? createElement('div', { className: 'clash-proxy-lib' }, listRows) : createElement(EmptyState, { t, text: say('还没有配置文件（可将 YAML 拖到这里导入）', 'no profiles yet (drop a YAML here to import)') })
    )
  );

  const editorCard = editing ? createElement(Card, {
    title: say('编辑', 'Edit') + ' — ' + editing.name,
    icon: 'profile',
    subtitle: editing.type,
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: say('关闭', 'Close'), onClick: closeEditor })
  },
    createElement('div', { className: 'clash-proxy-lib-editor' },
      editing.type === 'remote' ? createElement('div', { className: 'clash-proxy-lib-option' },
        createElement(Input, {
          value: optionDraft.userAgent,
          placeholder: say('User-Agent（留空用默认）', 'User-Agent (blank uses the default)'),
          ariaLabel: say('User-Agent', 'User-Agent'),
          onChange: (event) => setOptionDraft({ ...optionDraft, userAgent: event.target.value }),
        }),
        createElement(Input, {
          value: optionDraft.updateIntervalHours,
          placeholder: say('自动更新间隔（小时）', 'auto update interval (hours)'),
          ariaLabel: say('自动更新间隔', 'auto update interval'),
          onChange: (event) => setOptionDraft({ ...optionDraft, updateIntervalHours: event.target.value }),
        }),
        createElement(Switch, {
          checked: optionDraft.allowAutoUpdate,
          ariaLabel: say('允许自动更新', 'allow auto update'),
          onChange: (value) => setOptionDraft({ ...optionDraft, allowAutoUpdate: value }),
        }),
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('远程配置内容由订阅覆盖，只能改抓取选项', 'remote bodies come from the subscription; only fetch options are editable'))
      ) : createElement(Textarea, {
        value: draft,
        ariaLabel: say('配置内容', 'profile content'),
        onChange: (event) => {
          setDraft(event.target.value);
          if (props.onDirtyChange) props.onDirtyChange(true);
        }
      }),
      createElement('div', { className: 'clash-proxy-lib-editor-foot' },
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('保存后若为当前配置会自动重载内核', 'saving the active profile reloads the kernel')),
        createElement(Button, { label: say('保存', 'Save'), variant: 'primary', busy: busy === 'save:' + editing.uid, onClick: saveEditor })
      )
    )
  ) : null;

  const [backups, setBackups] = useState(null);
  useEffect(() => {
    apiGet('/config').then((result) => { if (result) setDav({ url: result.webdavUrl || '', dir: result.webdavDir || '' }); }).catch(() => {});
    apiGet('/webdav/auth').then((result) => { if (result) setDavAuth({ username: result.username || '', password: '' }); }).catch(() => {});
  }, []);

  const loadDav = () => {
    apiGet('/webdav/backups').then((result) => setDavNames(result && result.names ? result.names : [])).catch(() => setDavNames([]));
  };

  const saveDav = () => {
    setBusy('dav');
    apiPost('/config', { webdavUrl: dav.url, webdavDir: dav.dir })
      .then((result) => {
        if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('save failed'))); return null; }
        return apiPost('/webdav/auth', { username: davAuth.username, password: davAuth.password });
      })
      .then((result) => {
        if (!result) return;
        if (!result.ok) { setError(result.error); return; }
        setError(null);
        notice(say('WebDAV 设置已保存', 'webdav settings saved'));
        loadDav();
      })
      .finally(() => setBusy(''));
  };

  const uploadDav = () => {
    setBusy('dav-up');
    apiPost('/backup/webdav', {}).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('upload failed'))); return; }
      setError(null);
      notice(say('已上传 ' + result.name, 'uploaded ' + result.name));
    }).finally(() => setBusy(''));
  };

  const restoreDav = () => {
    if (!davName.trim()) return notice(say('请填写远端备份名', 'provide the remote backup name'));
    setBusy('dav-down');
    apiPost('/backup/webdav/restore', { name: davName.trim() }).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('restore failed'))); return; }
      setError(null);
      setDavName('');
      notice(say('已从 WebDAV 恢复', 'restored from webdav'));
      refresh();
    }).finally(() => setBusy(''));
  };

  const loadBackups = () => {
    apiGet('/backups').then((result) => setBackups(result && result.items ? result.items : [])).catch(() => setBackups([]));
  };
  useEffect(() => { loadBackups(); }, []);
  const restoreFile = (name) => {
    setBusy('restore-file');
    apiPost('/backups/restore', { name }).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('restore failed'))); return; }
      setError(null);
      refresh();
    }).finally(() => setBusy(''));
  };

  const backupCard = createElement(Card, {
    title: say('备份与恢复', 'Backup & restore'),
    subtitle: say('导出全部配置文件与设置', 'export every profile and setting'),
    icon: 'cloudDownload',
    actions: createElement(Button, { label: say('导出', 'Export'), icon: 'cloudDownload', onClick: exportBackup })
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement('span', { className: 'clash-proxy-lib-sub' }, say('恢复会覆盖同名配置并可重载内核', 'restoring replays the bundle and reloads the kernel')),
      createElement(Button, { label: say('选择文件', 'Choose file'), icon: 'cloudUpload', onClick: pickBackup }),
      backupFile ? createElement('span', { className: 'clash-proxy-lib-sub' }, backupFile) : null,
      createElement(Button, { label: say('恢复', 'Restore'), variant: 'danger', busy: busy === 'restore', disabled: !backupDraft, onClick: restoreBackup })
    ),
    createElement('div', { className: 'clash-proxy-lib-create clash-proxy-lib-dav', 'data-clash-dav': '1' },
      createElement('span', { className: 'clash-proxy-lib-sub' }, say('WebDAV 服务器', 'WebDAV server')),
      createElement(Input, { value: dav.url, placeholder: 'https://dav.example.com/remote.php/dav/files/u',
        onChange: (event) => setDav({ ...dav, url: event.target.value }) }),
      createElement(Input, { value: dav.dir, placeholder: 'clash-for-dsh',
        onChange: (event) => setDav({ ...dav, dir: event.target.value }) }),
      createElement(Input, { value: davAuth.username, placeholder: say('用户名', 'username'),
        onChange: (event) => setDavAuth({ ...davAuth, username: event.target.value }) }),
      createElement(Input, { value: davAuth.password, type: 'password', placeholder: say('密码', 'password'),
        onChange: (event) => setDavAuth({ ...davAuth, password: event.target.value }) }),
      createElement(Button, { label: say('保存设置', 'Save settings'), busy: busy === 'dav', onClick: saveDav }),
      createElement(Button, { label: say('上传备份', 'Upload backup'), icon: 'cloudUpload', busy: busy === 'dav-up', onClick: uploadDav }),
      createElement(Select, {
        value: davName,
        onChange: (event) => setDavName(event.target.value),
        ariaLabel: say('远端备份', 'remote backup'),
        options: [{ value: '', label: say('选择远端备份', 'pick a remote backup') }].concat(davNames.map((name) => ({ value: name, label: name })))
      }),
      createElement(Button, { iconOnly: true, icon: 'refresh', label: say('刷新列表', 'refresh list'), onClick: loadDav }),
      createElement(Button, { label: say('从 WebDAV 恢复', 'Restore from WebDAV'), variant: 'danger', busy: busy === 'dav-down', onClick: restoreDav })
    ),
    backups && backups.length
      ? createElement('div', { className: 'clash-proxy-lib-backups' },
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('历史备份', 'Backups on disk')),
        backups.slice(0, 5).map((entry) => createElement('div', { key: entry.name, className: 'clash-proxy-lib-row', 'data-clash-backup': entry.name },
          createElement('div', { className: 'clash-proxy-lib-main' },
            createElement('span', { className: 'clash-proxy-lib-name' }, entry.name),
            createElement('span', { className: 'clash-proxy-lib-sub' }, formatBytes(entry.bytes) + ' · ' + formatTime(entry.createdAt))
          ),
          createElement(Button, { variant: 'ghost', label: say('恢复', 'Restore'), busy: busy === 'restore-file', onClick: () => restoreFile(entry.name) })
        ))
      )
      : null,
    createElement('input', {
      ref: backupInput,
      type: 'file',
      accept: 'application/json,.json',
      style: { display: 'none' },
      onChange: onPickBackup
    })
  );

  const errorBanner = error ? createElement(Card, {
    title: say('操作失败', 'operation failed'),
    icon: 'shield'
  }, createElement('div', { className: 'clash-proxy-lib-sub' }, error.code + ': ' + error.message)) : null;

  if (!library && !error) return createElement(Loading, { t });

  return createElement('div', { className: 'clash-proxy-lib', 'data-clash-library': '1' },
    errorBanner,
    editorCard,
    subscriptionCard,
    listCard,
    createCard,
    backupCard
  );
}


return __exports(["LIBRARY_STYLE_ID","TYPE_LABELS","LIBRARY_CSS","ensureLibraryStyles","ProfileLibraryPage"]);
  };
  __defs["tabs/profile.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/profile.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { SUB_URL_PATTERN } = __req("core.js");
var { Glyph } = __req("glyphs.js");
var { cx, useResource } = __req("hooks.js");
var { normalizeError, normalizeSubscription } = __req("normalize.js");
var { Button, Card, CardError, Chip, Input, LabelText } = __req("primitives.js");
var { Fragment, createElement, useCallback, useState } = __req("react.js");
var { formatAge } = __req("text.js");
var { apiGet, apiPost, failure } = __req("transport.js");
function SubscriptionPage(props) {
  var t = props.t;
  var [urlValue, setUrlValue] = useState('');
  var [actionError, setActionError] = useState(null);
  var [saving, setSaving] = useState(false);
  var [refreshing, setRefreshing] = useState(false);

  var resource = useResource(useCallback(function () {
    return apiGet('/subscription');
  }, [props.refreshToken]), [props.refreshToken]);

  var subscription = normalizeSubscription(resource.data) || { configured: false, host: '', updatedAt: null, profilePath: '' };
  var host = subscription.host || '';
  var configured = subscription.configured;
  var updatedAge = subscription.updatedAt ? formatAge(t, subscription.updatedAt) : t('noneDash');
  var profileFileName = subscription.profilePath
    ? String(subscription.profilePath).split('/').filter(Boolean).pop() || t('subProfileFileName')
    : t('subProfileFileName');

  function refreshProfile() {
    if (refreshing) return;
    setRefreshing(true);
    setActionError(null);
    apiPost('/subscription/refresh').then(function (result) {
      setRefreshing(false);
      if (result && result.ok) {
        props.notice('success', t('subscriptionUpdated'));
        resource.reload();
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function saveUrl(kind) {
    var url = urlValue.trim();
    if (!SUB_URL_PATTERN.test(url)) {
      setActionError(failure('E_URL', t('urlInvalid')));
      return;
    }
    if (saving) return;
    setSaving(true);
    setActionError(null);
    apiPost('/subscription', { url: url }).then(function (result) {
      if (!result || !result.ok) {
        setSaving(false);
        setActionError(normalizeError(result && result.error));
        return null;
      }
      return apiPost('/subscription/refresh').then(function (refreshResult) {
        setSaving(false);
        if (refreshResult && refreshResult.ok) {
          props.notice('success', kind === 'new' ? t('subCreateDone') : t('subImportDone'));
        } else {
          props.notice('success', t('urlSaved'));
          if (refreshResult && refreshResult.error) {
            setActionError(normalizeError(refreshResult.error));
          }
        }
        setUrlValue('');
        resource.reload();
        props.refreshStatus();
      });
    });
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-sub-toolbar' },
      createElement(Input, {
        value: urlValue,
        onChange: function (event) { setUrlValue(event.target.value); },
        placeholder: t('subUrlLabel'),
        ariaLabel: t('subUrlLabel'),
        mono: true,
        onKeyDown: function (event) {
          if (event && event.key === 'Enter') saveUrl('import');
        }
      }),
      createElement(Button, {
        icon: 'nav-profiles',
        label: t('subImport'),
        busy: saving,
        onClick: function () { saveUrl('import'); }
      }),
      createElement(Button, {
        variant: 'primary',
        icon: 'check',
        label: t('subNew'),
        busy: saving,
        onClick: function () { saveUrl('new'); }
      })
    ),
    createElement(Card, { flush: true },
      createElement('div', { className: cx('clash-proxy-profile', configured ? 'is-configured' : null) },
        createElement('div', { className: 'clash-proxy-profile-top' },
          createElement('span', { className: 'clash-proxy-profile-drag' },
            createElement(Glyph, { name: 'drag', size: 13 })
          ),
          createElement('span', { className: 'clash-proxy-profile-name' },
            configured || host ? profileFileName : t('subEmpty')
          ),
          createElement(Button, {
            small: true,
            iconOnly: true,
            icon: 'refresh',
            label: t('refresh'),
            ariaLabel: t('refresh'),
            busy: refreshing,
            onClick: refreshProfile
          })
        ),
        createElement('div', { className: 'clash-proxy-profile-host' },
          createElement(LabelText, { value: host || t('noneDash'), wrap: true })
        ),
        createElement('div', { className: 'clash-proxy-profile-meta' },
          createElement(Chip, {
            label: configured ? t('subscriptionConfigured') : t('subscriptionNotConfigured'),
            tone: configured ? 'success' : 'warn'
          }),
          createElement('span', null, t('subscriptionUpdatedAt') + ' ' + updatedAge)
        ),
        subscription.profilePath ? createElement('div', { className: 'clash-proxy-profile-path' },
          t('settingsProfilePath') + '  ' + subscription.profilePath) : null,
        createElement('div', { className: 'clash-proxy-profile-usage' }, t('subUsageNote'))
      )
    ),
    createElement('div', { className: 'clash-proxy-ext-grid' },
      createElement(Card, {
        title: t('cardExtMerge'),
        icon: 'nav-settings',
        muted: true,
        actions: createElement(Chip, { label: t('chipMerge'), tone: 'muted' })
      },
        createElement('div', { className: 'clash-proxy-ext-note' }, t('extUnsupported'))
      ),
      createElement(Card, {
        title: t('cardExtScript'),
        icon: 'nav-settings',
        muted: true,
        actions: createElement(Chip, { label: t('chipScript'), tone: 'muted' })
      },
        createElement('div', { className: 'clash-proxy-ext-note' }, t('extUnsupported'))
      )
    )
  );
}

// ------------------------------------------------------------- connections page

return __exports(["SubscriptionPage"]);
  };
  __defs["tabs/proxies.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/proxies.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { MODE_LABEL_KEYS, MODE_VALUES } = __req("core.js");
var { Glyph, failedGroupIcons } = __req("glyphs.js");
var { TunnelsCard } = __req("tabs/tunnels-card.js");
var { groupChildren, groupPlainNodes, groupsByName, includesText, nodeChips } = __req("groups.js");
var { cx, scrollToRef, useResource } = __req("hooks.js");
var { normalizeDelays, normalizeError, normalizeProxies, statusIsOn } = __req("normalize.js");
var { Button, Card, CardError, Chip, DelayPill, EmptyState, Input, LabelText, Loading, Segmented } = __req("primitives.js");
var { copyText } = __req("lib/clipboard.js");
var { Fragment, createElement, useCallback, useEffect, useRef, useState } = __req("react.js");
var { plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");
var { sortNodes, visibleNodeChips } = __req("lib/ordering.js");
var { activeFilter, HEAD_STATE_KEY, headStateOf, headStatesUnder, nextSortType, patchHeadState, readHeadStateStore, withHeadStates, writeHeadStateStore } = __req("lib/head-state.js");
var { createDebouncer, FILTER_DEBOUNCE_MS } = __req("lib/debounce.js");
var { isHttpUrl } = __req("lib/url.js");
var { compileMatcher } = __req("lib/filter.js");
var { matchNode } = __req("lib/node-filter.js");
var { flagChips } = __req("groups.js");
var { ProxyHead } = __req("tabs/proxy-head.js");
function groupNodeDelay(overlay, groupName, node) {
  var bucket = overlay[groupName];
  if (bucket && bucket[node.name] !== undefined) return bucket[node.name];
  return node.delay;
}

function ProxyGroupIcon(props) {
  var icon = props.icon.trim();
  var src = /^https?:\/\//i.test(icon) || /^data:image\//i.test(icon) ? icon
    : icon.startsWith('<svg') ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(icon)
    : '';
  var [failedSource, setFailedSource] = useState('');
  if (!src || failedSource === src || failedGroupIcons.has(src)) return null;
  return createElement('img', {
    className: 'clash-proxy-group-icon',
    src: src,
    alt: '',
    width: 32,
    height: 32,
    referrerPolicy: 'no-referrer',
    onError: function () {
      if (failedGroupIcons.size >= 128) failedGroupIcons.delete(failedGroupIcons.values().next().value);
      failedGroupIcons.add(src);
      setFailedSource(src);
    }
  });
}

function ProxiesPage(props) {
  var t = props.t;
  var [expandedGroups, setExpandedGroups] = useState({});
  var [testing, setTesting] = useState({});
  var [overlay, setOverlay] = useState({});
  var [selecting, setSelecting] = useState(null);
  var [nodeMenu, setNodeMenu] = useState(null);
  var menuTimer = useRef(null);
  useEffect(function () {
    if (!nodeMenu) return;
    function onKey(event) { if (event.key === 'Escape') setNodeMenu(null); }
    function onDown(event) {
      var target = event && event.target;
      if (target && target.closest && target.closest('.clash-proxy-node-menu')) return;
      setNodeMenu(null);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return function () {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [nodeMenu]);
  function openNodeMenu(group, node, x, y) { setNodeMenu({ group: group, node: node, x: x, y: y }); }
  var [focusGroup, setFocusGroup] = useState(null);
  var [actionError, setActionError] = useState(null);
  var [modeBusy, setModeBusy] = useState(false);

  var [globalSort, setGlobalSort] = useState(0);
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
  };
  var [hideUnavailable, setHideUnavailable] = useState({});


  var sectionRefs = useRef({});

  var resource = useResource(useCallback(function () {
    return apiGet('/proxies');
  }, [props.refreshToken]), [props.refreshToken]);

  var proxies = normalizeProxies(resource.data);
  var groups = proxies.groups || [];
  var map = groupsByName(groups);

  var quickMode = (props.status && props.status.clashMode) || 'rule';
  var quickModeOptions = MODE_VALUES.map(function (value) {
    return { value: value, label: t(MODE_LABEL_KEYS[value]) };
  });

  function changeQuickMode(next) {
    if (!next || next === quickMode || modeBusy) return;
    setModeBusy(true);
    setActionError(null);
    apiPost('/rules/mode', { mode: next }).then(function (result) {
      setModeBusy(false);
      if (result && result.ok) {
        props.notice('success', t('modeSwitchDone'));
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function setAllGroups(open) {
    var next = {};
    groups.forEach(function (group) { if (open) next[group.name] = true; });
    setExpandedGroups(next);
  }
  function locateNode(groupName) {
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
  function toggleGroup(name) {
    setExpandedGroups(function (previous) {
      var next = {};
      for (var key in previous) {
        if (Object.prototype.hasOwnProperty.call(previous, key)) next[key] = previous[key];
      }
      next[name] = !previous[name];
      return next;
    });
  }

  function selectNode(groupName, nodeName, currentName) {
    if (selecting || nodeName === currentName) return;
    setSelecting(nodeName);
    setActionError(null);
    apiPost('/proxies/select', { group: groupName, node: nodeName }).then(function (result) {
      setSelecting(null);
      if (result && result.ok) {
        props.notice('success', t('switchDone'));
        resource.reload();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function testGroup(groupName) {
    if (testing[groupName]) return;
    setTesting(function (previous) {
      var next = {};
      for (var key in previous) {
        if (Object.prototype.hasOwnProperty.call(previous, key)) next[key] = previous[key];
      }
      next[groupName] = true;
      return next;
    });
    setActionError(null);
    props.notice('info', t('groupTesting'));
    var groupUrl = String(headOf(groupName).testUrl || '').trim();
    if (groupUrl && !isHttpUrl(groupUrl)) {
      props.notice('warning', t('groupTestUrlInvalid'));
      patchHead(groupName, { textState: 'url' });
      setTesting(function (previous) { var next = Object.assign({}, previous); delete next[groupName]; return next; });
      return;
    }
    apiPost('/proxies/delay', groupUrl ? { group: groupName, url: groupUrl } : { group: groupName }).then(function (result) {
      setTesting(function (previous) {
        var next = {};
        for (var key in previous) {
          if (Object.prototype.hasOwnProperty.call(previous, key)) next[key] = previous[key];
        }
        delete next[groupName];
        return next;
      });
      if (result && result.ok) {
        var delays = normalizeDelays(result.data);
        setOverlay(function (previous) {
          var next = {};
          for (var key in previous) {
            if (Object.prototype.hasOwnProperty.call(previous, key)) next[key] = previous[key];
          }
          next[groupName] = delays;
          return next;
        });
        props.notice('success', t('groupTestDone'));
        resource.reload();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function focusOn(name) {
    if (name === focusGroup) return;
    setFocusGroup(name);
    setExpandedGroups(function (previous) {
      if (previous[name]) return previous;
      var next = {};
      for (var key in previous) {
        if (Object.prototype.hasOwnProperty.call(previous, key)) next[key] = previous[key];
      }
      next[name] = false;
      return next;
    });
    scrollToRef({ current: sectionRefs.current[name] });
  }

  function renderMini(groupName, child) {
    var childGroup = map[groupName];
    var nowText = childGroup ? childGroup.now : '';
    var currentMember = null;
    if (childGroup && Array.isArray(childGroup.nodes)) {
      for (var index = 0; index < childGroup.nodes.length; index += 1) {
        if (childGroup.nodes[index].name === nowText) { currentMember = childGroup.nodes[index]; break; }
      }
    }
    var active = focusGroup === groupName;
    return createElement('button', {
      key: 'mini-' + groupName,
      type: 'button',
      className: cx('clash-proxy-mini', active ? 'is-active' : null),
      onClick: function () { focusOn(groupName); },
      title: t('groupFocusHint')
    },
      createElement('div', { className: 'clash-proxy-mini-name' },
        createElement(LabelText, { value: groupName }),
        headOf(groupName).showType === false ? null : createElement(Chip, { label: (child && child.type) || t('groupChildren'), tone: 'primary' }),
        headOf(groupName).showType === false ? null : flagChips(currentMember).map(function (chip, index) {
          return createElement(Chip, { key: 'mini-flag-' + index, label: chip });
        })
      ),
      createElement('div', { className: 'clash-proxy-mini-meta' },
        headOf(groupName).showType === false ? null : createElement('span', null, t('now')),
        headOf(groupName).showType === false ? null : createElement(LabelText, { value: nowText || t('noneDash'), className: 'clash-proxy-mini-now' }),
        childGroup ? createElement('span', { className: 'clash-proxy-mini-now' },
          String(groupPlainNodes(childGroup, map).length) + ' ' + t('nodesUnit')) : null
      )
    );
  }

  function renderNode(group, node) {
    var selected = group.now === node.name;
    var delay = groupNodeDelay(overlay, group.name, node);
    var busy = selecting === node.name;
    return createElement('button', {
      key: 'node-' + encodeURIComponent(node.name),
      type: 'button',
      className: cx('clash-proxy-node', selected ? 'is-selected' : null),
      'data-clash-node': encodeURIComponent(node.name),
      'data-clash-node-selected': selected ? 'true' : undefined,
      'data-clash-delay': delay === null || delay === undefined || Number(delay) <= 0
        ? '-1'
        : String(Math.round(Number(delay))),
      title: plainLabel(node.name),
      disabled: busy ? true : undefined,
      onClick: function () { selectNode(group.name, node.name, group.now); },
      onContextMenu: function (event) {
        event.preventDefault();
        openNodeMenu(group.name, node.name, event.clientX, event.clientY);
      },
      onTouchStart: function (event) {
        var touch = event.touches && event.touches[0];
        if (!touch) return;
        menuTimer.current = setTimeout(function () {
          openNodeMenu(group.name, node.name, touch.clientX, touch.clientY);
        }, 450);
      },
      onTouchEnd: function () { if (menuTimer.current) { clearTimeout(menuTimer.current); menuTimer.current = null; } },
      onTouchMove: function () { if (menuTimer.current) { clearTimeout(menuTimer.current); menuTimer.current = null; } }
    },
      createElement('div', { className: 'clash-proxy-node-row' },
        createElement(LabelText, { value: node.name, className: 'clash-proxy-node-name', title: plainLabel(node.name) }),
        createElement(DelayPill, { t: t, delay: delay, short: true, className: 'clash-proxy-node-delay' }),
        selected ? createElement('span', { className: 'clash-proxy-node-check' },
          createElement(Glyph, { name: 'check', size: 13 })
        ) : null
      ),
      headOf(group.name).showType === false ? null : createElement('div', { className: 'clash-proxy-node-chips' },
        nodeChips(node).map(function (chip, index) {
          return createElement(Chip, { key: chip + index, label: chip });
        })
      )
    );
  }

  function renderGroup(group) {
    var expanded = !!expandedGroups[group.name];
    var children = groupChildren(group, map);
    var nodes = groupPlainNodes(group, map);
    var head = headOf(group.name);
    var sortType = head.sortType || globalSort;
    if (sortType === 1) nodes = sortNodes(nodes, 'delay', function (node) { return groupNodeDelay(overlay, group.name, node); });
    if (sortType === 2) nodes = sortNodes(nodes, 'name');
    var nodeCount = group.nodes.length;
    var applied = activeFilter(head);
    if (applied || hideUnavailable[group.name]) {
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
    }
    var busy = !!testing[group.name];
    var focused = focusGroup === group.name;
    return createElement('section', {
      key: 'group-' + group.name,
      className: cx('clash-proxy-group', focused ? 'is-focused' : null),
      'data-clash-group': group.name,
      ref: function (element) { sectionRefs.current[group.name] = element; }
    },
      createElement('div', { className: 'clash-proxy-group-head' },
        createElement(ProxyGroupIcon, { icon: group.icon }),
        createElement('div', { className: 'clash-proxy-group-overview' },
          createElement('div', { className: 'clash-proxy-group-title' },
            createElement(LabelText, { value: group.name })
          ),
          createElement('div', { className: 'clash-proxy-group-note' },
            createElement(Chip, { label: group.type || t('noneDash') }),
            createElement(LabelText, { value: group.now || t('noneDash') })
          )
        ),
        createElement('div', { className: 'clash-proxy-group-tools' },
          createElement(Button, { icon: 'target', iconOnly: true, label: t('now'),
            onClick: function () { if (!expanded) toggleGroup(group.name); scrollToRef({ current: sectionRefs.current[group.name] }); } }),
          createElement(Button, { icon: 'wifiTest', iconOnly: true, label: t('groupTestNodes'), busy: busy,
            onClick: function () { testGroup(group.name); } }),
          createElement(Button, { icon: 'directions', iconOnly: true, label: t('groupLocate'), 'data-clash-locate': group.name,
            title: t('groupLocateHint'),
            onClick: function () { locateNode(group.name); } }),
          createElement(Button, { icon: ['sort', 'history', 'sort'][sortType], iconOnly: true,
            label: [t('sortDefault'), t('sortDelay'), t('sortName')][sortType], 'data-clash-group-sort': String(sortType),
            onClick: function () {
              patchHead(group.name, { sortType: nextSortType(headOf(group.name).sortType) });
              if (!expanded) toggleGroup(group.name);
            } }),
          createElement(Button, { icon: head.showType === false ? 'eyeOff' : 'eye', iconOnly: true, label: t('showType'), 'data-clash-show-type': head.showType === false ? 'off' : 'on',
            title: t(head.showType === false ? 'showTypeOff' : 'showTypeOn'),
            onClick: function () { patchHead(group.name, { showType: headOf(group.name).showType === false }); } }),
          createElement(Button, { icon: 'eyeOff', iconOnly: true, label: t('hideUnavailable'),
            onClick: function () {
              setHideUnavailable(Object.assign({}, hideUnavailable, { [group.name]: !hideUnavailable[group.name] }));
              if (!expanded) toggleGroup(group.name);
            } }),
          createElement(Button, { icon: 'broadcast', iconOnly: true, label: 'UDP', disabled: true,
            title: t('udpUnsupported'), 'data-clash-udp': 'unsupported' }),
          createElement(Button, { icon: 'eye', iconOnly: true, label: expanded ? t('groupCollapse') : t('groupExpand'),
            onClick: function () { toggleGroup(group.name); } }),
          createElement(Button, { icon: head.textState === 'url' ? 'eyeOff' : 'wifiTest', iconOnly: true, label: t('groupTestUrl'), 'data-clash-test-url': head.textState === 'url' ? 'open' : 'closed',
            title: t('groupTestUrlHint'),
            onClick: function () {
              if (!expanded) toggleGroup(group.name);
              patchHead(group.name, { textState: headOf(group.name).textState === 'url' ? null : 'url' });
            } }),
          createElement(Button, { icon: 'search', iconOnly: true, label: t('findNode'),
            onClick: function () {
              if (!expanded) toggleGroup(group.name);
              if (headOf(group.name).textState === 'filter') closeFilter(group.name);
              else patchHead(group.name, { textState: 'filter' });
            } }),
          createElement('span', { className: 'clash-proxy-group-badge' }, nodes.length === nodeCount ? String(nodeCount) : nodes.length + ' / ' + nodeCount),
          createElement(Button, { icon: expanded ? 'chevronUp' : 'chevronDown', iconOnly: true,
            label: expanded ? t('groupCollapse') : t('groupExpand'), onClick: function () { toggleGroup(group.name); } })
        )
      ),
      expanded && head.textState === 'filter' ? createElement(Input, {
        value: typeof filterDrafts[group.name] === 'string' ? filterDrafts[group.name] : head.filterText,
        placeholder: t('findNode'), ariaLabel: t('findNode'), title: t('nodeQueryHint'), 'data-clash-filter': group.name,
        onChange: function (event) { writeFilter(group.name, event.target.value); }
      }) : null,
      expanded && head.textState === 'url' ? createElement(Input, {
        value: head.testUrl || '', placeholder: t('groupTestUrlPlaceholder'), ariaLabel: t('groupTestUrl'), title: t('groupTestUrlHint'),
        onChange: function (event) { patchHead(group.name, { testUrl: event.target.value }); }
      }) : null,
      expanded && children.length ? createElement('div', { className: 'clash-proxy-subgrid' },
        children.map(function (child) { return renderMini(child.name, child); })
      ) : null,
      expanded ? (nodes.length
        ? createElement('div', { className: 'clash-proxy-node-grid' },
          nodes.map(function (node) { return renderNode(group, node); })
        )
        : createElement(EmptyState, { t: t, text: t('groupEmpty') })) : null
    );
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-page-actions' },
      props.status && props.status.clashMode && props.status.clashMode !== 'rule'
        ? createElement(Chip, { tone: 'warning', 'data-clash-mode-note': props.status.clashMode,
          label: props.status.clashMode === 'global' ? t('modeNoteGlobal') : t('modeNoteDirect') })
        : null,
      createElement(Button, { variant: 'ghost', icon: 'chevronDown', label: t('groupExpandAll'), 'data-clash-expand-all': '1',
        onClick: function () { setAllGroups(true); } }),
      createElement(Button, { variant: 'ghost', icon: 'chevronUp', label: t('groupCollapseAll'), 'data-clash-collapse-all': '1',
        onClick: function () { setAllGroups(false); } })
    ),
    createElement(ProxyHead, { t: t, lang: props.lang, groups: groups, map: map, headOf: headOf, onFocus: focusOn, focusedName: focusGroup }),
    nodeMenu ? createElement('div', {
      className: 'clash-proxy-node-menu',
      style: { left: nodeMenu.x + 'px', top: nodeMenu.y + 'px' },
      'data-clash-node-menu': nodeMenu.node
    },
      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',
        onClick: function () {
          apiPost('/proxies/delay', { group: nodeMenu.group, name: nodeMenu.node }).then(function () { props.refresh(); });
          setNodeMenu(null);
        } }, t('nodeMenuTest')),
      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',
        onClick: function () {
          copyText(plainLabel(nodeMenu.node)).then(function (okay) {
            if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? t('nodeMenuCopied') : t('copyFailed'));
          });
          setNodeMenu(null);
        } }, t('nodeMenuCopy')),
      createElement('button', { type: 'button', className: 'clash-proxy-node-menu-item',
        onClick: function () { selectNode(nodeMenu.group, nodeMenu.node, ''); setNodeMenu(null); } }, t('nodeMenuSelect'))
    ) : null,
    createElement('div', { className: 'clash-proxy-page-tools clash-proxy-page-actions' },
      createElement(Segmented, {
        small: true,
        options: quickModeOptions,
        value: quickMode,
        onChange: changeQuickMode,
        disabled: modeBusy,
        ariaLabel: t('settingsClashMode')
      }),
      createElement(Button, {
        icon: ['sort', 'history', 'sort'][globalSort],
        label: [t('sortDefault'), t('sortDelay'), t('sortName')][globalSort],
        onClick: function () { setGlobalSort((globalSort + 1) % 3); }
      })
    ),
    createElement(Card, {
      title: t('cardProxies'),
      subtitle: t('cardProxiesHint'),
      icon: 'nav-proxies',
      actions: resource.loading ? createElement(Loading, { t: t }) : null,
      flush: true,
      className: 'clash-proxy-groups-card'
    },
      resource.error ? createElement('div', { className: 'clash-proxy-card-body' },
        createElement(CardError, { t: t, error: resource.error, onDismiss: function () { resource.setError(null); } })
      ) : null,
      resource.loading && !resource.data ? createElement('div', { className: 'clash-proxy-card-body' },
        createElement(Loading, { t: t })
      ) : null,
      !resource.loading && !resource.error && !groups.length
        ? createElement('div', { className: 'clash-proxy-card-body' },
          createElement(EmptyState, { t: t, text: props.status && !statusIsOn(props.status) ? t('proxiesHintStopped') : t('proxiesEmpty') })
        ) : null,
      groups.filter(function (group) {
        return quickMode !== 'rule' || group.name !== 'GLOBAL' || groups.length === 1;
      }).map(renderGroup)
    )
  );
}

// ------------------------------------------------------------- subscription page

return __exports(["groupNodeDelay","ProxyGroupIcon","ProxiesPage"]);
  };
  __defs["tabs/proxy-head.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { createElement, useMemo, useState } = __req("react.js");
var { Card, Chip, DelayPill, EmptyState, Segmented, Button } = __req("primitives.js");
var { clampDelay } = __req("lib/ordering.js");
var { headStateHint } = __req("lib/head-state.js");

const HEAD_STYLE_ID = 'clash-proxy-head-styles';
const HEAD_CSS = `
.clash-proxy-head-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; max-height: 268px; overflow-y: auto; }
.clash-proxy-head-row { display: flex; align-items: center; gap: 8px; font-size: 12px; width: 100%; padding: 4px 6px; border: 0; border-radius: 6px; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.clash-proxy-head-row:hover { background: var(--bg-hover); }
.clash-proxy-head-row.is-focused { background: var(--clash-primary-fill); }
.clash-proxy-head-name { font-weight: 600; }
.clash-proxy-head-muted { color: var(--text-secondary); }
.clash-proxy-head-state { margin-left: auto; font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
`;

function ensureHeadStyles(doc) {
  const target = doc || (typeof document === 'undefined' ? null : document);
  if (!target || !target.head) return;
  if (target.getElementById(HEAD_STYLE_ID)) return;
  const style = target.createElement('style');
  style.id = HEAD_STYLE_ID;
  style.textContent = HEAD_CSS;
  target.head.appendChild(style);
}

const stateHint = headStateHint;

function ProxyHead(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  ensureHeadStyles();
  const headOf = typeof props.headOf === 'function' ? props.headOf : () => ({});
  const onFocus = typeof props.onFocus === 'function' ? props.onFocus : null;
  const groups = Array.isArray(props.groups) ? props.groups : [];
  const [scope, setScope] = useState('select');
  const chosen = useMemo(() => {
    const pick = (type) => groups.filter((group) => group.type === type);
    if (scope === 'all') return groups;
    return pick(scope);
  }, [groups, scope]);

  const options = [
    { value: 'select', label: say('选择器', 'Selectors') },
    { value: 'url-test', label: say('自动', 'Auto') },
    { value: 'all', label: say('全部', 'All') },
  ];

  return createElement(Card, {
    title: say('当前代理', 'Current proxy'),
    icon: 'nav-proxies',
    actions: createElement(Segmented, {
      small: true,
      value: scope,
      options,
      ariaLabel: say('分组类型', 'Group filter'),
      onChange: setScope,
    }),
  },
    chosen.length
      ? createElement('div', { className: 'clash-proxy-head-grid', 'data-clash-head-grid': String(chosen.length) }, chosen.map((group) => {
        const nodes = props.map && props.map[group.name];
        const current = group.now || '';
        const node = nodes && nodes.get ? nodes.get(current) : (nodes || {})[current];
        const delay = node && typeof node.delay === 'number' ? clampDelay(node.delay) : 0;
        const head = headOf(group.name) || {};
        const hint = stateHint(head, say);
        return createElement('button', {
          type: 'button',
          className: 'clash-proxy-head-row' + (props.focusedName === group.name ? ' is-focused' : ''),
          'data-clash-head': group.name,
          title: say('定位到该分组', 'Jump to this group'),
          onClick: onFocus ? () => onFocus(group.name) : undefined,
        },
          createElement('span', { className: 'clash-proxy-head-muted' }, group.type === 'url-test' ? say('自动', 'Auto') : ''),
          createElement('span', { className: 'clash-proxy-head-name' }, group.name),
          createElement('span', { className: 'clash-proxy-head-muted' }, '→'),
          createElement('span', { className: 'clash-proxy-head-name' }, current || say('未选择', 'none')),
          hint ? createElement('span', { className: 'clash-proxy-head-state' }, hint) : null,
          createElement(DelayPill, { delay, t: props.t })
        );
      }))
      : createElement(EmptyState, { t: props.t, text: say('没有可展示的代理组', 'no groups to show') }),
  );
}

return __exports(["HEAD_STYLE_ID","HEAD_CSS","ensureHeadStyles","ProxyHead"]);
  };
  __defs["tabs/rule-providers.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { createElement, useCallback, useState } = __req("react.js");
var { useResource } = __req("hooks.js");
var { apiGet, apiRequest } = __req("transport.js");
var { Button, Card, CardError, Chip, EmptyState, Loading } = __req("primitives.js");
var { formatAge } = __req("text.js");

const PROVIDERS_STYLE_ID = 'clash-proxy-providers-styles';
const PROVIDERS_CSS = `
.clash-proxy-providers { display: flex; flex-direction: column; }
.clash-proxy-provider-row { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-bottom: 1px solid var(--divider-color); font-size: 12px; }
.clash-proxy-provider-name { font-weight: 600; }
.clash-proxy-provider-muted { color: var(--text-secondary); }
`;

function ensureProviderStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(PROVIDERS_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PROVIDERS_STYLE_ID;
  style.textContent = PROVIDERS_CSS;
  document.head.appendChild(style);
}

function RuleProvidersCard(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  ensureProviderStyles();
  const t = props.t;
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const resource = useResource(useCallback(function () {
    return apiGet('/rules/providers');
  }, [props.refreshToken]), [props.refreshToken]);
  const items = (resource.data && resource.data.items) || [];

  function update(name) {
    setBusy(name);
    apiRequest('/rules/providers/' + encodeURIComponent(name), { method: 'PUT', body: {} })
      .then(() => { resource.refresh(); return null; })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  return createElement(Card, {
    title: say('规则提供者', 'Rule providers'),
    icon: 'nav-rules',
    actions: resource.loading ? createElement(Loading, { t: t }) : createElement(Button, {
      iconOnly: true,
      icon: 'refresh',
      label: say('刷新', 'Refresh'),
      onClick: function () { resource.refresh(); },
    }),
  },
    error ? createElement(CardError, { t: t, error: error, onDismiss: function () { setError(null); } }) : null,
    items.length ? createElement('div', { className: 'clash-proxy-providers' }, items.map((item) => createElement('div', {
      key: item.name,
      className: 'clash-proxy-provider-row',
      'data-clash-provider': item.name,
    },
      createElement('span', { className: 'clash-proxy-provider-name' }, item.name),
      createElement(Chip, { tone: 'primary', label: item.type || 'file' }),
      item.behavior ? createElement('span', { className: 'clash-proxy-provider-muted' }, item.behavior) : null,
      createElement('span', { className: 'clash-proxy-provider-muted' }, say('规则 ', 'rules ') + item.count),
      createElement('span', { className: 'clash-proxy-provider-muted' }, item.updatedAt ? formatAge(t, Date.parse(item.updatedAt)) : t('noneDash')),
      createElement(Button, {
        label: say('更新', 'Update'),
        variant: 'ghost',
        busy: busy === item.name,
        onClick: function () { update(item.name); },
      })
    ))) : createElement(EmptyState, { t: t, text: say('没有规则提供者（使用本地规则）', 'no providers configured') }),
  );
}

return __exports(["PROVIDERS_STYLE_ID","PROVIDERS_CSS","ensureProviderStyles","RuleProvidersCard"]);
  };
  __defs["tabs/rules.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/rules.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { cx, useResource } = __req("hooks.js");
var { normalizeRules } = __req("normalize.js");
var { Card, Select } = __req("primitives.js");
var { effectiveFilter } = __req("lib/ordering.js");
var { filterRules } = __req("lib/filter.js");
var { createElement, useCallback, useEffect, useState } = __req("react.js");
var { InboxState, SearchFilter, filterMatcher } = __req("tabs/connections.js");
var { plainLabel } = __req("text.js");
var { apiGet } = __req("transport.js");
var { RuleProvidersCard } = __req("tabs/rule-providers.js");
function RulesPage(props) {
  var t = props.t;
  var [query, setQuery] = useState(props.ruleQuery || '');
  useEffect(function () {
    if (props.ruleQuery) setQuery(props.ruleQuery);
  }, [props.ruleQuery]);
  var [typeFilter, setTypeFilter] = useState('');
  var [flags, setFlags] = useState({});
  var resource = useResource(useCallback(function () {
    return apiGet('/rules');
  }, [props.refreshToken]), [props.refreshToken]);
  var rules = normalizeRules(resource.data, props.status).rules || [];
  var matches = filterMatcher(query, flags);
  var types = [];
  rules.forEach(function (rule) { if (rule.type && types.indexOf(rule.type) < 0) types.push(rule.type); });
  types.sort();
  var activeType = effectiveFilter(types, typeFilter);
  var filtered = filterRules(rules, { query: query, flags: flags, type: activeType });
  var colors = ['var(--clash-primary)', 'var(--clash-secondary)', '#0288d1', '#ff9500', '#06943d'];

  return [
    createElement(RuleProvidersCard, { key: 'providers', t: t, lang: props.lang, refreshToken: props.refreshToken }),
    createElement(Card, { key: 'rules', flush: true, className: 'clash-proxy-rules-card' },
    createElement('div', { className: 'clash-proxy-list-filter' },
      createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),
      createElement(Select, { value: typeFilter, ariaLabel: t('ruleTypeFilter'),
        options: [{ value: '', label: t('ruleTypeAll') }].concat(types.map(function (type) { return { value: type, label: plainLabel(type) }; })),
        onChange: function (event) { setTypeFilter(event.target.value); } }),
      createElement('span', { className: 'clash-proxy-rule-count', 'data-clash-rule-count': String(filtered.length) },
        filtered.length + ' / ' + rules.length)
    ),
    filtered.map(function (rule, index) {
      var proxy = rule.proxy || '';
      var checksum = proxy.split('').reduce(function (sum, character) { return sum + character.charCodeAt(0); }, 0);
      var color = proxy === 'DIRECT' ? 'inherit' : /^REJECT/.test(proxy) ? '#f44336' : colors[checksum % colors.length];
      return createElement('div', {
        key: 'rule-' + rule.index, 'data-clash-rule': String(rule.index),
        className: cx('clash-proxy-rule-row', rule.disabled ? 'is-disabled' : null)
      },
        createElement('span', { className: 'clash-proxy-rule-number' }, index + 1),
        createElement('div', null,
          createElement('div', { className: 'clash-proxy-rule-value' }, plainLabel(rule.payload || t('noneDash'))),
          createElement('span', { className: 'clash-proxy-rule-kind' }, plainLabel(rule.type)),
          createElement('span', { style: { color: color } }, plainLabel(proxy))
        )
      );
    }),
    !filtered.length
      ? createElement(InboxState, { text: resource.error ? resource.error.message : resource.loading ? t('loading') : query ? t('ruleNoMatch') + ': ' + query : t('emptyInbox') })
      : null
  )];
}

// ------------------------------------------------------------- logs page

return __exports(["RulesPage"]);
  };
  __defs["tabs/settings.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/settings.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { CONFIG_LOG_LEVEL_OPTIONS } = __req("core.js");
var { Glyph } = __req("glyphs.js");
var { includesText } = __req("groups.js");
var { cx, noop, useResource } = __req("hooks.js");
var { checkLabelKey, normalizeConfig, normalizeDiagnose, normalizeError, normalizeTraffic } = __req("normalize.js");
var { Banner, Button, Card, CardError, Chip, EmptyState, Input, Loading, Row, Segmented, Select, Switch } = __req("primitives.js");
var { Fragment, createElement, useCallback, useEffect, useMemo, useState } = __req("react.js");
var { CoreRow } = __req("tabs/core-row.js");
var { NAV_ITEMS } = __req("core.js");
var { TestSitesEditor } = __req("tabs/test-sites-editor.js");
var { formatMemory, formatTime, plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");
var { exportJson } = __req("lib/download.js");
var { copyText } = __req("lib/clipboard.js");
var { dirOfFile } = __req("lib/paths.js");
var { buildPayload: buildPayloadFromForm, formFromConfig: settingsFormFromConfig, splitNoProxyList: settingsSplitNoProxyList, validateForm } = __req("lib/settings-form.js");
function formFromConfig(config) {
  return settingsFormFromConfig(config);
}

function splitNoProxyList(text) {
  return settingsSplitNoProxyList(text);
}

function copyPath(props, config, kind, t) {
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
}

function copyEndpoint(props, t, port, lang) {
  var url = port ? 'http://127.0.0.1:' + port : '';
  if (!url) { if (props.notice) props.notice('warning', lang === 'zh' ? '端口尚未分配' : 'port not assigned'); return; }
  var label = lang === 'zh' ? '已复制 ' + url : 'copied ' + url;
  try {
    if (navigator && navigator.clipboard) navigator.clipboard.writeText(url);
  } catch (error) {}
  if (props.notice) props.notice('success', label);
}

function SettingsPage(props) {
  var t = props.t;
  var status = props.status;
  var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);
  var system = systemResource.data || null;
  var [settingsQuery, setSettingsQuery] = useState('');
  var showNotice = props.notice || noop;
  var [busy, setBusy] = useState('');
  var [initial, setInitial] = useState(null);
  var [form, setForm] = useState(null);
  var [validation, setValidation] = useState(null);
  var [saveError, setSaveError] = useState(null);
  var [diagnose, setDiagnose] = useState(null);
  var [diagnoseError, setDiagnoseError] = useState(null);
  var [diagnoseAt, setDiagnoseAt] = useState(null);

  var resource = useResource(useCallback(function () {
    return apiGet('/config');
  }, [props.refreshToken]), [props.refreshToken]);

  var coreRecorded = !!(resource.data && resource.data.binaryRecord && Array.isArray(resource.data.binaryRecord.versions) && resource.data.binaryVersion && resource.data.binaryRecord.versions.indexOf(resource.data.binaryVersion) >= 0);
  var coreBehind = Boolean(props.status && props.status.kernelVersion && resource.data && resource.data.binaryVersion && props.status.kernelVersion !== resource.data.binaryVersion);

  var trafficResource = useResource(useCallback(function () {
    return apiGet('/traffic');
  }, [props.refreshToken]), [props.refreshToken]);

  useEffect(function () {
    if (!resource.data) return;
    var normalized = normalizeConfig(resource.data);
    if (!normalized) return;
    setInitial(normalized);
    setForm(formFromConfig(normalized));
    setValidation(null);
    setSaveError(null);
  }, [resource.data]);

  var editable = initial && initial.editableFields.length ? initial.editableFields : [];

  function isEditable(key) {
    return !editable.length || editable.indexOf(key) >= 0;
  }

  function updateField(key, value) {
    setForm(function (previous) {
      if (!previous) return previous;
      var next = Object.assign({}, previous);
      next[key] = value;
      return next;
    });
    setValidation(null);
  }

  var dirtyPaths = useMemo(function () {
    if (!form || !initial) return [];
    var base = formFromConfig(initial);
    return Object.keys(base).filter(function (key) {
      return form[key] !== base[key];
    });
  }, [form, initial]);

  var dirty = dirtyPaths.length > 0;

  useEffect(function () {
    if (props.onDirtyChange) props.onDirtyChange(dirty);
    return undefined;
  }, [dirty]);

  function validate() {
    return validateForm(form, t);
  }

  function buildPayload() {
    return buildPayloadFromForm(form, initial, isEditable);
  }

  var save = useCallback(function () {
    if (!form || !initial || busy) return;
    var problems = validate();
    if (problems.length) {
      setValidation(problems);
      return;
    }
    setValidation(null);
    setSaveError(null);
    var payload = buildPayload();
    if (!Object.keys(payload).length) {
      showNotice('success', t('settingsNoChanges'));
      return;
    }
    setBusy('save');
    apiPost('/config', payload).then(function (result) {
      setBusy('');
      if (!result || !result.ok) {
        setSaveError(normalizeError(result && result.error));
        showNotice('error', (result && result.error && result.error.message) || t('errorTitle'));
        return;
      }
      var normalized = normalizeConfig(result.data);
      if (normalized) {
        setInitial(normalized);
        setForm(formFromConfig(normalized));
      }
      showNotice('success', t('settingsSaved'));
      if (props.refresh) props.refresh();
    });
  }, [form, initial, busy, t, showNotice]);

  useEffect(function () {
    if (props.registerSave) props.registerSave(save);
    return function () {
      if (props.registerSave) props.registerSave(null);
    };
  }, [save]);

  function reloadForm() {
    if (!initial) return;
    setForm(formFromConfig(initial));
    setValidation(null);
    setSaveError(null);
  }

  function runDiagnose() {
    if (busy) return;
    setBusy('diagnose');
    setDiagnoseError(null);
    apiGet('/diagnose?lines=100').then(function (result) {
      setBusy('');
      if (!result || !result.ok) {
        setDiagnoseError(normalizeError(result && result.error));
        return;
      }
      setDiagnose(normalizeDiagnose(result.data));
      setDiagnoseAt(Date.now());
    });
  }

  if (!form || !initial) {
    return createElement(Card, null,
      resource.error ? createElement(CardError, {
        t: t,
        error: resource.error,
        onDismiss: function () { resource.setError(null); }
      }) : null,
      resource.loading ? createElement(Loading, { t: t }) : null,
      !resource.loading && !resource.error ? createElement(EmptyState, { t: t, text: t('emptyGeneric') }) : null,
      resource.error ? createElement(Button, { label: t('retry'), small: true, onClick: resource.reload }) : null
    );
  }

  function readonlySwitch(labelKey, reasonKey) {
    var reason = t(reasonKey || 'notSupportedHere');
    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: reason,
      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey), title: reason }) });
  }

  function settingsCard(titleKey, rows) {
    var title = t(titleKey);
    var query = settingsQuery.trim();
    var visible = query && !includesText(title, query) ? rows.filter(function (row) {
      return includesText(row.props.label, query);
    }) : rows;
    return visible.length ? createElement(Card, { title: title },
      createElement('div', { className: 'clash-proxy-rows' }, visible)
    ) : null;
  }

  function selectRow(field, options, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Select, {
        value: form[field],
        ariaLabel: t(labelKey),
        disabled: !isEditable(field) || !!busy,
        options: options.map(function (option) {
          return { value: option.value, label: t(option.labelKey) };
        }),
        onChange: function (event) { updateField(field, event.target.value); }
      })
    });
  }

  function unsupportedRow(labelKey, reasonKey) {
    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: t(reasonKey || 'notSupportedHere'),
      control: createElement(Chip, { label: t('notSupportedHere'), tone: 'warning', title: t(reasonKey || 'notSupportedHere') }) });
  }

  function textRow(field, labelKey, hintKey, mono) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Input, {
        value: form[field],
        mono: mono,
        disabled: !isEditable(field) || !!busy,
        ariaLabel: t(labelKey),
        onChange: function (event) { updateField(field, event.target.value); }
      })
    });
  }

  function segmentedRow(field, options, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Segmented, {
        small: true,
        value: form[field],
        ariaLabel: t(labelKey),
        disabled: !!busy,
        options: options.map(function (item) {
          return { value: item.value, label: t(item.labelKey) };
        }),
        onChange: function (value) { updateField(field, value); }
      })
    });
  }

  function switchRow(field, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Switch, {
        checked: !!form[field],
        ariaLabel: t(labelKey),
        disabled: !!busy,
        onChange: function () { updateField(field, !form[field]); }
      })
    });
  }

  var traffic = normalizeTraffic(trafficResource.data);
  var memoryText = formatMemory(traffic.memoryBytes) || t('noneDash');
  if (traffic.memoryBytes && traffic.memoryLimitBytes) {
    memoryText = formatMemory(traffic.memoryBytes) + ' / ' + formatMemory(traffic.memoryLimitBytes);
  }
  var diagOk = diagnose && diagnose.checks.length && diagnose.checks.every(function (check) { return check.ok; });
  var diagBody = [];
  if (diagnoseError) {
    diagBody.push(createElement(CardError, {
      key: 'err',
      t: t,
      error: diagnoseError,
      onDismiss: function () { setDiagnoseError(null); }
    }));
  } else if (!diagnose) {
    diagBody.push(createElement(EmptyState, { key: 'idle', t: t, text: t('settingsDiagIdle') }));
  } else {
    diagBody.push(createElement('div', { key: 'meta', className: 'clash-proxy-diag-meta' },
      createElement(Chip, {
        label: diagOk ? t('settingsDiagAllOk') : t('settingsDiagHasFail'),
        tone: diagOk ? 'success' : 'error'
      }),
      createElement('span', { className: 'clash-proxy-muted' },
        t('settingsDiagAt') + ' ' + (formatTime(diagnose.generatedAt) || formatTime(diagnoseAt) || t('noneDash')))
    ));
    if (diagnose.lastError) {
      diagBody.push(createElement('div', { key: 'lastError', className: 'clash-proxy-banner-msg' },
        diagnose.lastError.code + ' ' + diagnose.lastError.message));
    }
    diagBody = diagBody.concat(diagnose.checks.map(function (check) {
      var labelKey = checkLabelKey(check.name);
      return createElement('div', {
        key: check.name,
        className: 'clash-proxy-check-row',
        'data-clash-check': check.name,
        'data-clash-check-ok': check.ok ? 'true' : 'false'
      },
        createElement('span', {
          className: cx('clash-proxy-check-icon', check.ok ? 'is-ok' : 'is-fail')
        },
          createElement(Glyph, { name: check.ok ? 'check' : 'close', size: 12 })
        ),
        createElement('span', { className: 'clash-proxy-check-name' }, labelKey ? t(labelKey) : plainLabel(check.name)),
        createElement('span', { className: 'clash-proxy-check-detail' }, plainLabel(check.detail) || t('noneDash'))
      );
    }));
  }

  if (diagnose && diagnose.logEntries && diagnose.logEntries.length) {
    diagBody.push(createElement('div', { key: 'logs', className: 'clash-proxy-diag-logs' },
      createElement('span', { className: 'clash-proxy-muted' }, t('settingsDiagLogs')),
      diagnose.logEntries.slice(-6).map(function (entry, index) {
        return createElement('div', { key: 'log-' + index, className: 'clash-proxy-diag-log', 'data-clash-diag-log': entry.level },
          createElement('span', { className: 'clash-proxy-diag-log-scope' }, entry.scope || t('noneDash')),
          createElement('span', { className: 'clash-proxy-diag-log-level' }, entry.level.toUpperCase()),
          createElement('span', { className: 'clash-proxy-diag-log-msg' }, plainLabel(entry.message))
        );
      })
    ));
  }
  return createElement(Fragment, null,
    validation ? createElement(Banner, {
      tone: 'error',
      title: t('settingsInvalidTitle'),
      message: validation.join('; ')
    }) : null,
    saveError ? createElement(CardError, {
      t: t,
      error: saveError,
      onDismiss: function () { setSaveError(null); }
    }) : null,
    createElement('div', { className: 'clash-proxy-page-actions clash-proxy-settings-search' },
      createElement(Input, { value: settingsQuery, placeholder: t('searchSettings'), ariaLabel: t('searchSettings'),
        onChange: function (event) { setSettingsQuery(event.target.value); } })
    ),
    createElement('div', { className: cx('clash-proxy-settings', settingsQuery.trim() ? 'is-filtered' : null) },
      createElement('div', { className: 'clash-proxy-settings-column' },
        settingsCard('systemSettings', [
          createElement(Row, { key: 'runningMode', settings: true, label: t('runningMode'), control: createElement('span', { className: 'clash-proxy-settings-value' }, status ? (status.state === 'running' ? 'Sidecar' : status.state === 'external' ? 'External' : t('disabled')) : t('noneDash')) }),
          createElement(Row, { key: 'platform', settings: true, label: t('fieldSystem'), control: createElement('span', { className: 'clash-proxy-settings-value' }, system ? system.platform + ' ' + system.arch : t('noneDash')) }),
          readonlySwitch('tunMode', 'reasonTun'), readonlySwitch('systemProxy', 'reasonSystemProxy'),
          switchRow('autoStart', 'settingsAutoStart'), readonlySwitch('silentLaunch', 'reasonSilentLaunch')
        ]),
        settingsCard('clashSettings', [
          readonlySwitch('lanAccess', 'reasonLanAccess'), readonlySwitch('dnsOverride', 'reasonDns'), switchRow('ipv6', 'ipv6'), switchRow('unifiedDelay', 'unifiedDelay'),
          selectRow('logLevel', CONFIG_LOG_LEVEL_OPTIONS, 'settingsLogLevel'),
          textRow('mixedPort', 'fieldMixedPort', null, true),
          textRow('testUrl', 'fieldTestUrl', 'fieldTestUrlHint', true),
          createElement(Row, { key: 'testSites', settings: true, label: t('fieldTestSites'), hint: t('fieldTestSitesHint'), control: createElement(TestSitesEditor, { t: t, sites: form.testSites || [], disabled: !!busy, onChange: function (next) { updateField('testSites', next); } }) }),
          createElement(Row, { key: 'external', settings: true, label: t('externalController'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: props.status && props.status.controllerPort ? 'http://127.0.0.1:' + props.status.controllerPort : t('configure'), onClick: function () { copyEndpoint(props, t, props.status && props.status.controllerPort, props.lang); } }) }),
          createElement(Row, { key: 'webui', settings: true, label: t('webInterface'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: 'http://127.0.0.1:' + ((props.status && props.status.mixedPort) || 0), onClick: function () { copyEndpoint(props, t, (props.status && props.status.mixedPort) || 0, props.lang); } }) }),
          createElement(CoreRow, { key: 'core', t: t, lang: props.lang, status: props.status, refresh: props.refresh }),
          createElement(Row, { key: 'geo', settings: true, label: t('updateGeoData'), control: createElement(Button, { variant: 'ghost', label: t('update'),
            onClick: function () {
              apiPost('/geo/update', {}).then(function (result) {
                if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('geoUpdated') : t('geoUpdateFailed'));
              });
            } }), }),
          createElement(Row, { key: 'tunnels', settings: true, label: t('trafficTunnels'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: function () { if (props.navigate) props.navigate('proxies'); } }) })
        ])
      ),
      createElement('div', { className: 'clash-proxy-settings-column' },
        settingsCard('basicSettings', [
          createElement(Row, { key: 'language', settings: true, label: t('language'),
            control: createElement(Select, { value: props.lang, ariaLabel: t('language'),
              options: [{ value: 'zh', label: '简体中文' }, { value: 'en', label: 'English' }],
              onChange: function (event) { props.changeLang(event.target.value); } }) }),
          createElement(Row, { key: 'theme', settings: true, label: t('theme'),
            control: createElement(Segmented, { value: props.theme === 'system' ? 'light' : props.theme, ariaLabel: t('theme'), onChange: props.changeTheme,
              options: [{ value: 'light', label: t('themeLight') }, { value: 'dark', label: t('themeDark') }, { value: 'system', label: t('themeSystem') }] }) }),
          createElement(Row, { key: 'copyEnvType', settings: true, label: t('copyEnvType'), hint: t('copyEnvHint'), control: createElement(Select, {
            value: 'none', ariaLabel: t('copyEnvType'),
            options: envShells().map(function (shell) { return { value: shell, label: shell === 'none' ? t('copyEnvNone') : shell }; }),
            onChange: function (event) {
              var shell = event.target.value;
              if (shell === 'none') return;
              var port = (props.status && props.status.mixedPort) || 0;
              if (!port) { if (props.notice) props.notice('warning', t('configure')); return; }
              copyText(envExports(port, shell)).then(function (okay) {
                if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? t('copyEnvDone') : t('copyEnvFailed'));
              });
            }
          }) }),
          createElement(Row, { key: 'startPage', settings: true, label: t('startPage'), control: createElement(Select, {
            value: form.startPage || 'home', ariaLabel: t('startPage'),
            options: NAV_ITEMS.map(function (item) { return { value: item.id, label: t(item.labelKey) }; }),
            onChange: function (event) { updateField('startPage', event.target.value); }
          }) }),
          textRow('startupScript', 'fieldStartupScript', 'fieldStartupScriptHint', true),
          textRow('autoBackupHours', 'fieldAutoBackup', 'fieldAutoBackupHint', true),
          textRow('scriptTimeoutMs', 'fieldScriptTimeout', 'fieldScriptTimeoutHint', true),
          createElement(Row, { key: 'accentColor', settings: true, label: t('fieldAccentColor'), hint: t('fieldAccentColorHint'),
            control: createElement(Input, {
              value: form.accentColor || '', placeholder: '#0A84FF', ariaLabel: t('fieldAccentColor'), mono: true,
              onChange: function (event) { updateField('accentColor', event.target.value); }
            }) }),
          createElement(Row, { key: 'railCollapsed', settings: true, label: t('fieldRailCollapsed'), hint: t('fieldRailCollapsedHint'),
            control: createElement(Switch, { checked: !!form.railCollapsed, ariaLabel: t('fieldRailCollapsed'),
              onChange: function (event) { updateField('railCollapsed', event.target.checked); } }) }),
          createElement(Row, { key: 'backupNow', settings: true, label: t('backupNow'),
            control: createElement(Button, { variant: 'ghost', label: t('backupNowAction'),
              onClick: function () {
                apiPost('/backup', {}).then(function (result) {
                  if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('backupDone') : t('backupFailed'));
                });
              } }) }),
          unsupportedRow('miscSettings'),
          unsupportedRow('hotkeySettings')
        ]),
        settingsCard('advancedSettings', [
          createElement(Row, { key: 'backup', settings: true, label: t('backupSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('open'), onClick: function () { if (props.navigate) props.navigate('subscription'); } }) }),
          createElement(Row, { key: 'config', settings: true, label: t('currentConfig'), control: createElement('span', { className: 'clash-proxy-settings-value' }, t('settingsRuntimePath')) }),
          createElement(Row, { key: 'configDir', settings: true, label: t('configDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'config', t); } }) }),
          createElement(Row, { key: 'coreDir', settings: true, label: t('coreDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'core', t); } }) }),
          createElement(Row, { key: 'logsDir', settings: true, label: t('logsDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'logs', t); } }) }),
          createElement(Row, { key: 'updates', settings: true, label: t('checkUpdates'), control: createElement(Button, {
            variant: 'ghost',
            label: coreBehind ? (coreRecorded ? t('coreReady') : t('coreAvailable')) : t('coreLatest'),
            onClick: function () {
              if (!coreBehind) { if (props.refresh) props.refresh(); if (props.notice) props.notice('info', t('coreLatest')); return; }
              if (coreRecorded) { apiPost('/restart', {}).then(function (result) { if (result && result.ok && props.notice) props.notice('success', t('coreReady')); if (props.refresh) props.refresh(); }); return; }
              apiPost('/core/update', {}).then(function (result) {
                if (result && result.ok) { if (props.notice) props.notice('success', t('coreAvailable')); if (props.refresh) props.refresh(); }
                else if (props.notice) props.notice('error', t('coreUpdateFailed'));
              });
            }
          }) }),
          unsupportedRow('developerTools'),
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
          }) }),
          unsupportedRow('liteModeSettings'),
          unsupportedRow('exit'),
          
          createElement(Row, { key: 'version', settings: true, label: t('vergeVersion'), control: createElement('span', { className: 'clash-proxy-settings-value' }, '1.0') })
        ])
      ),
      createElement('div', { className: 'clash-proxy-settings-footer' },
        createElement('span', { className: 'clash-proxy-muted' },
          dirty ? t('save') + ' (' + String(dirtyPaths.length) + ')' : t('settingsNoChanges')),
        createElement(Button, {
          small: true,
          icon: 'refresh',
          label: t('settingsReload'),
          disabled: !!busy || !dirty,
          onClick: reloadForm
        })
      )
    )
  );
}

return __exports(["formFromConfig","splitNoProxyList","copyPath","copyEndpoint","SettingsPage"]);
  };
  __defs["tabs/test-sites-editor.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { Button, Input } = __req("primitives.js");
var { createElement } = __req("react.js");

const MAX_TEST_SITES = 12;

function TestSitesEditor(props) {
  const t = props.t;
  const sites = props.sites || [];

  function replace(index, patch) {
    const next = sites.map((site, at) => (at === index ? { ...site, ...patch } : site));
    props.onChange(next);
  }

  function remove(index) {
    props.onChange(sites.filter((site, at) => at !== index));
  }

  function append() {
    if (sites.length >= MAX_TEST_SITES) return;
    props.onChange([...sites, { name: 'New site', url: 'https://' }]);
  }

  return createElement('div', { className: 'clash-proxy-test-editor', 'data-clash-test-editor': 'sites' },
    sites.map((site, index) =>
      createElement('div', { key: index, className: 'clash-proxy-test-editor-row' },
        createElement(Input, {
          value: site.name,
          ariaLabel: t('testSiteName'),
          disabled: !!props.disabled,
          onChange: (event) => replace(index, { name: event.target.value })
        }),
        createElement(Input, {
          value: site.url,
          mono: true,
          ariaLabel: t('testSiteUrl'),
          disabled: !!props.disabled,
          onChange: (event) => replace(index, { url: event.target.value })
        }),
        createElement(Button, {
          iconOnly: true,
          icon: 'close',
          ariaLabel: t('remove'),
          disabled: !!props.disabled || !sites.length,
          onClick: () => remove(index)
        })
      )
    ),
    createElement(Button, {
      small: true,
      label: t('addSite'),
      disabled: !!props.disabled || sites.length >= MAX_TEST_SITES,
      onClick: append
    })
  );
}

return __exports(["MAX_TEST_SITES","TestSitesEditor"]);
  };
  __defs["tabs/test-sites.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { Button, Chip, DelayPill } = __req("primitives.js");
var { useEffect, useState } = __req("react.js");
var { createElement } = __req("react.js");
var { plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");

const TEST_SITES = [
  { name: 'Apple', url: 'https://www.apple.com' },
  { name: 'GitHub', url: 'https://www.github.com' },
  { name: 'Google', url: 'https://www.google.com' },
  { name: 'YouTube', url: 'https://www.youtube.com' }
];

function TestSites(props) {
  const t = props.t;
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState('');
  const [sites, setSites] = useState(TEST_SITES);

  useEffect(() => {
    let live = true;
    apiGet('/config').then((result) => {
      if (!live || !result || !result.ok) return;
      const configured = result.data && Array.isArray(result.data.testSites) ? result.data.testSites : [];
      if (configured.length) setSites(configured);
    }).catch(() => {});
    return () => { live = false; };
  }, [props.refreshToken]);

  function probe(site) {
    setBusy(site.name);
    apiPost('/test', { url: site.url })
      .then((result) => {
        setResults((previous) => ({
          ...previous,
          [site.name]: result && result.ok
            ? { ok: true, delay: Number(result.data.delay || 0), alive: Boolean(result.data.alive), node: result.data.name || '' }
            : { ok: false, message: result && result.error ? result.error.message : '' }
        }));
      })
      .catch((error) => setResults((previous) => ({ ...previous, [site.name]: { ok: false, message: error.message } })))
      .finally(() => setBusy(''));
  }

  function probeAll() {
    let index = 0;
    const tick = () => {
      const site = sites[index++];
      if (!site) return;
      setBusy('all');
      apiPost('/test', { url: site.url })
        .then((result) => {
          setResults((previous) => ({
            ...previous,
            [site.name]: result && result.ok
              ? { ok: true, delay: Number(result.data.delay || 0), alive: Boolean(result.data.alive), node: result.data.name || '' }
              : { ok: false, message: result && result.error ? result.error.message : '' }
          }));
        })
        .catch(() => {})
        .then(tick);
    };
    tick();
  }

  const allBusy = busy === 'all';

  return createElement('div', { className: 'clash-proxy-test-sites' },
    createElement('div', { className: 'clash-proxy-test-result' },
      createElement(Button, { small: true, variant: 'primary', icon: 'play', label: t('testAllSites'), busy: allBusy, onClick: probeAll })
    ),
    sites.map((site) => {
      const entry = results[site.name];
      return createElement('div', { key: site.name, className: 'clash-proxy-test-site', 'data-clash-site': site.name },
        createElement('span', { className: 'clash-proxy-test-site-name' }, site.name),
        createElement('span', { className: 'clash-proxy-test-site-url' }, plainLabel(site.url)),
        entry
          ? entry.ok
            ? (entry.alive
              ? createElement(DelayPill, { t: t, delay: entry.delay })
              : createElement(Chip, { label: t('testFail'), tone: 'error' }))
            : createElement(Chip, { label: t('testFail'), tone: 'error' })
          : createElement('span', { className: 'clash-proxy-muted' }, t('noneDash')),
        createElement(Button, { small: true, icon: 'refresh', ariaLabel: site.name, busy: busy === site.name, onClick: () => probe(site) })
      );
    })
  );
}

return __exports(["TEST_SITES","TestSites"]);
  };
  __defs["tabs/test.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// tabs/test.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { TEST_CHUNK_SIZE } = __req("core.js");
var { averageOf, chunkList, groupPlainNodes, groupsByName, maxOf, minOf } = __req("groups.js");
var { cx, useResource } = __req("hooks.js");
var { normalizeDelays, normalizeProxies } = __req("normalize.js");
var { Button, Card, CardError, Chip, DelayPill, LabelText, Select } = __req("primitives.js");
var { Fragment, createElement, useCallback, useRef, useState } = __req("react.js");
var { InboxState } = __req("tabs/connections.js");
var { plainLabel } = __req("text.js");
var { apiGet, apiPost } = __req("transport.js");
function TestPage(props) {
  var t = props.t;
  var [showLatency, setShowLatency] = useState(false);
  var [groupName, setGroupName] = useState('');
  var [results, setResults] = useState({});
  var [running, setRunning] = useState(false);
  var [tested, setTested] = useState(0);
  var [total, setTotal] = useState(0);
  var [actionError, setActionError] = useState(null);
  var stopFlag = useRef(false);
  var generation = useRef(0);
  var acc = useRef({});

  var resource = useResource(useCallback(function () {
    return apiGet('/proxies');
  }, [props.refreshToken]), [props.refreshToken]);

  var proxies = normalizeProxies(resource.data);
  var groups = proxies.groups || [];
  var map = groupsByName(groups);
  var effective = groupName && map[groupName] ? groupName : (groups.length ? groups[0].name : '');
  var activeGroup = map[effective] || null;
  var nodes = activeGroup ? groupPlainNodes(activeGroup, map) : [];
  var groupOptions = groups.map(function (group) {
    return { value: group.name, label: plainLabel(group.name) };
  });

  function stopRun() {
    stopFlag.current = true;
    setRunning(false);
  }

  function startRun() {
    if (!activeGroup || running) return;
    var names = nodes.map(function (node) { return node.name; });
    if (!names.length) {
      props.notice('info', t('testGroupEmpty'));
      return;
    }
    stopFlag.current = false;
    generation.current += 1;
    var myGeneration = generation.current;
    acc.current = {};
    setResults({});
    setTested(0);
    setTotal(names.length);
    setRunning(true);
    setActionError(null);
    var chunks = chunkList(names, TEST_CHUNK_SIZE);
    var index = 0;

    function finish(kind) {
      if (generation.current !== myGeneration) return;
      setRunning(false);
      if (kind === 'cancelled') props.notice('info', t('testCancelled'));
      else props.notice('success', t('testDone'));
    }

    function step() {
      if (generation.current !== myGeneration) return;
      if (stopFlag.current) {
        finish('cancelled');
        return;
      }
      if (index >= chunks.length) {
        finish('done');
        return;
      }
      var part = chunks[index];
      index += 1;
      apiPost('/proxies/delay', { nodes: part, group: effective }).then(function (result) {
        if (generation.current !== myGeneration) return;
        var values = result && result.ok ? normalizeDelays(result.data) : {};
        for (var i = 0; i < part.length; i += 1) {
          var name = part[i];
          var value = values[name];
          acc.current[name] = (value !== undefined && value !== null) ? value : -1;
        }
        var snapshot = {};
        for (var key in acc.current) {
          if (Object.prototype.hasOwnProperty.call(acc.current, key)) snapshot[key] = acc.current[key];
        }
        setResults(snapshot);
        setTested(Object.keys(snapshot).length);
        step();
      });
    }

    step();
  }

  function changeGroup(next) {
    if (running) {
      stopFlag.current = true;
      generation.current += 1;
      setRunning(false);
    }
    setResults({});
    setTested(0);
    setTotal(0);
    setActionError(null);
    setGroupName(next);
  }

  var valid = [];
  if (nodes.length && results) {
    for (var i = 0; i < nodes.length; i += 1) {
      var delayValue = results[nodes[i].name];
      if (delayValue !== undefined && delayValue !== null && Number(delayValue) > 0) valid.push(Number(delayValue));
    }
  }
  var fastest = valid.length ? minOf(valid) : null;
  var slowest = valid.length ? maxOf(valid) : null;
  var average = valid.length ? averageOf(valid) : null;

  function renderRow(node) {
    var delayValue = results[node.name];
    var pending = delayValue === undefined || delayValue === null;
    return createElement('div', {
      key: 'test-' + encodeURIComponent(node.name),
      className: cx('clash-proxy-testrow', !pending && Number(delayValue) <= 0 ? 'is-error' : null),
      'data-clash-test-node': encodeURIComponent(node.name)
    },
      createElement('span', { className: 'clash-proxy-testrow-name' },
        createElement(LabelText, { value: node.name, title: plainLabel(node.name) })
      ),
      createElement('span', { className: 'clash-proxy-testrow-state' },
        pending
          ? createElement(Chip, { label: t('testPending'), tone: 'muted' })
          : createElement(DelayPill, { t: t, delay: delayValue })
      )
    );
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, { icon: 'refresh', label: t('testAll'), variant: 'primary', disabled: true })
    ),
    createElement(InboxState, { text: t('noUnlockTest') }),
    createElement('div', { className: 'clash-proxy-test-toggle' },
      createElement(Button, { label: t('nodeTest'), variant: 'ghost', icon: showLatency ? 'chevronUp' : 'chevronDown',
        onClick: function () { setShowLatency(!showLatency); } })
    ),
    showLatency ? createElement(Card, {
      title: t('cardTest'),
      subtitle: t('subtitleTest'),
      icon: 'wifiTest',
      className: 'clash-proxy-testcard'
    },
      createElement('div', { className: 'clash-proxy-test-head' },
        createElement(Select, {
          value: effective,
          onChange: function (event) { changeGroup(event.target.value); },
          options: groupOptions,
          ariaLabel: t('testGroupSelect')
        }),
        createElement(Button, {
          variant: 'primary',
          icon: 'play',
          label: t('testStart'),
          busy: running,
          disabled: !activeGroup,
          onClick: startRun
        }),
        running ? createElement(Button, {
          variant: 'danger',
          icon: 'stop',
          label: t('testStop'),
          onClick: stopRun
        }) : null,
        createElement('div', { className: 'clash-proxy-test-progress' },
          t('testProgress') + ' ' + String(tested) + ' / ' + String(total || nodes.length)
        )
      ),
      createElement('div', { className: 'clash-proxy-test-totals' },
        createElement('span', null, t('testFastest'), ' ', fastest !== null ? createElement(DelayPill, { t: t, delay: fastest }) : t('testNoResult')),
        createElement('span', null, t('testSlowest'), ' ', slowest !== null ? createElement(DelayPill, { t: t, delay: slowest }) : t('testNoResult')),
        createElement('span', null, t('testAverage'), ' ', average !== null ? createElement(DelayPill, { t: t, delay: average }) : t('testNoResult'))
      ),
      resource.error ? createElement(CardError, {
        t: t,
        error: resource.error,
        onDismiss: function () { resource.setError(null); }
      }) : null,
      nodes.length
        ? createElement('div', { className: 'clash-proxy-testlist' }, nodes.map(renderRow))
        : createElement('div', { className: 'clash-proxy-test-empty' },
          resource.loading ? t('loading') : (activeGroup ? t('testGroupEmpty') : t('testSelectHint')))
    ) : null
  );
}

// ------------------------------------------------------------- settings page

return __exports(["TestPage"]);
  };
  __defs["tabs/tunnels-card.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var { Card, Chip, MonoPath } = __req("primitives.js");
var { createElement, useCallback, useEffect, useState } = __req("react.js");
var { apiGet } = __req("transport.js");

function TunnelsCard(props) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(function () {
    apiGet('/tunnels').then(function (result) { setData(result); setError(null); })
      .catch(function (err) { setError(err); });
  }, []);
  useEffect(function () { load(); }, [load, props.refreshToken]);
  if (!data || !data.total) return null;
  const t = props.t;
  return createElement(Card, {
    title: t('cardTunnels'),
    subtitle: t('cardTunnelsHint'),
    icon: 'info',
    className: 'clash-proxy-tunnels-card',
    actions: createElement(Chip, {
      label: data.valid + ' / ' + data.total,
      tone: data.valid === data.total ? 'success' : 'warning'
    })
  },
    error ? createElement('div', { className: 'clash-proxy-card-body' }, error.message) : null,
    createElement('div', { className: 'clash-proxy-tunnels' },
      data.tunnels.map(function (tunnel, index) {
        return createElement('div', {
          key: String(index),
          className: 'clash-proxy-tunnel-row',
          'data-clash-tunnel': tunnel.proxy + ':' + tunnel.port
        },
          createElement('div', { className: 'clash-proxy-tunnel-main' },
            createElement('span', { className: 'clash-proxy-tunnel-name' }, tunnel.proxy || '—'),
            createElement(Chip, {
              label: tunnel.valid ? t('tunnelValid') : t('tunnelInvalid'),
              tone: tunnel.valid ? 'success' : 'error'
            })
          ),
          createElement('div', { className: 'clash-proxy-tunnel-sub' },
            createElement(MonoPath, { text: (tunnel.address || '—') + ':' + tunnel.port + ' → ' + (tunnel.target || '—') })
          )
        );
      })
    )
  );
}

return __exports(["TunnelsCard"]);
  };
  __defs["tabs/unlock.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// Media unlock page — the Clash Verge "unlock" view: one row per streaming or
// AI service, the status it reported through the current egress, and the
// country it answered from. Hand-written: tools/port-client.mjs never touches
// this file.

var { createElement, useEffect, useMemo, useState } = __req("react.js");
var { apiPost } = __req("transport.js");
var { Button, Card, Chip, EmptyState, Loading, StatusDot } = __req("primitives.js");
var { normalizeError } = __req("normalize.js");
var { formatAge } = __req("text.js");

const UNLOCK_STYLE_ID = 'clash-proxy-unlock-styles';

const UNLOCK_CSS = [
  '.clash-proxy-unlock-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }',
  '.clash-proxy-unlock-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: calc(var(--border-radius) - 2px); background: var(--surface-color); }',
  '.clash-proxy-unlock-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }',
  '.clash-proxy-unlock-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '.clash-proxy-unlock-sub { font-size: 11px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
].join('\n');

function ensureUnlockStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(UNLOCK_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = UNLOCK_STYLE_ID;
  style.textContent = UNLOCK_CSS;
  document.head.appendChild(style);
}

const STATUS_LABELS = {
  Yes: { zh: '解锁', en: 'Unlocked', tone: 'success' },
  'Originals Only': { zh: '仅自制剧', en: 'Originals only', tone: 'warning' },
  Limited: { zh: '受限', en: 'Limited', tone: 'warning' },
  No: { zh: '不可用', en: 'Blocked', tone: 'error' },
  Failed: { zh: '检测失败', en: 'Failed', tone: '' },
  Pending: { zh: '待检测', en: 'Pending', tone: '' },
};

function UnlockPage(props) {
  const t = props.t;
  const notice = props.notice || function () {};
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [checkedAt, setCheckedAt] = useState(0);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await apiPost('/media/unlock', {});
      setItems((result && result.items) || []);
      setCheckedAt(Date.now());
    } catch (err) {
      setError(normalizeError(err));
      notice(say('解锁检测失败', 'unlock check failed'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    ensureUnlockStyles();
    run();
  }, [props.refreshToken]);

  const rows = useMemo(() => items.map((item, index) => {
    const meta = STATUS_LABELS[item.status] || { zh: item.status, en: item.status, tone: '' };
    const tone = item.status === 'Yes' ? 'success' : item.status === 'No' ? 'error' : '';
    return createElement('div', {
      key: item.name || index,
      className: 'clash-proxy-unlock-row',
      'data-clash-unlock': item.name,
    },
      createElement(StatusDot, { tone }),
      createElement('div', { className: 'clash-proxy-unlock-main' },
        createElement('span', { className: 'clash-proxy-unlock-name' }, item.name),
        createElement('span', { className: 'clash-proxy-unlock-sub' }, item.region ? item.region : say('无地区信息', 'no region'))
      ),
      createElement(Chip, { label: meta[zh ? 'zh' : 'en'], tone: meta.tone || undefined })
    );
  }), [items, zh]);

  const body = busy && !items.length
    ? createElement(Loading, { label: say('正在通过当前节点检测…', 'probing through the active node…') })
    : rows.length
      ? createElement('div', { className: 'clash-proxy-unlock-grid' }, rows)
      : createElement(EmptyState, {
        title: say('尚未检测', 'nothing checked yet'),
        hint: say('点击重新检测，会用当前节点逐个平台探测', 'run the check to probe each service through the active node'),
      });

  return createElement(Card, {
    title: say('媒体解锁', 'Media unlock'),
    icon: 'shield',
    subtitle: checkedAt
      ? say('检测于 ', 'checked ') + formatAge(t, checkedAt)
      : say('检测流媒体与 AI 服务在当前节点下的可用地区', 'checks where streaming and AI services are available'),
    actions: createElement(Button, {
      small: true,
      icon: 'refresh',
      label: say('重新检测', 'Check again'),
      busy,
      onClick: run,
    }),
  },
    error ? createElement('div', { className: 'clash-proxy-unlock-error' }, error) : null,
    body
  );
}

return __exports(["UNLOCK_STYLE_ID","UNLOCK_CSS","ensureUnlockStyles","UnlockPage"]);
  };
  __defs["text.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// text.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { nonEmptyString, toNumberOrNull } = __req("guards.js");
function formatTime(value) {
  if (value === null || value === undefined || value === '') return '';
  var date;
  if (typeof value === 'number' && isFinite(value)) date = new Date(value < 1000000000000 ? value * 1000 : value);
  else date = new Date(value);
  if (!date || isNaN(date.getTime())) return String(value);
  function pad(v) { return v < 10 ? '0' + v : String(v); }
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

function formatUptime(t, ms) {
  var value = toNumberOrNull(ms);
  if (value === null || value < 0) return t('noneDash');
  var seconds = Math.floor(value / 1000);
  var days = Math.floor(seconds / 86400);
  var hours = Math.floor((seconds % 86400) / 3600);
  var minutes = Math.floor((seconds % 3600) / 60);
  var secs = seconds % 60;
  var parts = [];
  if (days > 0) parts.push(days + t('unitDay'));
  if (days > 0 || hours > 0) parts.push(hours + t('unitHour'));
  if (days > 0 || hours > 0 || minutes > 0) parts.push(minutes + t('unitMinute'));
  parts.push(secs + t('unitSecond'));
  return parts.join(' ');
}

function delayTone(delay) {
  if (delay === null || delay === undefined) return 'untested';
  var value = Number(delay);
  if (!isFinite(value)) return 'untested';
  if (value <= 0 || value > 100000) return 'error';
  if (value >= 400) return 'warn';
  if (value >= 250) return 'fast';
  return 'success';
}

function delayText(t, delay) {
  var tone = delayTone(delay);
  if (tone === 'untested') return t('noneDash');
  if (tone === 'error') return t('nodeTimeout');
  return String(Math.round(Number(delay))) + t('delayUnit');
}

function formatDelayClass(delay) {
  var tone = delayTone(delay);
  if (tone === 'success') return 'is-success';
  if (tone === 'fast') return 'is-fast';
  if (tone === 'warn') return 'is-warn';
  if (tone === 'error') return 'is-error';
  return 'is-muted';
}

function logLevelKind(raw) {
  var value = String(raw || '').toLowerCase();
  if (value === 'warn' || value === 'warning' || value === 'wrn') return 'warn';
  if (value === 'error' || value === 'fatal' || value === 'panic' || value === 'err') return 'error';
  return 'info';
}

function padClock(value) {
  return value < 10 ? '0' + value : String(value);
}

function shortLogTime(time) {
  var text = nonEmptyString(time);
  if (!text) return '';
  if (/^(\d{2}:\d{2}:\d{2})/.test(text)) return text.slice(0, 8);
  var stamp = text.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(?:Z|z|[-+]\d{2}:\d{2})/);
  if (stamp) {
    var when = new Date(stamp[0]);
    if (!isNaN(when.getTime())) {
      return padClock(when.getHours()) + ':' + padClock(when.getMinutes()) + ':' + padClock(when.getSeconds());
    }
  }
  var match = text.match(/T(\d{2}:\d{2}:\d{2})/);
  if (match) return match[1];
  if (text.length >= 19) return text.slice(11, 19);
  return text;
}

// Log lines arrive in two shapes:
//   mihomo kernel:  time="2026-...T20:28:31+08:00" level=info msg="[TCP] ..."
//   host service:   2026-11-26T12:35:48.566Z [info] 代理测试: HTTP 204 in 197ms

function parseLogLine(line) {
  var raw = String(line == null ? '' : line);
  var time = '';
  var level = 'info';
  var message = raw;
  var scope = '';
  var match = raw.match(/^time="([^"]*)"\s+level=([A-Za-z]+)\s+msg="([\s\S]*?)"?$/);
  if (match) {
    time = match[1];
    level = logLevelKind(match[2]);
    message = match[3];
  } else if (raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+([A-Za-z]+)\s+\[([^\]]*)\]\s+([\s\S]*)$/)) {
    match = raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+([A-Za-z]+)\s+\[([^\]]*)\]\s+([\s\S]*)$/);
    time = match[1];
    level = logLevelKind(match[2]);
    scope = match[3];
    message = match[4];
  } else {
    match = raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+\[([A-Za-z]+)\]\s+([\s\S]*)$/);
    if (match) {
      time = match[1];
      level = logLevelKind(match[2]);
      message = match[3];
    } else {
      var hinted = (raw.match(/\[(error|fatal|panic|warn|warning|info|debug|trace)\]/i) || [])[1]
        || (raw.match(/level=([A-Za-z]+)/i) || [])[1];
      level = logLevelKind(hinted);
    }
  }
  return {
    time: shortLogTime(time),
    level: level,
    scope: scope,
    message: message,
    raw: raw
  };
}

let RI_BASE = 0x1F1E6;

let RI_LIMIT = 0x1F1FF;

function isRegionalIndicator(cp) {
  return cp >= RI_BASE && cp <= RI_LIMIT;
}

function isPictograph(cp) {
  if (cp >= 0x1F000 && cp <= 0x1FAFF) return true;
  if (cp >= 0x2600 && cp <= 0x27BF) return true;
  if (cp >= 0x2B00 && cp <= 0x2BFF) return true;
  if (cp >= 0xFE00 && cp <= 0xFE0F) return true;
  if (cp === 0x200D || cp === 0x20E3) return true;
  if (cp === 0x203C || cp === 0x2049 || cp === 0x2122 || cp === 0x2139) return true;
  if (cp >= 0x2194 && cp <= 0x2199) return true;
  if (cp >= 0x21A9 && cp <= 0x21AA) return true;
  if (cp >= 0x231A && cp <= 0x231B) return true;
  if (cp >= 0x23E9 && cp <= 0x23FA) return true;
  if (cp === 0x24C2) return true;
  if (cp >= 0x25AA && cp <= 0x25FE) return true;
  if (cp >= 0x2934 && cp <= 0x2935) return true;
  if (cp === 0x3030 || cp === 0x303D || cp === 0x3297 || cp === 0x3299) return true;
  return false;
}

function codePointAt(text, index) {
  if (typeof text.codePointAt === 'function') return text.codePointAt(index);
  var high = text.charCodeAt(index);
  if (high >= 0xD800 && high <= 0xDBFF && index + 1 < text.length) {
    return (high - 0xD800) * 1024 + (text.charCodeAt(index + 1) - 0xDC00) + 0x10000;
  }
  return high;
}

function fromCodePoint(cp) {
  if (typeof String.fromCodePoint === 'function') return String.fromCodePoint(cp);
  if (cp <= 0xFFFF) return String.fromCharCode(cp);
  var value = cp - 0x10000;
  return String.fromCharCode((value >> 10) + 0xD800, (value & 0x3FF) + 0xDC00);
}

function sanitizeLabel(value) {
  var raw = value === null || value === undefined ? '' : String(value);
  var parts = [];
  var buffer = '';
  var countries = [];
  function flush() {
    if (!buffer) return;
    parts.push({ kind: 'text', value: buffer });
    buffer = '';
  }
  var index = 0;
  while (index < raw.length) {
    var cp = codePointAt(raw, index);
    var width = cp > 0xFFFF ? 2 : 1;
    if (isRegionalIndicator(cp)) {
      var next = index + width < raw.length ? codePointAt(raw, index + width) : -1;
      if (isRegionalIndicator(next)) {
        var code = String.fromCharCode(0x41 + (cp - RI_BASE)) + String.fromCharCode(0x41 + (next - RI_BASE));
        flush();
        parts.push({ kind: 'code', value: code });
        countries.push(code);
        index += width * 2;
        continue;
      }
      index += width;
      continue;
    }
    if (isPictograph(cp)) {
      index += width;
      continue;
    }
    buffer += fromCodePoint(cp);
    index += width;
  }
  flush();

  // trim only the outer whitespace that a stripped glyph may have exposed
  if (parts.length && parts[0].kind === 'text') {
    var first = parts[0].value.replace(/^\s+/, '');
    if (first) parts[0] = { kind: 'text', value: first };
    else parts.shift();
  }
  if (parts.length && parts[parts.length - 1].kind === 'text') {
    var last = parts[parts.length - 1].value.replace(/\s+$/, '');
    if (last) parts[parts.length - 1] = { kind: 'text', value: last };
    else parts.pop();
  }

  var textParts = [];
  for (var i = 0; i < parts.length; i += 1) {
    if (parts[i].kind === 'text') textParts.push(parts[i].value);
  }
  var text = textParts.join('').replace(/\s+/g, ' ').trim();

  var plain = '';
  for (var j = 0; j < parts.length; j += 1) {
    var piece = parts[j];
    var value = piece.value;
    if (piece.kind === 'text') {
      if (plain && !/\s$/.test(plain) && !/^\s/.test(value)) plain += ' ';
      plain += value;
    } else {
      if (plain && !/\s$/.test(plain)) plain += ' ';
      plain += value;
      if (!/\s$/.test(plain)) plain += ' ';
    }
  }
  plain = plain.replace(/\s+/g, ' ').trim();

  return { text: text, plain: plain || text, parts: parts, countries: countries };
}

function plainLabel(value) {
  if (value === null || value === undefined) return '';
  return String(value);
}

// ------------------------------------------------------------- formatting helpers

function formatBytes(bytes, perSecond) {
  var value = toNumberOrNull(bytes);
  if (value === null || value < 0) return '';
  var units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  var text = unit === 0 ? String(Math.round(value)) : value.toFixed(value >= 100 ? 0 : 1);
  return text + ' ' + units[unit] + (perSecond ? '/s' : '');
}

function formatRate(bytes) {
  return formatBytes(bytes, true);
}

function formatMemory(bytes) {
  var value = toNumberOrNull(bytes);
  if (value === null || value <= 0) return '';
  return (value / 1048576).toFixed(1) + ' MB';
}

function timestampMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && isFinite(value)) {
    return value < 1000000000000 ? Math.round(value * 1000) : Math.round(value);
  }
  var parsed = Date.parse(String(value));
  return isNaN(parsed) ? null : parsed;
}

function formatAge(t, value) {
  var stamp = timestampMs(value);
  if (stamp === null) return t('noneDash');
  var delta = Date.now() - stamp;
  if (delta < 0) delta = 0;
  var seconds = Math.floor(delta / 1000);
  if (seconds < 60) return t('ageJustNow');
  var unitKey = 'unitSecond';
  var amount = seconds;
  if (seconds >= 86400) {
    unitKey = 'unitDay';
    amount = Math.floor(seconds / 86400);
  } else if (seconds >= 3600) {
    unitKey = 'unitHour';
    amount = Math.floor(seconds / 3600);
  } else {
    unitKey = 'unitMinute';
    amount = Math.floor(seconds / 60);
  }
  return String(t('ageTemplate'))
    .replace('{n}', String(amount))
    .replace('{unit}', String(t(unitKey)));
}

function formatDuration(startValue, nowMs) {
  var start = timestampMs(startValue);
  if (start === null) return '';
  var elapsed = Math.max(0, (nowMs || Date.now()) - start);
  var seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return seconds + 's';
  var minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + ':' + padClock(seconds % 60);
  var hours = Math.floor(minutes / 60);
  return hours + ':' + padClock(minutes % 60) + ':' + padClock(seconds % 60);
}

function formatNumber(value) {
  var number = toNumberOrNull(value);
  if (number === null) return '';
  return String(Math.round(number));
}

// ------------------------------------------------------------- payload normalizers

return __exports(["formatTime","formatUptime","delayTone","delayText","formatDelayClass","logLevelKind","padClock","shortLogTime","parseLogLine","RI_BASE","RI_LIMIT","isRegionalIndicator","isPictograph","codePointAt","fromCodePoint","sanitizeLabel","plainLabel","formatBytes","formatRate","formatMemory","timestampMs","formatAge","formatDuration","formatNumber"]);
  };
  __defs["transport.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
// transport.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

var { API_BASE } = __req("core.js");
var { isObject, nonEmptyString } = __req("guards.js");
function failure(code, message, unavailable) {
  return {
    ok: false,
    error: { code: code, message: message },
    unavailable: unavailable === true
  };
}

function apiRequest(path, options) {
  var init = options || {};
  var requestInit = {
    method: init.method || 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'content-type': 'application/json' }
  };
  if (init.body !== undefined) requestInit.body = JSON.stringify(init.body);
  return fetch(API_BASE + path, requestInit).then(function (response) {
    return response.text().then(function (text) {
      var body = null;
      if (text) {
        try { body = JSON.parse(text); } catch (parseError) { body = null; }
      }
      if (isObject(body) && body.ok === true) return { ok: true, data: body.data };
      if (isObject(body) && body.ok === false) {
        var payload = isObject(body.error) ? body.error : {};
        var unavailable = response.status === 404 || response.status === 405 || response.status === 501;
        return failure(
          nonEmptyString(payload.code) || ('E_HTTP_' + response.status),
          nonEmptyString(payload.message) || nonEmptyString(response.statusText) || ('HTTP ' + response.status),
          unavailable
        );
      }
      if (response.status === 404 || response.status === 405 || response.status === 501) {
        return failure('E_HTTP_' + response.status, nonEmptyString(response.statusText) || ('HTTP ' + response.status), true);
      }
      if (response.ok) return { ok: true, data: body };
      return failure('E_HTTP_' + response.status, nonEmptyString(response.statusText) || ('HTTP ' + response.status), false);
    });
  }).catch(function (networkError) {
    var message = networkError && networkError.message ? String(networkError.message) : 'network error';
    return failure('E_NETWORK', message, true);
  });
}

function apiGet(path) {
  return apiRequest(path);
}

function apiPost(path, body) {
  return apiRequest(path, { method: 'POST', body: body === undefined ? {} : body });
}

// ------------------------------------------------------------- hooks

return __exports(["failure","apiRequest","apiGet","apiPost"]);
  };

    return __req("index.js");
  },
});
