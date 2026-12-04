import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const porter = read('tools/port-client.mjs');

const MARKERS = [
  ['saveAppearance', 'client/src/panel.js', '外观即时保存'],
  ['startPageApplied', 'client/src/panel.js', '启动页回填'],
  ['railPinned', 'client/src/panel.js', '侧栏窄栏固定'],
  ['accentStyle', 'client/src/panel.js', '主题色变量'],
  ['hideUnavailable', 'client/src/tabs/proxies.js', '隐藏不可用节点'],
  ['matchNode', 'client/src/tabs/proxies.js', '节点查询语法（delay/type）'],
  ['headStates', 'client/src/tabs/proxies.js', '分组级排序/筛选状态'],
  ['activeFilter', 'client/src/tabs/proxies.js', '分组筛选缓存'],
  ['data-clash-show-type', 'client/src/tabs/proxies.js', '分组级协议标签开关'],
  ['writeFilter', 'client/src/tabs/proxies.js', '筛选输入防抖'],
  ['closeFilter', 'client/src/tabs/proxies.js', '关闭筛选时冲刷待写入文本'],
  ['nodeQueryHint', 'client/src/tabs/proxies.js', '查询语法提示'],
  ['isHttpUrl', 'client/src/tabs/proxies.js', '分组测速地址校验'],
  ['focusedName: focusGroup', 'client/src/tabs/proxies.js', '头卡与组行共享状态'],
  ['stateHint', 'client/src/tabs/proxy-head.js', '头卡状态摘要', true],
  ['function memberOf(', 'client/src/normalize.js', '成员能力位继承'],
  ['flagChips(currentMember)', 'client/src/tabs/proxies.js', '迷你行能力位'],
  ['data-clash-locate', 'client/src/tabs/proxies.js', '定位当前节点'],
  ['data-clash-head-grid', 'client/src/tabs/proxy-head.js', '头卡组数标记', true],
  ['data-clash-conn-tab', 'client/src/tabs/connections.js', '活动/已关闭切换'],
  ['data-clash-clear-closed', 'client/src/tabs/connections.js', '清空已关闭'],
  ['data-clash-columns', 'client/src/tabs/connections.js', '连接页列管理器'],
  ['connCell', 'client/src/tabs/connections.js', '连接表按列渲染'],
  ['connection-table-visibility', 'client/src/lib/conn-columns.js', '列可见性持久化键', true],
  ['data-clash-group-sort', 'client/src/tabs/proxies.js', '分组排序状态'],
  ['ProxyProvidersCard', 'client/src/tabs/proxies.js', '订阅提供者卡片'],
  ['data-clash-provider-all', 'client/src/tabs/proxy-providers.js', '订阅提供者全部更新', true],
  ['data-clash-proxy-provider', 'client/src/tabs/proxy-providers.js', '订阅提供者行', true],
  ['data-clash-conn-detail', 'client/src/tabs/conn-detail.js', '连接详情面板', true],
  ['liveEntry', 'client/src/lib/conn-detail.js', '详情跟随最新轮询', true],
  ['data-clash-sort', 'client/src/tabs/connections.js', '表头排序'],
  ['sortBy', 'client/src/lib/conn-sort.js', '列排序纯函数', true],
  ['data-clash-col-grip', 'client/src/tabs/connections.js', '列宽拖拽手柄'],
  ['connection-table-widths', 'client/src/lib/conn-columns.js', '列宽持久化键', true],
  ['data-clash-runtime-load', 'client/src/tabs/profile-library.js', '运行时配置查看', true],
  ['data-clash-detail-rule', 'client/src/tabs/conn-detail.js', '详情规则可点', true],
  ['kvTitle', 'client/src/primitives.js', 'hover title on a key value row'],
  ['data-clash-egress-check', 'client/src/tabs/home.js', 'manual egress re-check button'],
  ['openNodeMenu', 'client/src/tabs/proxies.js', '节点右键菜单'],
  ['focusRules', 'client/src/tabs/connections.js', '连接页规则跳转'],
  ['ruleQuery', 'client/src/tabs/rules.js', '规则页查询跟随'],
  ['typeFilter', 'client/src/tabs/rules.js', '规则类型筛选'],
  ['logScope', 'client/src/tabs/logs.js', '日志模块筛选'],
  ['clearFilter', 'client/src/tabs/connections.js', '清空筛选按钮'],
  ['changeLayout', 'client/src/tabs/connections.js', '连接视图持久化'],
  ['exportText', 'client/src/tabs/logs.js', '日志导出'],
  ['data-clash-dav', 'client/src/tabs/profile-library.js', 'WebDAV 面板', true],
  ['TestSites', 'client/src/tabs/settings.js', '测速站点编辑器'],
  ['TunnelsCard', 'client/src/tabs/proxies.js', '隧道内联卡'],
  ['ProxyHead', 'client/src/tabs/proxies.js', '代理由头卡'],
  ['scriptTimeoutMs', 'client/src/tabs/settings.js', '脚本超时字段'],
];

test('generated sources keep every injected feature', () => {
  const missing = [];
  for (const [marker, file, label] of MARKERS) {
    if (!read(file).includes(marker)) missing.push(`${label} (${marker}) missing from ${file}`);
  }
  assert.deepEqual(missing, []);
});

test('the porter still owns every injected feature', () => {
  const orphan = [];
  for (const [marker, , label, handWritten] of MARKERS) {
    if (handWritten) continue;
    if (!porter.includes(marker)) orphan.push(`${label} (${marker}) is not written by tools/port-client.mjs`);
  }
  assert.deepEqual(orphan, [], `features would vanish on the next port:\n${orphan.join('\n')}`);
});

test('no panel control is left without an action', () => {
  const files = ['client/src/tabs/settings.js', 'client/src/tabs/home.js', 'client/src/panel.js'];
  for (const file of files) {
    assert.ok(!read(file).includes('onClick: noop'), `${file} still wires onClick: noop`);
  }
});
