// panel.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { TrafficWidget } from './charts.js';
import { LANG, NAV_ITEMS, PAGE_META } from './core.js';
import { detectHostZoom, ensureStyles } from './css.js';
import { NavIcon, VergeBrandIcon } from './glyphs.js';
import { CLASH_DOCS, PROJECT_REPO, TELEGRAM_CHANNEL, openExternal } from './lib/open-external.js';
import { cx, useNarrow, useNotice, useStatusPolling, useTraffic } from './hooks.js';
import { makeT, setPanelLang } from './messages.js';
import { apiGet } from './transport.js';
import { normalizeError, normalizeStatus, stateLabelKey } from './normalize.js';
import { Button, CardError, Notice } from './primitives.js';
import { createElement, useCallback, useEffect, useRef, useState } from './react.js';
import { ConnectionsPage } from './tabs/connections.js';
import { HomePage } from './tabs/home.js';
import { LogsPage } from './tabs/logs.js';
import { ProfileLibraryPage } from './tabs/profile-library.js';
import { UnlockPage } from './tabs/unlock.js';
import { ProxiesPage } from './tabs/proxies.js';
import { RulesPage } from './tabs/rules.js';
import { SettingsPage } from './tabs/settings.js';
import { TestPage } from './tabs/test.js';
export function ClashProxyPage(props) {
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
