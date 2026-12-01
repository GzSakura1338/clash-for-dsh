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

  __defs["api.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const API_BASE = '/dsh-clash-proxy/api';

async function request(path, method, body) {
  const init = {
    method,
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
  };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(API_BASE + path, init);
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!payload || typeof payload !== 'object') {
    throw Object.assign(new Error(`HTTP ${response.status}`), { code: 'E_INTERNAL' });
  }
  if (payload.ok === false) {
    const error = payload.error || {};
    throw Object.assign(new Error(error.message || error.code || 'request failed'), { code: error.code || 'E_INTERNAL' });
  }
  return payload.data;
}

function get(path) {
  return request(path, 'GET');
}

function post(path, body) {
  return request(path, 'POST', body === undefined ? {} : body);
}

function put(path, body) {
  return request(path, 'PUT', body);
}

function del(path) {
  return request(path, 'DELETE');
}

return __exports(["API_BASE","get","post","put","del"]);
  };
  __defs["format.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
function formatBytes(value) {
  var bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  var units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  var scaled = bytes / Math.pow(1024, index);
  return (scaled >= 100 || index === 0 ? Math.round(scaled) : scaled.toFixed(1)) + ' ' + units[index];
}

function formatUptime(ms) {
  var total = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  var hours = Math.floor(total / 3600);
  var minutes = Math.floor((total % 3600) / 60);
  var seconds = total % 60;
  if (hours > 0) return hours + 'h ' + minutes + 'm';
  if (minutes > 0) return minutes + 'm ' + seconds + 's';
  return seconds + 's';
}

function formatDelay(value) {
  var ms = Number(value);
  if (!Number.isFinite(ms) || ms <= 0) return '-';
  return ms + ' ms';
}

return __exports(["formatBytes","formatUptime","formatDelay"]);
  };
  __defs["i18n.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const ZH = {
  panelLabel: 'Clash',
  titleHome: '首页',
  titleProxies: '代理组',
  titleProfile: '订阅',
  titleConnections: '连接',
  titleRules: '规则',
  titleLogs: '日志',
  titleTest: '测试',
  titleSettings: '设置',
  stateRunning: '运行中',
  stateStopped: '未运行',
  stateStarting: '启动中',
  stateStopping: '停止中',
  stateExternal: '外部内核',
  start: '启动',
  stop: '停止',
  restart: '重启',
  refresh: '刷新',
  running: '运行中',
  stopped: '已停止',
  disabled: '未启用',
  uptime: '运行时长',
  mixedPort: '混合端口',
  controllerPort: '控制端口',
  coreVersion: '内核版本',
  mode: '模式',
  failMode: '故障转移',
  policy: '代理策略',
  installed: '已安装',
  notInstalled: '未安装',
  subscription: '订阅',
  none: '未配置',
  lastError: '最近错误',
  cardProfile: '当前订阅',
  cardProxy: '当前节点',
  cardNetwork: '网络设置',
  cardMode: '代理模式',
  cardTraffic: '流量统计',
  cardClashInfo: '内核信息',
  cardSystemInfo: '系统信息',
  cardTest: '出口测试',
  cardIp: '出口 IP',
  cardSettings: '首页卡片',
  switchGroup: '切换分组',
  noProfile: '尚未导入订阅',
  noProfileHint: '在「订阅」页添加订阅链接或本地配置',
  loading: '加载中…',
  loadFailed: '加载失败',
  modeRule: '规则',
  modeGlobal: '全局',
  modeDirect: '直连',
  up: '上传',
  down: '下载',
  memory: '内存',
  testProxy: '测试出口',
  testing: '测试中…',
  setSubscription: '订阅链接',
  save: '保存',
  cancel: '取消',
  close: '关闭',
  language: '语言',
  theme: '主题',
  themeLight: '浅色',
  themeDark: '深色',
  themeSystem: '跟随系统',
};

const EN = {
  panelLabel: 'Clash',
  titleHome: 'Home',
  titleProxies: 'Proxies',
  titleProfile: 'Profiles',
  titleConnections: 'Connections',
  titleRules: 'Rules',
  titleLogs: 'Logs',
  titleTest: 'Test',
  titleSettings: 'Settings',
  stateRunning: 'Running',
  stateStopped: 'Stopped',
  stateStarting: 'Starting',
  stateStopping: 'Stopping',
  stateExternal: 'External core',
  start: 'Start',
  stop: 'Stop',
  restart: 'Restart',
  refresh: 'Refresh',
  running: 'Running',
  stopped: 'Stopped',
  disabled: 'Disabled',
  uptime: 'Uptime',
  mixedPort: 'Mixed port',
  controllerPort: 'Controller port',
  coreVersion: 'Core version',
  mode: 'Mode',
  failMode: 'Fail mode',
  policy: 'Proxy policy',
  installed: 'Installed',
  notInstalled: 'Not installed',
  subscription: 'Subscription',
  none: 'Not configured',
  lastError: 'Last error',
  cardProfile: 'Current profile',
  cardProxy: 'Current proxy',
  cardNetwork: 'Network',
  cardMode: 'Proxy mode',
  cardTraffic: 'Traffic',
  cardClashInfo: 'Core info',
  cardSystemInfo: 'System info',
  cardTest: 'Egress test',
  cardIp: 'Egress IP',
  cardSettings: 'Home cards',
  switchGroup: 'Switch group',
  noProfile: 'No profile yet',
  noProfileHint: 'Add a subscription URL or local config in Profiles',
  loading: 'Loading…',
  loadFailed: 'Failed to load',
  modeRule: 'Rule',
  modeGlobal: 'Global',
  modeDirect: 'Direct',
  up: 'Up',
  down: 'Down',
  memory: 'Memory',
  testProxy: 'Test egress',
  testing: 'Testing…',
  setSubscription: 'Subscription URL',
  save: 'Save',
  cancel: 'Cancel',
  close: 'Close',
  language: 'Language',
  theme: 'Theme',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeSystem: 'System',
};

let FRAMEWORK = null;

function bindFramework(bind) {
  FRAMEWORK = typeof bind === 'function' ? bind : null;
}

function dictionary(lang) {
  return lang === 'en' ? EN : ZH;
}

function makeT(lang) {
  return function (key) {
    var dict = dictionary(lang);
    if (typeof dict[key] === 'string') return dict[key];
    if (typeof FRAMEWORK === 'function') {
      var bound = FRAMEWORK(key);
      if (typeof bound === 'string' && bound !== key) return bound;
    }
    var fallback = EN[key];
    return typeof fallback === 'string' ? fallback : key;
  };
}

function panelLabel() {
  if (typeof FRAMEWORK === 'function') {
    var bound = FRAMEWORK('panelLabel');
    if (typeof bound === 'string') return bound;
  }
  return ZH.panelLabel;
}

