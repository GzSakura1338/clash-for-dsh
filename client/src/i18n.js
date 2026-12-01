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

export function bindFramework(bind) {
  FRAMEWORK = typeof bind === 'function' ? bind : null;
}

export function dictionary(lang) {
  return lang === 'en' ? EN : ZH;
}

export function makeT(lang) {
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

export function panelLabel() {
  if (typeof FRAMEWORK === 'function') {
    var bound = FRAMEWORK('panelLabel');
    if (typeof bound === 'string') return bound;
  }
  return ZH.panelLabel;
}
