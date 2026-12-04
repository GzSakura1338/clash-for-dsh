// Headless smoke for the browser bundle: builds client/src in memory, loads it
// through a stub module loader, runs plugin activation against a fake Cordis
// context, and renders the panel tree with a stub React to assert the shell
// and home cards exist. Catches linking errors, slot registrations without a
// page, and markup regressions that a plain `node --check` cannot see.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');

function buildBundle() {
  return execFileSync('node', [path.join(ROOT, 'tools', 'assemble-client.mjs'), '--stdout'], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
}

function stubReact() {
  function createElement(type, props, ...children) {
    const resolved = Object.assign({}, props || {});
    if (children.length) resolved.children = children.length === 1 ? children[0] : children;
    return { type, props: resolved, children };
  }
  function useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  }
  return {
    createElement,
    Fragment: 'Fragment',
    useState,
    useEffect() {},
    useLayoutEffect() {},
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useRef: () => ({ current: null }),
  };
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const entry of node) walk(entry, visit);
    return;
  }
  if (typeof node.type === 'function') {
    walk(node.type(node.props), visit);
    return;
  }
  visit(node);
  for (const child of node.children || []) walk(child, visit);
}

function findNode(root, predicate, hits = []) {
  if (!root || typeof root !== 'object') return hits;
  if (Array.isArray(root)) {
    for (const entry of root) findNode(entry, predicate, hits);
    return hits;
  }
  if (typeof root.type === 'function') {
    findNode(root.type(root.props), predicate, hits);
    return hits;
  }
  if (predicate(root)) hits.push(root);
  for (const child of root.children || []) findNode(child, predicate, hits);
  return hits;
}

function collect(root) {
  const classes = new Set();
  const counts = new Map();
  const testIds = new Set();
  const text = [];
  const visit = (node) => {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (typeof node === 'string' || typeof node === 'number') {
      text.push(String(node));
      return;
    }
    if (Array.isArray(node)) {
      for (const entry of node) visit(entry);
      return;
    }
    if (typeof node.type === 'function') {
      visit(node.type(node.props));
      return;
    }
    for (const chunk of node.props && node.props.className ? String(node.props.className).split(' ') : []) {
      if (!chunk) continue;
      classes.add(chunk);
      counts.set(chunk, (counts.get(chunk) || 0) + 1);
    }
    if (node.props && node.props['data-test']) testIds.add(node.props['data-test']);
    if (node.props && node.props['aria-label']) text.push(String(node.props['aria-label']));
    for (const child of node.children || []) visit(child);
  };
  visit(root);
  return { classes, counts, testIds, text: text.join(' ') };
}

const bundle = buildBundle();
const React = stubReact();
const registrations = [];
const localeRegistrations = [];
let exports = null;

const fakeDocument = {
  documentElement: { dataset: {}, style: {} },
  addEventListener() {},
  removeEventListener() {},
  querySelector() { return null; },
  getElementById() { return null; },
  head: { appendChild() {} },
  createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; },
  body: { appendChild() {}, removeChild() {} },
};