return __exports(["bindFramework","dictionary","makeT","panelLabel"]);
  };
  __defs["icons.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  proxies: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.4-3.8-9s1.3-6.6 3.8-9',
  profile: 'M4 5h16v4H4zM4 11h16v8H4zM7 8h4M7 14h7',
  connections: 'M7 17 17 7M9 7h8v8',
  rules: 'M4 6h16M4 12h16M4 18h10',
  logs: 'M6 3h9l3 3v15H6zM9 8h6M9 12h6M9 16h4',
  test: 'M3 13h4l3-8 4 16 3-8h4',
  settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9 2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2 2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9 2 2 0 1 1 0 4 1.7 1.7 0 0 0-1.2 2.9',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  play: 'M8 5l11 7-11 7z',
  stop: 'M7 7h10v10H7z',
  restart: 'M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.6 2.4 4 5.4 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.4-4-9s1.4-6.6 4-9',
  shield: 'M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z',
  speed: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
  dns: 'M5 4h14v6H5zM5 14h14v6H5zM8 7h4M8 17h4',
  router: 'M4 14h16v6H4zM12 14V8M8 5a5 5 0 0 1 8 0',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 10v7M12 7h.01',
  chevronRight: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5M12 17h.01',
  github: 'M9 19c-4 1.2-4-2-5.5-2.5M15 21v-3.2a3 3 0 0 0-.8-2.3c2.7-.3 5.3-1.3 5.3-6a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.3s-1.4-.4-4.6 1.7a12 12 0 0 0-6 0C4.2 2.5 2.8 3 2.8 3a4.4 4.4 0 0 0-.1 3.3A4.7 4.7 0 0 0 1.4 9.6c0 4.6 2.6 5.7 5.3 6a3 3 0 0 0-.8 2.3V21',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 13l4 4L19 7',
  upload: 'M12 19V5M6 11l6-6 6 6',
  download: 'M12 5v14M6 13l6 6 6-6',
  folder: 'M3 7h7l2 2h9v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
};

function Icon(props) {
  var size = props.size || 18;
  var name = props.name;
  return h(
    'svg',
    {
      className: props.className || 'cv-icon',
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: PATHS[name] || PATHS.info }),
  );
}

