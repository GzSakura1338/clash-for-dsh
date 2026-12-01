import React from 'react';
import { h, cx } from './ui/element.js';
import { Icon, BrandMark } from './icons.js';
import { injectStyles } from './styles.js';
import { makeT } from './i18n.js';
import { get } from './api.js';
import { DARK, LIGHT, cssVariables, tone } from './theme.js';
import { IconButton } from './ui/button.js';
import { HomePage } from './pages/home.js';
import { ProxiesPage } from './pages/proxies.js';
import { ProfilePage } from './pages/profile.js';
import { ConnectionsPage } from './pages/connections.js';
import { RulesPage } from './pages/rules.js';
import { LogsPage } from './pages/logs.js';
import { TestPage } from './pages/test.js';
import { SettingsPage } from './pages/settings.js';
import { formatBytes } from './format.js';

const STATUS_POLL_MS = 5000;
const TRAFFIC_POLL_MS = 2000;

export const NAV_ITEMS = [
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

export function App(props) {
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