const window = {
  addEventListener() {},
  removeEventListener() {},
  setTimeout: () => 0,
  clearTimeout() {},
  setInterval: () => 0,
  clearInterval() {},
  matchMedia() {
    return { matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
  },
  document: fakeDocument,
  navigator: { language: 'en', clipboard: { writeText: async () => true } },
  localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
  __ModuleLoader__: {
    load({ factory }) {
      exports = factory((name) => {
        if (name === 'react') return React;
        throw new Error(`unexpected require: ${name}`);
      });
    },
  },
};

new Function('window', `${bundle}\nreturn window;`)(window);

const ctx = {
  effect(fn) {
    const disposer = fn();
    return () => {
      if (typeof disposer === 'function') disposer();
    };
  },
  locale: {
    register(ns, dict) {
      localeRegistrations.push({ ns, keys: Object.keys(dict) });
      return () => {};
    },
    bind(ns) {
      return (key) => (key === 'panelLabel' ? 'Clash' : key);
    },
    subscribe() {
      return () => {};
    },
  },
  slots: {
    inject(name, callback) {
      const result = callback();
      if (result && typeof result.next === 'function') {
        let step = result.next();
        while (!step && typeof result.next === 'function') step = result.next();
        while (step && !step.done) step = result.next();
      }
      return () => {};
    },
    register(options, component) {
      registrations.push({ slot: options.name, id: options.id || options.key, component, label: options.label });
      return () => {};
    },
  },
};

exports.apply(ctx);

const failures = [];
const pagesSeen = new Set();
const PAGE_MARKERS = {
  home: 'clash-proxy-home',
  proxies: 'clash-proxy-groups-card',
  subscription: 'clash-proxy-lib',
  connections: 'clash-proxy-connections-card',
  rules: 'clash-proxy-rules-card',
  logs: 'clash-proxy-logs-card',
  test: 'clash-proxy-test-toggle',
  settings: 'clash-proxy-settings',
  unlock: 'clash-proxy-unlock-grid',
};
if (registrations.length !== 2) failures.push(`expected 2 slot registrations, got ${registrations.length}`);
const panel = registrations.find((entry) => entry.slot === 'sidebar.panellist');
const main = registrations.find((entry) => entry.slot === 'main');
if (!panel) failures.push('sidebar.panellist registration missing');
if (!main) failures.push('main registration missing');
if (panel && typeof panel.label !== 'function') failures.push('panel label must be a function');
if (panel && panel.label() !== 'Clash') failures.push(`panel label resolved to ${panel && panel.label()} instead of Clash`);
if (!localeRegistrations.length) failures.push('locale dictionary not registered');

const opened = [];
const settingsTree = React.createElement(main.component, { initialPage: 'settings' });
const docsButton = findNode(settingsTree, (node) => node.props && /docs/i.test(String(node.props['aria-label'] || '')))[0];
if (!docsButton || typeof docsButton.props.onClick !== 'function') {
  failures.push('docs link is not wired');
} else {
  window.open = function (url) { opened.push(url); return { focus: function () {} }; };
  docsButton.props.onClick();
  if (!opened.length) failures.push('docs link did not call window.open');
  else if (opened[0].indexOf('http') !== 0) failures.push(`docs link opened ${opened[0]}`);
  else if (!/clash-verge-rev\.github\.io|github\.com/i.test(opened[0])) failures.push(`docs link opened an unexpected target ${opened[0]}`);
}

if (!bundle.includes("navigate('proxies')")) failures.push('tunnels shortcut missing');

const connectionsTree = React.createElement(main.component, { initialPage: 'connections' });
const allButtons = findNode(connectionsTree, (node) => node.type === 'button');
const columnToggle = findNode(connectionsTree, (node) => node.props && node.props['data-clash-columns'])[0];
if (!columnToggle) failures.push('column manager toggle does not reach the DOM');
else if (columnToggle.props['data-clash-columns'] !== 'closed') failures.push('column manager should start collapsed');

const proxiesTree = React.createElement(main.component, { initialPage: 'proxies' });
const expandAllNode = findNode(proxiesTree, (node) => node.props && node.props['data-clash-expand-all'])[0];
if (!expandAllNode) failures.push('expand-all control does not reach the DOM');
const collapseAllNode = findNode(proxiesTree, (node) => node.props && node.props['data-clash-collapse-all'])[0];
if (!collapseAllNode) failures.push('collapse-all control does not reach the DOM');


for (const [page, marker] of Object.entries(PAGE_MARKERS)) {
  try {
    const view = collect(React.createElement(main.component, { initialPage: page }));
    if (!view.classes.has('clash-proxy-content')) failures.push(`page ${page} rendered no content area`);
    if (page === 'home' && !view.classes.has(marker)) failures.push('home page marker missing');
    pagesSeen.add(page);
  } catch (error) {
    failures.push(`page ${page} threw: ${error && error.message}`);
  }
}

if (pagesSeen.size !== Object.keys(PAGE_MARKERS).length) failures.push(`rendered ${pagesSeen.size} of 9 pages`);

const tree = React.createElement(main.component, {});
const view = collect(tree);
const navItems = view.counts.get('clash-proxy-nav-item') || 0;
if (navItems !== 9) failures.push(`expected 9 nav entries, got ${navItems}`);
if ((view.counts.get('clash-proxy-card') || 0) < 8) failures.push('home cards missing');
if (!bundle.includes('connOrderDownload')) failures.push('connections toolbar missing');
if (!bundle.includes('connCloseSelected')) failures.push('connections multi-select missing');
if (!bundle.includes('data-clash-check')) failures.push('connection checkboxes missing');
if (!bundle.includes('data-clash-columns')) failures.push('connection column manager missing');
if (!bundle.includes('connCell')) failures.push('connection cells are not column driven');
if (!bundle.includes('connection-table-visibility')) failures.push('connection column model is not persisted');
if (!bundle.includes('clash-proxy-conn-list')) failures.push('connection list layout missing');
if (!bundle.includes('saveAppearance')) failures.push('appearance persistence missing');
if (!bundle.includes('clash-proxy-unlock-grid')) failures.push('unlock page missing');
if (!bundle.includes('data-clash-site')) failures.push('test sites missing');
if (!bundle.includes('data-clash-test-editor')) failures.push('test site editor missing');
if (!bundle.includes('clash-proxy-home-profile-select')) failures.push('home profile switcher missing');
if (!bundle.includes('clash-proxy-lib-option')) failures.push('profile options missing');
if (!bundle.includes('openExternal')) failures.push('external header links missing');
if (!bundle.includes('data-clash-backup')) failures.push('backup history missing');
if (!bundle.includes('data-clash-rule-link')) failures.push('rule link missing');
if (!bundle.includes('data-clash-rule-count')) failures.push('rule count missing');
if (!bundle.includes('data-clash-home-rule-link')) failures.push('home rule link missing');
if (!bundle.includes('data-clash-expand-all')) failures.push('group expand-all missing');
if (!bundle.includes('data-clash-kernel-settings')) failures.push('kernel settings link missing');
if (!bundle.includes('data-clash-close-all-confirm')) failures.push('close-all confirmation missing');
if (!bundle.includes('data-clash-udp')) failures.push('udp annotation missing');
if (!bundle.includes('data-clash-log-scope')) failures.push('log scope filter missing');
if (!bundle.includes('data-clash-filter-clear')) failures.push('filter clear missing');
if (!bundle.includes('data-clash-diag-log')) failures.push('diagnose log preview missing');
if (!bundle.includes('data-clash-mode-note')) failures.push('mode note missing');
if (!bundle.includes('data-clash-paste')) failures.push('profile paste field missing');
if (!bundle.includes('data-clash-dav')) failures.push('webdav panel missing');
if (!bundle.includes('data-clash-node-menu')) failures.push('node menu missing');
if (bundle.includes('onClick: noop')) failures.push('a control is still wired to noop');
if (bundle.includes('chosen.slice(0, 6)')) failures.push('the head card still truncates its group list');
if (!bundle.includes('clash-proxy-lib-drop')) failures.push('profile drop import missing');
if (!bundle.includes('ruleTypeFilter')) failures.push('rule type filter missing');
if (!bundle.includes('backup/restore')) failures.push('backup card missing');
if (!bundle.includes('sortDelay')) failures.push('proxy sort missing');
if (!bundle.includes('data-clash-head')) failures.push('proxy head missing');
if (!bundle.includes('hideUnavailable')) failures.push('hide-unavailable toggle missing');
if (!bundle.includes('copyEndpoint')) failures.push('endpoint copy actions missing');
if (!bundle.includes('copyPath')) failures.push('directory copy actions missing');
if (!bundle.includes('notSupportedHere')) failures.push('disabled-switch hints missing');
if (!bundle.includes('coreBehind')) failures.push('core update check missing');
if (!bundle.includes('fieldEgress')) failures.push('egress policy row missing');
if (!bundle.includes('exportJson')) failures.push('diagnostics export missing');
if (!bundle.includes('exportText')) failures.push('log export missing');
if (!bundle.includes('exportCsv')) failures.push('connections export missing');
if (!bundle.includes('effectAllowed')) failures.push('profile drag reorder missing');
if (!bundle.includes('/system')) failures.push('system info probe missing');
if (!bundle.includes('runningMode')) failures.push('settings running mode row missing');
if (!bundle.includes('reasonTun')) failures.push('settings disable reasons missing');
if (!bundle.includes('coreReady')) failures.push('core ready state missing');
if (!bundle.includes('data-clash-provider')) failures.push('rule providers card missing');
if (!bundle.includes('data-clash-proxy-provider')) failures.push('proxy providers card missing');
if (!bundle.includes('data-clash-provider-all')) failures.push('proxy provider update-all control missing');
if (!bundle.includes('data-clash-conn-detail')) failures.push('connection detail panel missing');
if (!bundle.includes('data-clash-sort')) failures.push('connection header sorting missing');
if (!bundle.includes('data-clash-col-grip')) failures.push('column resize grips missing');
if (!bundle.includes('data-clash-runtime-load')) failures.push('runtime config viewer missing');
if (!bundle.includes('data-clash-detail-rule')) failures.push('detail rule link missing');
if (!view.classes.has('clash-proxy-rail') || !view.classes.has('clash-proxy-main')) failures.push('shell layout classes missing');
if (view.text.indexOf('Clash Verge') < 0) failures.push('brand text missing');
if (!bundle.includes('clash-proxy-lib-row')) failures.push('profile library page missing from the bundle');
if (!bundle.includes('ProfileLibraryPage')) failures.push('subscription tab is not wired to the profile library');
for (const label of ['首页', '代理', '订阅', '连接', '规则', '日志', '测试', '设置']) {
  if (view.text.indexOf(label) < 0) failures.push(`missing nav label ${label}`);
}

if (process.env.SMOKE_DUMP) {
  console.log('classes:', [...view.classes].sort().join(' '));
  console.log('testids:', [...view.testIds].join(' '));
  console.log('text:', view.text.slice(0, 300));
}

if (failures.length) {
  console.error('client smoke failed:');
  for (const failure of failures) console.error(` - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`client smoke: ok — ${bundle.length} byte bundle, 2 slot registrations, ${navItems} nav entries, ${view.counts.get('clash-proxy-card')} cards`);
}
void fs;