function BrandMark(props) {
  var size = props.size || 26;
  return h(
    'svg',
    { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true' },
    h('path', {
      d: 'M4 4h6.2l4 9.4L18.1 4H24l-7.6 16h-5.4z',
    }),
  );
}

return __exports(["Icon","BrandMark"]);
  };
  __defs["index.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Icon } = __req("icons.js");
var { App } = __req("shell.js");
var { bindFramework, dictionary, panelLabel } = __req("i18n.js");

const NS = 'dsh-clash-proxy';

const name = 'dsh-clash-proxy';
const inject = ['slots', 'locale'];

function ClashPanelIcon(props) {
  var size = (props && props.size) || 18;
  return h(Icon, { name: 'shield', size: size, active: Boolean(props && props.active) });
}

function ClashProxyPage(props) {
  return h(App, { theme: props && props.theme ? props.theme : 'system' });
}

function apply(ctx) {
  ctx.effect(function () {
    return ctx.locale.register(NS, { zh: dictionary('zh'), en: dictionary('en') });
  });

  var bind = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null;
  bindFramework(bind);

  ctx.slots.inject('sidebar.panellist', function () {
    return ctx.slots.register(
      { name: 'sidebar.panellist', id: 'clash-proxy', order: 10, label: panelLabel, locale: NS },
      ClashPanelIcon,
    );
  });

  ctx.slots.inject('main', function* () {
    yield ctx.slots.register(
      { name: 'main', key: 'clash-proxy', locale: NS, children: { 'clashProxy.tab': { kind: 'list', scope: 'root' } } },
      ClashProxyPage,
    );
  });
}

return __exports(["name","inject","ClashPanelIcon","ClashProxyPage","apply"]);
  };
  __defs["pages/connections.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button, Chip } = __req("ui/button.js");
var { Icon } = __req("icons.js");
var { get, post, del } = __req("api.js");
var { formatBytes } = __req("format.js");

const POLL_MS = 2000;

function ConnectionsPage(props) {
  var t = props.t;
  var [data, setData] = React.useState({ total: 0, items: [] });
  var [query, setQuery] = React.useState('');
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/connections')
      .then(function (next) { setData(next || { total: 0, items: [] }); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
    var timer = setInterval(load, POLL_MS);
    return function () { clearInterval(timer); };
  }, []);

  function closeOne(id) {
    del('/connections/' + encodeURIComponent(id))
      .then(load)
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function closeAll() {
    post('/connections/close', { all: true })
      .then(load)
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  var items = data.items.filter(function (item) {
    if (!query) return true;
    var hay = (item.host + ' ' + item.rule + ' ' + item.chains.join(',')).toLowerCase();
    return hay.indexOf(query.toLowerCase()) >= 0;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, (t('connections') + ' ' + data.total).trim()),
      h('input', {
        className: 'cv-input',
        placeholder: 'search',
        value: query,
        onChange: function (event) { setQuery(event.target.value); },
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'close', size: 14 }), label: t('close'), onClick: closeAll }),
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    h(Card, { title: t('titleConnections') },
      items.length
        ? h('div', { className: 'cv-table' },
            h('div', { className: 'cv-table-head' },
              h('span', null, 'host'), h('span', null, 'rule'), h('span', null, 'chains'),
              h('span', null, '↑'), h('span', null, '↓'), h('span', null, ''),
            ),
            items.slice(0, 60).map(function (item) {
              return h('div', { className: 'cv-table-row', key: item.id },
                h('span', { className: 'cv-ellipsis', title: item.host }, item.host),
                h('span', { className: 'cv-ellipsis' }, item.rule),
                h('span', { className: 'cv-ellipsis' }, item.chains.join(' > ')),
                h('span', null, formatBytes(item.upload)),
                h('span', null, formatBytes(item.download)),
                h('button', { type: 'button', className: 'cv-iconbtn', onClick: function () { closeOne(item.id); }, 'aria-label': 'close' },
                  h(Icon, { name: 'close', size: 14 }),
                ),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('none')),
    ),
  );
}

return __exports(["ConnectionsPage"]);
  };
  __defs["pages/home.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card, Stat, Empty } = __req("ui/card.js");
var { Button, Chip } = __req("ui/button.js");
var { Segmented } = __req("ui/form.js");
var { Icon } = __req("icons.js");
var { get, post } = __req("api.js");
var { formatBytes, formatUptime } = __req("format.js");

function Spark(props) {
  var values = props.values || [];
  if (!values.length) return h('svg', { className: 'cv-spark' });
  var max = Math.max.apply(null, values.concat([1]));
  var step = 100 / Math.max(1, values.length - 1);
  var points = values
    .map(function (value, index) {
      var y = 100 - Math.min(100, (value / max) * 100);
      return (index * step).toFixed(2) + ',' + y.toFixed(2);
    })
    .join(' ');
  return h(
    'svg',
    { className: 'cv-spark', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    h('polyline', {
      points: points,
      fill: 'none',
      stroke: props.color || 'var(--cv-primary)',
      'stroke-width': 1.6,
      'vector-effect': 'non-scaling-stroke',
    }),
  );
}

function HomePage(props) {
  var t = props.t;
  var status = props.status || {};
  var [proxies, setProxies] = React.useState(null);
  var [group, setGroup] = React.useState('');
  var [samples, setSamples] = React.useState([]);
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    var alive = true;
    get('/proxies')
      .then(function (data) {
        if (!alive) return;
        setProxies(data);
        var groups = (data && data.groups) || [];
        var preferred = groups.filter(function (item) { return item.name === 'GLOBAL'; })[0] || groups[0];
        setGroup(preferred ? preferred.name : '');
      })
      .catch(function () {});
    return function () { alive = false; };
  }, [status.state]);

  React.useEffect(function () {
    setSamples(function (prev) {
      var next = prev.concat([Number(props.traffic && props.traffic.up) + Number(props.traffic && props.traffic.down)]);
      return next.slice(-60);
    });
  }, [props.traffic]);

  var groups = (proxies && proxies.groups) || [];
  var active = groups.filter(function (item) { return item.name === group; })[0] || null;
  var nodes = (active && active.all) || [];

  function changeMode(next) {
    setBusy(true);
    setNotice('');
    post('/rules/mode', { mode: next })
      .then(function () { setBusy(false); })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  function selectNode(name) {
    setBusy(true);
    setNotice('');
    post('/proxies/select', { group: group, node: name })
      .then(function () { setBusy(false); })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-grid' },
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardProfile'), icon: h(Icon, { name: 'profile', size: 16 }), testid: 'card-profile' },
          status.subscription && status.subscription.host
            ? h('div', null,
                h(Stat, { label: t('subscription'), value: status.subscription.host }),
                h(Stat, { label: 'profile', value: status.profile || '-' }),
                h(Stat, { label: t('policy'), value: status.policyInstalled ? t('installed') : t('notInstalled') })
              )
            : h(Empty, { title: t('noProfile'), hint: t('noProfileHint') }),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, {
          title: t('cardProxy'),
          icon: h(Icon, { name: 'proxies', size: 16 }),
          testid: 'card-proxy',
          actions: groups.length
            ? h('select', {
                className: 'cv-select',
                value: group,
                onChange: function (event) { setGroup(event.target.value); },
                'aria-label': t('switchGroup'),
              }, groups.map(function (item) { return h('option', { key: item.name, value: item.name }, item.name); }))
            : null,
        },
          !groups.length
            ? h(Empty, { title: t('stopped'), hint: t('noProfileHint') })
            : h('div', null,
                h('div', { className: 'cv-node' },
                  h('span', { className: 'cv-node-name' }, (active && active.now) || '-'),
                  h(Icon, { name: 'check', size: 14 }),
                ),
                h('div', { style: { marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' } },
                  nodes.slice(0, 12).map(function (name) {
                    return h(Button, {
                      key: name,
                      variant: name === (active && active.now) ? 'contained' : 'ghost',
                      label: name,
                      disabled: busy,
                      onClick: function () { selectNode(name); },
                    });
                  }),
                ),
              ),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardMode'), icon: h(Icon, { name: 'router', size: 16 }), testid: 'card-mode' },
          h(Segmented, {
            value: status.clashMode || 'rule',
            ariaLabel: t('mode'),
            options: [
              { value: 'rule', label: t('modeRule') },
              { value: 'global', label: t('modeGlobal') },
              { value: 'direct', label: t('modeDirect') },
            ],
            onChange: changeMode,
          }),
          h(Stat, { label: t('failMode'), value: status.failMode || '-' }),
          notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardNetwork'), icon: h(Icon, { name: 'dns', size: 16 }), testid: 'card-network' },
          h(Stat, { label: t('mixedPort'), value: status.mixedPort || '-' }),
          h(Stat, { label: t('controllerPort'), value: status.controllerPort || '-' }),
          h(Stat, { label: t('policy'), value: status.policyInstalled ? t('installed') : t('notInstalled') }),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-12' },
        h(Card, { title: t('cardTraffic'), icon: h(Icon, { name: 'speed', size: 16 }), testid: 'card-traffic' },
          h(Spark, { values: samples }),
          h('div', { style: { display: 'flex', gap: '24px', marginTop: '8px' } },
            h(Chip, { tone: 'primary' }, t('down') + ' ' + formatBytes(props.traffic && props.traffic.down)),
            h(Chip, { tone: 'warning' }, t('up') + ' ' + formatBytes(props.traffic && props.traffic.up)),
            h(Chip, null, t('memory') + ' ' + formatBytes(props.traffic && props.traffic.memory)),
          ),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardClashInfo'), icon: h(Icon, { name: 'info', size: 16 }), testid: 'card-clashinfo' },
          h(Stat, { label: t('coreVersion'), value: status.coreVersion || '-' }),
          h(Stat, { label: t('uptime'), value: formatUptime(status.uptime) }),
          h(Stat, { label: t('state'), value: status.state || '-' }),
        ),
      ),
    ),
  );
}

return __exports(["HomePage"]);
  };
  __defs["pages/logs.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button, Chip } = __req("ui/button.js");
var { Icon } = __req("icons.js");
var { get } = __req("api.js");

const LEVELS = ['', 'debug', 'info', 'warn', 'error'];

function LogsPage(props) {
  var t = props.t;
  var [lines, setLines] = React.useState([]);
  var [total, setTotal] = React.useState(0);
  var [level, setLevel] = React.useState('');
  var [auto, setAuto] = React.useState(true);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/logs?lines=200')
      .then(function (data) {
        setLines((data && data.lines) || []);
        setTotal((data && data.total) || 0);
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
    if (!auto) return undefined;
    var timer = setInterval(load, 3000);
    return function () { clearInterval(timer); };
  }, [auto]);

  var visible = lines.filter(function (line) {
    if (!level) return true;
    return line.toLowerCase().indexOf(' ' + level + ' ') >= 0 || line.toLowerCase().indexOf(level) <= 40;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      LEVELS.map(function (entry) {
        return h(Button, {
          key: entry || 'all',
          variant: level === entry ? 'contained' : 'ghost',
          label: entry || 'all',
          onClick: function () { setLevel(entry); },
        });
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      h(Chip, null, visible.length + ' / ' + total),
      h(Button, { label: auto ? 'pause' : 'resume', variant: auto ? 'outlined' : 'ghost', onClick: function () { setAuto(!auto); } }),
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
    h(Card, { title: t('titleLogs'), icon: h(Icon, { name: 'logs', size: 16 }) },
      h('pre', { className: 'cv-log' }, visible.length ? visible.join('\n') : t('none')),
    ),
  );
}

return __exports(["LogsPage"]);
  };
  __defs["pages/profile.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button, Chip, IconButton } = __req("ui/button.js");
var { Icon } = __req("icons.js");
var { get, post, put, del } = __req("api.js");

const TYPE_LABEL = {
  remote: '订阅',
  local: '本地',
  merge: 'Merge',
  script: 'Script',
  rules: 'Rules',
  proxies: 'Proxies',
  groups: 'Groups',
};

function ProfilePage(props) {
  var t = props.t;
  var [data, setData] = React.useState({ current: '', items: [] });
  var [editing, setEditing] = React.useState('');
  var [text, setText] = React.useState('');
  var [type, setType] = React.useState('merge');
  var [name, setName] = React.useState('');
  var [url, setUrl] = React.useState('');
  var [notice, setNotice] = React.useState('');
  var [busy, setBusy] = React.useState(false);

  function load() {
    get('/profiles')
      .then(function (next) { setData(next || { current: '', items: [] }); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  function openEditor(uid) {
    setEditing(uid);
    setText('');
    get('/profiles/' + uid + '/file')
      .then(function (result) { setText(result && result.text ? result.text : ''); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function act(path, body) {
    setBusy(true);
    setNotice('');
    post(path, body || {})
      .then(function () { setBusy(false); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  function createItem() {
    if (!name.trim()) return;
    act('/profiles', { type: type, name: name.trim(), url: type === 'remote' ? url.trim() : undefined })
      .then(function () { setName(''); setUrl(''); });
  }

  function saveFile() {
    if (!editing) return;
    setBusy(true);
    setNotice('');
    put('/profiles/' + editing + '/file', { text: text })
      .then(function () { setBusy(false); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  function removeItem(uid) {
    setBusy(true);
    del('/profiles/' + uid)
      .then(function () { setBusy(false); if (editing === uid) setEditing(''); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  var items = data.items || [];

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h('select', { className: 'cv-select', value: type, onChange: function (event) { setType(event.target.value); } },
        Object.keys(TYPE_LABEL).map(function (key) { return h('option', { key: key, value: key }, TYPE_LABEL[key]); }),
      ),
      h('input', { className: 'cv-input', placeholder: 'name', value: name, onChange: function (event) { setName(event.target.value); } }),
      type === 'remote'
        ? h('input', { className: 'cv-input', placeholder: 'https://…', value: url, onChange: function (event) { setUrl(event.target.value); } })
        : null,
      h(Button, { icon: h(Icon, { name: 'upload', size: 14 }), label: t('save'), disabled: busy || !name.trim(), onClick: createItem }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    h('div', { className: 'cv-grid' },
      h('div', { className: 'cv-col-5' },
        h(Card, { title: t('titleProfile'), icon: h(Icon, { name: 'profile', size: 16 }) },
          items.length
            ? h('div', { className: 'cv-profile-list' },
                items.map(function (item) {
                  return h('div', { key: item.uid, className: 'cv-profile-row' + (item.uid === data.current ? ' is-current' : '') },
                    h('div', { className: 'cv-profile-main' },
                      h('span', { className: 'cv-profile-name' }, item.name || item.uid),
                      h(Chip, { tone: item.uid === data.current ? 'success' : null }, TYPE_LABEL[item.type] || item.type),
                      item.urlHost ? h('span', { className: 'cv-mono' }, item.urlHost) : null,
                    ),
                    h('div', { className: 'cv-profile-actions' },
                      item.uid !== data.current
                        ? h(Button, { variant: 'ghost', label: 'select', disabled: busy, onClick: function () { act('/profiles/' + item.uid + '/select'); } })
                        : null,
                      item.type === 'remote'
                        ? h(IconButton, { icon: 'refresh', title: 'refresh', onClick: function () { act('/profiles/' + item.uid + '/refresh'); } })
                        : null,
                      h(IconButton, { icon: 'folder', title: 'edit', onClick: function () { openEditor(item.uid); } }),
                      h(IconButton, { icon: 'close', title: 'delete', onClick: function () { removeItem(item.uid); } }),
                    ),
                  );
                }),
              )
            : h('div', { className: 'cv-note' }, t('noProfileHint')),
        ),
      ),
      h('div', { className: 'cv-col-7' },
        h(Card, {
          title: editing ? 'editor · ' + editing : 'editor',
          icon: h(Icon, { name: 'profile', size: 16 }),
          actions: editing ? h(Button, { variant: 'contained', label: t('save'), disabled: busy, onClick: saveFile }) : null,
        },
          editing
            ? h('textarea', {
                className: 'cv-editor',
                value: text,
                spellCheck: false,
                onChange: function (event) { setText(event.target.value); },
              })
            : h('div', { className: 'cv-note' }, t('noProfileHint')),
        ),
      ),
    ),
  );
}

return __exports(["ProfilePage"]);
  };
  __defs["pages/proxies.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button, Chip } = __req("ui/button.js");
var { Segmented } = __req("ui/form.js");
var { Icon } = __req("icons.js");
var { get, post } = __req("api.js");
var { formatDelay } = __req("format.js");

function nodeTone(delay) {
  var ms = Number(delay);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  if (ms < 200) return 'success';
  if (ms < 500) return 'warning';
  return 'error';
}

function ProxiesPage(props) {
  var t = props.t;
  var [data, setData] = React.useState(null);
  var [delays, setDelays] = React.useState({});
  var [testing, setTesting] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/proxies')
      .then(function (next) {
        setData(next);
        var seeds = {};
        ((next && next.groups) || []).forEach(function (group) {
          (group.all || []).forEach(function (name) {
            var node = next.nodes && next.nodes[name];
            if (node && node.delay) seeds[name] = node.delay;
          });
        });
        setDelays(function (prev) { return Object.assign({}, prev, seeds); });
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  function select(group, name) {
    post('/proxies/select', { group: group, node: name })
      .then(function () { load(); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function testGroup(group) {
    setTesting(true);
    setNotice('');
    post('/proxies/delay', { names: group.all })
      .then(function (result) {
        setTesting(false);
        var next = Object.assign({}, delays);
        Object.keys(result || {}).forEach(function (name) {
          next[name] = result[name] && result[name].delay;
        });
        setDelays(next);
      })
      .catch(function (error) {
        setTesting(false);
        setNotice(error.message || String(error));
      });
  }

  var groups = (data && data.groups) || [];

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, groups.length + ' groups'),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    !groups.length
      ? h(Card, { title: t('titleProxies') }, h('div', { className: 'cv-note' }, t('stopped')))
      : h(
          'div',
          { className: 'cv-grid' },
          groups.map(function (group) {
            return h(
              'div',
              { className: 'cv-col-12', key: group.name },
              h(Card, {
                title: group.name,
                icon: h(Icon, { name: 'proxies', size: 16 }),
                testid: 'group-' + group.name,
                actions: h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                  h(Chip, null, group.type),
                  h(Chip, { tone: 'success' }, (group.now || '').slice(0, 24)),
                  h(Button, { label: t('testProxy'), disabled: testing, onClick: function () { testGroup(group); } }),
                ),
              },
                h('div', { className: 'cv-node-grid' },
                  (group.all || []).map(function (name) {
                    var active = name === group.now;
                    var tone = nodeTone(delays[name]);
                    return h(
                      'button',
                      {
                        key: name,
                        type: 'button',
                        className: 'cv-node-tile' + (active ? ' is-active' : ''),
                        onClick: function () { select(group.name, name); },
                      },
                      h('span', { className: 'cv-node-tile-name' }, name),
                      tone ? h('span', { className: 'cv-delay is-' + tone }, formatDelay(delays[name])) : null,
                    );
                  }),
                ),
              ),
            );
          }),
        ),
  );
}

function ModeBar(props) {
  return h(Segmented, {
    value: props.mode,
    ariaLabel: props.t('mode'),
    options: [
      { value: 'rule', label: props.t('modeRule') },
      { value: 'global', label: props.t('modeGlobal') },
      { value: 'direct', label: props.t('modeDirect') },
    ],
    onChange: props.onChange,
  });
}

return __exports(["ProxiesPage","ModeBar"]);
  };
  __defs["pages/rules.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Chip } = __req("ui/button.js");
var { Icon } = __req("icons.js");
var { get } = __req("api.js");

function RulesPage(props) {
  var t = props.t;
  var [items, setItems] = React.useState([]);
  var [types, setTypes] = React.useState([]);
  var [query, setQuery] = React.useState('');
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    get('/rules')
      .then(function (data) {
        var list = (data && data.items) || [];
        setItems(list);
        var counts = {};
        list.forEach(function (rule) { counts[rule.type] = (counts[rule.type] || 0) + 1; });
        setTypes(Object.keys(counts).map(function (type) { return { type: type, count: counts[type] }; }));
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }, []);

  var visible = items.filter(function (rule) {
    if (!query) return true;
    return (rule.type + ' ' + rule.payload + ' ' + rule.proxy).toLowerCase().indexOf(query.toLowerCase()) >= 0;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, items.length + ' rules'),
      h('input', {
        className: 'cv-input',
        placeholder: 'search',
        value: query,
        onChange: function (event) { setQuery(event.target.value); },
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      types.slice(0, 8).map(function (entry) {
        return h('button', {
          key: entry.type,
          type: 'button',
          className: 'cv-chip',
          onClick: function () { setQuery(entry.type); },
        }, entry.type + ' · ' + entry.count);
      }),
    ),
    notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
    h(Card, { title: t('titleRules'), icon: h(Icon, { name: 'rules', size: 16 }) },
      visible.length
        ? h('div', { className: 'cv-table' },
            h('div', { className: 'cv-table-head' }, h('span', null, 'type'), h('span', null, 'payload'), h('span', null, 'proxy')),
            visible.slice(0, 200).map(function (rule, index) {
              return h('div', { className: 'cv-table-row', key: rule.type + index },
                h('span', { className: 'cv-ellipsis' }, rule.type),
                h('span', { className: 'cv-ellipsis', title: rule.payload }, rule.payload),
                h('span', { className: 'cv-ellipsis' }, rule.proxy),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('stopped')),
    ),
  );
}

return __exports(["RulesPage"]);
  };
  __defs["pages/settings.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button } = __req("ui/button.js");
var { Switch } = __req("ui/form.js");
var { Icon } = __req("icons.js");
var { get, post } = __req("api.js");

const FIELD_TYPES = {
  mode: 'string',
  externalProxyUrl: 'string',
  profilePath: 'string',
  subscriptionUserAgent: 'string',
  mixedPort: 'number',
  clashMode: 'enum:rule|global|direct',
  autoStart: 'boolean',
  failMode: 'enum:open|close',
  noProxyExtra: 'list',
  binaryVersion: 'string',
  logLevel: 'enum:debug|info|warn|error',
  healthIntervalMs: 'number',
  autoUpdateProfileHours: 'number',
  testUrl: 'string',
};

const SECTIONS = [
  { title: 'General', fields: ['clashMode', 'failMode', 'logLevel', 'autoStart'] },
  { title: 'Kernel', fields: ['binaryVersion', 'mixedPort', 'healthIntervalMs'] },
  { title: 'Subscription', fields: ['profilePath', 'subscriptionUserAgent', 'autoUpdateProfileHours', 'testUrl'] },
  { title: 'Network', fields: ['mode', 'externalProxyUrl', 'noProxyExtra'] },
];

function SettingsPage(props) {
  var t = props.t;
  var [config, setConfig] = React.useState(null);
  var [draft, setDraft] = React.useState({});
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/config')
      .then(function (data) {
        setConfig(data);
        setDraft({});
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  if (!config) return h('div', { className: 'cv-page-content' }, h('div', { className: 'cv-note' }, t('loading')));

  var editable = config.editableFields || [];
  var restartFields = config.restartFields || [];

  function valueOf(field) {
    return field in draft ? draft[field] : config[field];
  }

  function setField(field, value) {
    setDraft(function (prev) { return Object.assign({}, prev, { [field]: value }); });
  }

  function save() {
    var patch = {};
    Object.keys(draft).forEach(function (key) {
      if (JSON.stringify(draft[key]) !== JSON.stringify(config[key])) patch[key] = draft[key];
    });
    if (!Object.keys(patch).length) return;
    setBusy(true);
    setNotice('');
    post('/config', patch)
      .then(function (data) {
        setConfig(data);
        setDraft({});
        setBusy(false);
      })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  function renderField(field) {
    var type = FIELD_TYPES[field] || 'string';
    var value = valueOf(field);
    var changed = field in draft && JSON.stringify(draft[field]) !== JSON.stringify(config[field]);
    if (type === 'boolean') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h(Switch, { checked: Boolean(value), onChange: function (next) { setField(field, next); } }),
      );
    }
    if (type.indexOf('enum:') === 0) {
      var options = type.slice(5).split('|');
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('select', {
          className: 'cv-select',
          value: String(value ?? ''),
          onChange: function (event) { setField(field, event.target.value); },
        }, options.map(function (option) { return h('option', { key: option, value: option }, option); })),
      );
    }
    if (type === 'number') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('input', {
          className: 'cv-input',
          type: 'number',
          value: String(value ?? ''),
          onChange: function (event) { setField(field, Number(event.target.value)); },
        }),
      );
    }
    if (type === 'list') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('input', {
          className: 'cv-input',
          value: Array.isArray(value) ? value.join(', ') : String(value ?? ''),
          onChange: function (event) {
            setField(field, event.target.value.split(',').map(function (entry) { return entry.trim(); }).filter(Boolean));
          },
        }),
      );
    }
    return h('div', { className: 'cv-field', key: field },
      h('label', { className: 'cv-field-label' }, field + (changed && restartFields.indexOf(field) >= 0 ? ' (restart)' : '')),
      h('input', {
        className: 'cv-input',
        value: String(value ?? ''),
        onChange: function (event) { setField(field, event.target.value); },
      }),
    );
  }

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h('span', { className: 'cv-note' }, config.dataDir || ''),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
      h(Button, { variant: 'contained', label: t('save'), disabled: busy || !Object.keys(draft).length, onClick: save }),
    ),
    h('div', { className: 'cv-grid' },
      SECTIONS.map(function (section) {
        return h('div', { className: 'cv-col-6', key: section.title },
          h(Card, { title: section.title, icon: h(Icon, { name: 'settings', size: 16 }) },
            section.fields
              .filter(function (field) { return editable.indexOf(field) >= 0; })
              .map(renderField),
          ),
        );
      }),
      h('div', { className: 'cv-col-12' },
        h(Card, { title: 'Paths', icon: h(Icon, { name: 'folder', size: 16 }) },
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'dataDir'), h('span', { className: 'cv-mono' }, config.dataDir || '')),
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'runtimeConfig'), h('span', { className: 'cv-mono' }, config.runtimeConfigPath || '')),
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'restartFields'), h('span', { className: 'cv-mono' }, restartFields.join(', ')),
          ),
        ),
      ),
    ),
  );
}

return __exports(["SettingsPage"]);
  };
  __defs["pages/test.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h } = __req("ui/element.js");
var { Card } = __req("ui/card.js");
var { Button, Chip } = __req("ui/button.js");
var { Icon } = __req("icons.js");
var { get, post } = __req("api.js");
var { formatDelay } = __req("format.js");

function TestPage(props) {
  var t = props.t;
  var [groups, setGroups] = React.useState([]);
  var [group, setGroup] = React.useState('');
  var [results, setResults] = React.useState({});
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    get('/proxies')
      .then(function (data) {
        var list = (data && data.groups) || [];
        setGroups(list);
        if (list.length) setGroup(list[0].name);
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }, []);

  var active = groups.filter(function (item) { return item.name === group; })[0] || null;
  var nodes = (active && active.all) || [];

  function run() {
    setBusy(true);
    setNotice('');
    post('/proxies/delay', { nodes: nodes })
      .then(function (data) {
        setResults(data || {});
        setBusy(false);
      })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  var ordered = nodes
    .map(function (name) { return { name: name, result: results[name] }; })
    .sort(function (a, b) {
      var da = a.result && a.result.delay ? a.result.delay : Infinity;
      var db = b.result && b.result.delay ? b.result.delay : Infinity;
      return da - db;
    });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      groups.length
        ? h('select', {
            className: 'cv-select',
            value: group,
            onChange: function (event) { setGroup(event.target.value); },
          }, groups.map(function (item) { return h('option', { key: item.name, value: item.name }, item.name); }))
        : null,
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'speed', size: 14 }), label: busy ? t('testing') : t('testProxy'), disabled: busy || !nodes.length, onClick: run }),
    ),
    h(Card, { title: t('cardTest'), icon: h(Icon, { name: 'test', size: 16 }) },
      ordered.length
        ? h('div', { className: 'cv-grid' },
            ordered.slice(0, 80).map(function (entry) {
              var tone = entry.result && entry.result.alive ? 'success' : entry.result ? 'error' : null;
              return h('div', { className: 'cv-col-3', key: entry.name },
                h('div', { className: 'cv-node-tile' },
                  h('span', { className: 'cv-node-tile-name cv-ellipsis', title: entry.name }, entry.name),
                  h(Chip, { tone: tone }, formatDelay(entry.result && entry.result.delay)),
                ),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('none')),
    ),
  );
}

return __exports(["TestPage"]);
  };
  __defs["shell.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h, cx } = __req("ui/element.js");
var { Icon, BrandMark } = __req("icons.js");
var { injectStyles } = __req("styles.js");
var { makeT } = __req("i18n.js");
var { get } = __req("api.js");
var { DARK, LIGHT, cssVariables, tone } = __req("theme.js");
var { IconButton } = __req("ui/button.js");
var { HomePage } = __req("pages/home.js");
var { ProxiesPage } = __req("pages/proxies.js");
var { ProfilePage } = __req("pages/profile.js");
var { ConnectionsPage } = __req("pages/connections.js");
var { RulesPage } = __req("pages/rules.js");
var { LogsPage } = __req("pages/logs.js");
var { TestPage } = __req("pages/test.js");
var { SettingsPage } = __req("pages/settings.js");
var { formatBytes } = __req("format.js");

const STATUS_POLL_MS = 5000;
const TRAFFIC_POLL_MS = 2000;

const NAV_ITEMS = [
  { id: 'home', icon: 'home', key: 'titleHome' },
  { id: 'proxies', icon: 'proxies', key: 'titleProxies' },
  { id: 'profile', icon: 'profile', key: 'titleProfile' },
  { id: 'connections', icon: 'connections', key: 'titleConnections' },
  { id: 'rules', icon: 'rules', key: 'titleRules' },
  { id: 'logs', icon: 'logs', key: 'titleLogs' },
  { id: 'test', icon: 'test', key: 'titleTest' },
  { id: 'settings', icon: 'settings', key: 'titleSettings' },
];


function themeIsDark() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') return true;
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

function pickPage(page) {
  if (page === 'proxies') return ProxiesPage;
  if (page === 'profile') return ProfilePage;
  if (page === 'connections') return ConnectionsPage;
  if (page === 'rules') return RulesPage;
  if (page === 'logs') return LogsPage;
  if (page === 'test') return TestPage;
  if (page === 'settings') return SettingsPage;
  return HomePage;
}

function Placeholder(props) {
  return h('div', { className: 'cv-page-content' }, h('div', { className: 'cv-note' }, props.t('loading') + ' ' + props.title));
}

function App(props) {
  var [language, setLanguage] = React.useState('zh');
  var [page, setPage] = React.useState('home');
  var [status, setStatus] = React.useState(null);
  var [statusError, setStatusError] = React.useState(null);
  var [traffic, setTraffic] = React.useState({ up: 0, down: 0, memory: 0 });
  var t = makeT(language);
  var [systemDark, setSystemDark] = React.useState(themeIsDark());
  var isDark = (props.theme || 'system') === 'dark' || (props.theme !== 'light' && systemDark);
  var theme = tone(isDark ? DARK : LIGHT);

  React.useEffect(function () {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    var query = window.matchMedia('(prefers-color-scheme: dark)');
    function onChange(event) { setSystemDark(event.matches); }
    query.addEventListener('change', onChange);
    return function () { query.removeEventListener('change', onChange); };
  }, []);

  React.useEffect(function () {
    injectStyles(document);
  }, []);

  React.useEffect(function () {
    var alive = true;
    function pollStatus() {
      get('/status')
        .then(function (data) {
          if (!alive) return;
          setStatus(data);
          setStatusError(null);
        })
        .catch(function (error) {
          if (alive) setStatusError(error.message || String(error));
        });
    }
    pollStatus();
    var timer = setInterval(pollStatus, STATUS_POLL_MS);
    return function () {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  React.useEffect(function () {
    var alive = true;
    var timer = setInterval(function () {
      get('/traffic')
        .then(function (data) {
          if (alive) setTraffic(data || { up: 0, down: 0, memory: 0 });
        })
        .catch(function () {});
    }, TRAFFIC_POLL_MS);
    return function () {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  var currentItem = NAV_ITEMS.filter(function (item) { return item.id === page; })[0] || NAV_ITEMS[0];
  var Page = pickPage(page);
  var bodyProps = { t: t, lang: language, status: status, statusError: statusError, traffic: traffic, page: page };

  return h(
    'div',
    { className: 'cv-root', style: parseVars(cssVariables(theme)), 'data-theme': theme.mode },
    h(
      'div',
      { className: 'cv-rail' },
      h(
        'div',
        { className: 'cv-logo' },
        h(BrandMark, { size: 26 }),
        h('div', null,
          h('div', { className: 'cv-logo-name' }, 'Clash Verge'),
          h('div', { className: 'cv-logo-ver' }, status && status.coreVersion ? status.coreVersion : 'mihomo'),
        ),
      ),
      h(
        'div',
        { className: 'cv-menu' },
        NAV_ITEMS.map(function (item) {
          return h(
            'button',
            {
              key: item.id,
              type: 'button',
              className: cx('cv-menu-item', page === item.id && 'is-active'),
              onClick: function () { setPage(item.id); },
              'data-test': 'nav-' + item.id,
            },
            h(Icon, { name: item.icon, size: 18 }),
            h('span', null, t(item.key)),
          );
        }),
      ),
      h(
        'div',
        { className: 'cv-traffic' },
        h(
          'div',
          { className: 'cv-traffic-row' },
          h('span', { className: 'cv-traffic-up' }, '↑ ' + formatBytes(traffic.up)),
          h('span', { className: 'cv-traffic-down' }, '↓ ' + formatBytes(traffic.down)),
        ),
      ),
    ),
    h(
      'div',
      { className: 'cv-main' },
      h(
        'div',
        { className: 'cv-page-header' },
        h('div', { className: 'cv-page-title' }, t(currentItem.key)),
        h('div', { className: 'cv-page-actions' },
          h(IconButton, {
            icon: 'globe',
            title: t('language'),
            onClick: function () { setLanguage(language === 'zh' ? 'en' : 'zh'); },
          }),
          h(IconButton, {
            icon: 'refresh',
            title: t('refresh'),
            onClick: function () { setPage(currentItem.id); },
          }),
          h(StatusPill, { status: status, error: statusError, t: t }),
        ),
      ),
      h(
        'div',
        { className: 'cv-page-body' },
        Page ? h(Page, bodyProps) : h(Placeholder, { t: t, title: t(currentItem.key) }),
      ),
    ),
  );
}

function StatusPill(props) {
  var state = props.error ? 'error' : (props.status && props.status.state) || 'stopped';
  var tone = state === 'running' || state === 'external' ? 'success' : state === 'error' ? 'error' : 'warning';
  var label = state === 'error' ? props.t('loadFailed') : props.t('state' + state.charAt(0).toUpperCase() + state.slice(1)) || state;
  return h('span', { className: 'cv-chip cv-chip-' + tone }, label);
}

function parseVars(text) {
  var out = {};
  text.split(';').forEach(function (pair) {
    var index = pair.indexOf(':');
    if (index > 0) out[pair.slice(0, index)] = pair.slice(index + 1);
  });
  return out;
}

return __exports(["NAV_ITEMS","App"]);
  };
  __defs["styles.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const STYLE_ID = 'clash-proxy-styles';

const CSS = `
.cv-root{height:100%;display:flex;overflow:hidden;font-family:var(--cv-font);color:var(--cv-text);background:var(--cv-background);user-select:none}
.cv-rail{flex:0 0 200px;display:flex;flex-direction:column;height:100%;border-right:1px solid var(--cv-divider);background:var(--cv-rail);box-sizing:border-box}
.cv-logo{flex:0 0 58px;display:flex;align-items:center;gap:8px;padding:0 20px;box-sizing:border-box;color:var(--cv-text)}
.cv-logo-name{font-size:15px;font-weight:700;letter-spacing:.2px}
.cv-logo-ver{font-size:11px;color:var(--cv-text-2)}
.cv-menu{flex:1 1 80%;overflow-y:auto;padding:4px 8px 0}
.cv-menu::-webkit-scrollbar{width:0}
.cv-menu-item{display:flex;align-items:center;gap:10px;width:100%;height:38px;padding:0 12px;border:0;background:transparent;border-radius:8px;color:var(--cv-text-2);font-size:13.5px;font-family:inherit;cursor:pointer;text-align:left}
.cv-menu-item:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-menu-item.is-active{background:var(--cv-selected);color:var(--cv-text);font-weight:600}
.cv-menu-item .cv-icon{flex:0 0 auto}
.cv-traffic{flex:0 0 60px;display:flex;flex-direction:column;justify-content:center;padding:0 18px}
.cv-traffic-row{display:flex;align-items:center;gap:14px;font-size:12px;color:var(--cv-text-2);font-variant-numeric:tabular-nums}
.cv-traffic-up{color:var(--cv-secondary)}
.cv-traffic-down{color:var(--cv-primary)}
.cv-main{flex:1 1 100%;min-width:0;height:100%;display:flex;flex-direction:column;background:var(--cv-page)}
.cv-page-header{flex:0 0 58px;display:flex;align-items:center;justify-content:space-between;padding:0 20px;border-bottom:1px solid var(--cv-divider);box-sizing:border-box}
.cv-page-title{font-size:20px;font-weight:700}
.cv-page-actions{display:flex;align-items:center;gap:4px}
.cv-page-body{flex:1 1 auto;overflow:auto;padding:10px 0;scrollbar-gutter:stable}
.cv-page-body::-webkit-scrollbar{width:8px;height:8px;background:transparent}
.cv-page-body::-webkit-scrollbar-thumb{border-radius:6px;background:var(--cv-scroller)}
.cv-page-content{width:calc(100% - 40px);margin:0 auto}
.cv-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}
.cv-col-3{grid-column:span 3}.cv-col-4{grid-column:span 4}.cv-col-5{grid-column:span 5}.cv-col-6{grid-column:span 6}.cv-col-7{grid-column:span 7}.cv-col-8{grid-column:span 8}.cv-col-12{grid-column:span 12}
.cv-card{background:var(--cv-surface);border-radius:var(--cv-radius);border:1px solid var(--cv-divider);overflow:hidden;display:flex;flex-direction:column}
.cv-card-header{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 0}
.cv-card-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.cv-card-icon{display:inline-flex;color:var(--cv-primary)}
.cv-card-title{font-size:13px;font-weight:700;color:var(--cv-text)}
.cv-card-actions{display:flex;align-items:center;gap:6px}
.cv-card-body{padding:12px 16px 16px;flex:1 1 auto;min-height:0}
.cv-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 14px;border-radius:8px;border:1px solid transparent;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.cv-btn:disabled{opacity:.45;cursor:default}
.cv-btn-contained{background:var(--cv-primary);color:#fff}
.cv-btn-outlined{background:transparent;color:var(--cv-primary);border-color:var(--cv-primary)}
.cv-btn-ghost{background:transparent;color:var(--cv-text-2)}
.cv-btn-ghost:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-btn-danger{background:var(--cv-error);color:#fff}
.cv-btn-full{width:100%}
.cv-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:var(--cv-text-2);cursor:pointer;padding:0}
.cv-iconbtn:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-iconbtn.is-active{color:var(--cv-primary)}
.cv-iconbtn:disabled{opacity:.4;cursor:default}
.cv-chip{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:6px;font-size:11px;font-weight:600;background:var(--cv-hover);color:var(--cv-text-2);white-space:nowrap}
.cv-chip-primary{background:color-mix(in srgb,var(--cv-primary) 16%,transparent);color:var(--cv-primary)}
.cv-chip-success{background:color-mix(in srgb,var(--cv-success) 16%,transparent);color:var(--cv-success)}
.cv-chip-warning{background:color-mix(in srgb,var(--cv-warning) 18%,transparent);color:var(--cv-warning)}
.cv-chip-error{background:color-mix(in srgb,var(--cv-error) 16%,transparent);color:var(--cv-error)}
.cv-segmented{display:inline-flex;padding:2px;border-radius:8px;background:var(--cv-hover);gap:2px}
.cv-segment{border:0;background:transparent;border-radius:6px;height:26px;padding:0 12px;font-size:12.5px;font-family:inherit;color:var(--cv-text-2);cursor:pointer}
.cv-segment.is-active{background:var(--cv-surface);color:var(--cv-text);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.cv-select{height:30px;border-radius:8px;border:1px solid var(--cv-divider);background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;padding:0 8px}
.cv-switch{position:relative;width:36px;height:20px;border:0;border-radius:10px;background:var(--cv-hover);cursor:pointer;padding:0}
.cv-switch.is-on{background:var(--cv-primary)}
.cv-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.cv-switch.is-on .cv-switch-thumb{transform:translateX(16px)}
.cv-stat{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:6px 0;font-size:12.5px;border-bottom:1px dashed var(--cv-divider)}
.cv-stat:last-child{border-bottom:0}
.cv-stat-label{color:var(--cv-text-2)}
.cv-stat-value{color:var(--cv-text);font-weight:600;font-variant-numeric:tabular-nums}
.cv-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:28px 0;color:var(--cv-text-2);font-size:12.5px}
.cv-empty-title{font-size:13px;font-weight:600;color:var(--cv-text)}
.cv-note{padding:10px 12px;border-radius:8px;font-size:12px;color:var(--cv-text-2);background:var(--cv-hover)}
.cv-note.is-error{color:var(--cv-error);background:color-mix(in srgb,var(--cv-error) 12%,transparent)}
.cv-spark{display:block;width:100%;height:88px}
.cv-node{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--cv-hover);font-size:12.5px}
.cv-node-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.cv-delay{font-variant-numeric:tabular-nums;font-size:12px;color:var(--cv-text-2)}
.cv-delay.is-success{color:var(--cv-success)}.cv-delay.is-warning{color:var(--cv-warning)}.cv-delay.is-error{color:var(--cv-error)}

.cv-toolbar{display:flex;align-items:center;gap:8px;padding:0 0 10px;flex-wrap:wrap}
.cv-toolbar-spacer{flex:1 1 auto}
.cv-input{height:30px;min-width:120px;border-radius:8px;border:1px solid var(--cv-divider);background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;padding:0 10px;box-sizing:border-box}
.cv-input:focus{outline:none;border-color:var(--cv-primary)}
.cv-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--cv-text-2);word-break:break-all}
.cv-ellipsis{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-table{display:flex;flex-direction:column;font-size:12.5px}
.cv-table-head,.cv-table-row{display:grid;grid-template-columns:minmax(0,2.4fr) minmax(0,1.6fr) minmax(0,1.6fr) 72px 72px 36px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--cv-divider)}
.cv-table-head{color:var(--cv-text-2);font-weight:600;font-variant-numeric:tabular-nums}
.cv-table-row{font-variant-numeric:tabular-nums}
.cv-table-row:last-child{border-bottom:0}
.cv-log{margin:0;max-height:calc(100vh - 240px);overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.6;color:var(--cv-text);white-space:pre-wrap;word-break:break-all}
.cv-editor{width:100%;min-height:320px;max-height:calc(100vh - 260px);box-sizing:border-box;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-background);color:var(--cv-text);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;line-height:1.55;padding:10px;resize:vertical}
.cv-editor:focus{outline:none;border-color:var(--cv-primary)}
.cv-node-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.cv-node-tile{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;cursor:pointer;text-align:left}
.cv-node-tile:hover{border-color:var(--cv-primary)}
.cv-node-tile.is-active{border-color:var(--cv-primary);background:color-mix(in srgb,var(--cv-primary) 12%,transparent)}
.cv-node-tile-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.cv-profile-list{display:flex;flex-direction:column;gap:8px}
.cv-profile-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-surface)}
.cv-profile-row.is-current{border-color:var(--cv-primary)}
.cv-profile-main{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px}
.cv-profile-name{font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-profile-actions{display:flex;align-items:center;gap:4px}
.cv-field{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px dashed var(--cv-divider)}
.cv-field:last-child{border-bottom:0}
.cv-field-label{font-size:12.5px;color:var(--cv-text-2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;

function injectStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  var style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

return __exports(["STYLE_ID","injectStyles"]);
  };
  __defs["theme.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
const LIGHT = Object.freeze({
  mode: 'light',
  primary: '#007AFF',
  secondary: '#FC9B76',
  text: '#000000',
  textSecondary: '#3C3C4399',
  info: '#007AFF',
  error: '#FF3B30',
  warning: '#FF9500',
  success: '#06943D',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  page: '#FFFFFF',
  rail: '#F5F5F5',
  divider: 'rgba(0, 0, 0, 0.08)',
  hover: 'rgba(0, 0, 0, 0.06)',
  selected: 'rgba(0, 0, 0, 0.10)',
  scroller: '#8c8c8c',
});

const DARK = Object.freeze({
  mode: 'dark',
  primary: '#0A84FF',
  secondary: '#FF9F0A',
  text: '#FFFFFF',
  textSecondary: '#EBEBF599',
  info: '#0A84FF',
  error: '#FF453A',
  warning: '#FF9F0A',
  success: '#30D158',
  background: '#2E303D',
  surface: '#282A36',
  page: '#1e1f27',
  rail: '#2E303D',
  divider: 'rgba(255, 255, 255, 0.10)',
  hover: 'rgba(255, 255, 255, 0.07)',
  selected: 'rgba(255, 255, 255, 0.12)',
  scroller: '#5a5d6b',
});

const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", "Microsoft YaHei", Roboto, "Helvetica Neue", Arial, sans-serif, "Apple Color Emoji"';

function tone(theme) {
  return theme.mode === 'dark' ? DARK : LIGHT;
}

function cssVariables(theme) {
  return [
    `--cv-primary:${theme.primary}`,
    `--cv-secondary:${theme.secondary}`,
    `--cv-text:${theme.text}`,
    `--cv-text-2:${theme.textSecondary}`,
    `--cv-info:${theme.info}`,
    `--cv-error:${theme.error}`,
    `--cv-warning:${theme.warning}`,
    `--cv-success:${theme.success}`,
    `--cv-background:${theme.background}`,
    `--cv-surface:${theme.surface}`,
    `--cv-page:${theme.page}`,
    `--cv-rail:${theme.rail}`,
    `--cv-divider:${theme.divider}`,
    `--cv-hover:${theme.hover}`,
    `--cv-selected:${theme.selected}`,
    `--cv-scroller:${theme.scroller}`,
    '--cv-radius:8px',
    `--cv-font:${FONT_FAMILY}`,
  ].join(';');
}

return __exports(["LIGHT","DARK","FONT_FAMILY","tone","cssVariables"]);
  };
  __defs["ui/button.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h, cx } = __req("ui/element.js");
var { Icon } = __req("icons.js");

function Button(props) {
  var variant = props.variant || 'contained';
  return h(
    'button',
    {
      type: 'button',
      className: cx('cv-btn', 'cv-btn-' + variant, props.full && 'cv-btn-full', props.className),
      disabled: !!props.disabled,
      onClick: props.onClick,
      title: props.title,
      'data-test': props.testid,
    },
    props.icon ? h(Icon, { name: props.icon, size: 16 }) : null,
    props.label ? h('span', null, props.label) : null,
    props.children,
  );
}

function IconButton(props) {
  return h(
    'button',
    {
      type: 'button',
      className: cx('cv-iconbtn', props.active && 'is-active', props.className),
      disabled: !!props.disabled,
      onClick: props.onClick,
      title: props.title,
      'aria-label': props.ariaLabel || props.title,
      'data-test': props.testid,
    },
    h(Icon, { name: props.icon, size: props.size || 18 }),
  );
}

function Chip(props) {
  return h(
    'span',
    { className: cx('cv-chip', props.tone && 'cv-chip-' + props.tone, props.className) },
    props.children,
  );
}

return __exports(["Button","IconButton","Chip"]);
  };
  __defs["ui/card.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h, cx } = __req("ui/element.js");

function Card(props) {
  var style = props.style || {};
  return h(
    'div',
    {
      className: cx('cv-card', props.className),
      style: style,
      'data-test': props.testid,
    },
    props.title || props.actions
      ? h(
          'div',
          { className: 'cv-card-header' },
          h(
            'div',
            { className: 'cv-card-title-row' },
            props.icon ? h('span', { className: 'cv-card-icon' }, props.icon) : null,
            h('span', { className: 'cv-card-title' }, props.title || ''),
          ),
          props.actions ? h('div', { className: 'cv-card-actions' }, props.actions) : null,
        )
      : null,
    h('div', { className: 'cv-card-body' }, props.children),
  );
}

function Stat(props) {
  return h(
    'div',
    { className: cx('cv-stat', props.className) },
    h('span', { className: 'cv-stat-label' }, props.label || ''),
    h('span', { className: 'cv-stat-value' }, props.value === null || props.value === undefined ? '-' : props.value),
  );
}

function Empty(props) {
  return h(
    'div',
    { className: 'cv-empty' },
    h('div', { className: 'cv-empty-title' }, props.title || ''),
    props.hint ? h('div', { className: 'cv-empty-hint' }, props.hint) : null,
  );
}

return __exports(["Card","Stat","Empty"]);
  };
  __defs["ui/element.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");

const h = React.createElement;

function cx() {
  var out = '';
  for (var i = 0; i < arguments.length; i += 1) {
    var value = arguments[i];
    if (value) out += out ? ' ' + value : value;
  }
  return out;
}

function text(value) {
  if (value === null || value === undefined || value === false) return '';
  return String(value);
}

return __exports(["h","cx","text"]);
  };
  __defs["ui/form.js"] = function () {
    var __exports = function (names) { var out = {}; for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };
var React = __req("react");
var { h, cx } = __req("ui/element.js");

function Select(props) {
  var options = props.options || [];
  return h(
    'select',
    {
      className: cx('cv-select', props.className),
      value: props.value,
      disabled: !!props.disabled,
      onChange: props.onChange,
      'aria-label': props.ariaLabel,
      'data-test': props.testid,
    },
    options.map(function (option) {
      return h('option', { key: option.value, value: option.value }, option.label);
    }),
  );
}

function Switch(props) {
  return h(
    'button',
    {
      type: 'button',
      role: 'switch',
      'aria-checked': !!props.checked,
      className: cx('cv-switch', !!props.checked && 'is-on'),
      disabled: !!props.disabled,
      onClick: function () {
        if (props.onChange) props.onChange(!props.checked);
      },
      'data-test': props.testid,
    },
    h('span', { className: 'cv-switch-thumb' }),
  );
}

function Segmented(props) {
  var options = props.options || [];
  return h(
    'div',
    { className: cx('cv-segmented', props.className), role: 'tablist', 'aria-label': props.ariaLabel },
    options.map(function (option) {
      return h(
        'button',
        {
          key: option.value,
          type: 'button',
          role: 'tab',
          'aria-selected': props.value === option.value,
          className: cx('cv-segment', props.value === option.value && 'is-active'),
          disabled: !!option.disabled,
          onClick: function () {
            if (props.onChange) props.onChange(option.value);
          },
          'data-test': option.testid,
        },
        option.label,
      );
    }),
  );
}

return __exports(["Select","Switch","Segmented"]);
  };

    return __req("index.js");
  },
});
