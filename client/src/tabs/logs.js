// tabs/logs.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { DEFAULT_LOG_LINES, LOGS_POLL_MS, LOG_LEVEL_VALUES } from '../core.js';
import { cx, useInterval, useResource } from '../hooks.js';
import { normalizeLogs, statusIsOn } from '../normalize.js';
import { Button, Card, Select } from '../primitives.js';
import { exportText } from '../lib/download.js';
import { createElement, useCallback, useState } from '../react.js';
import { InboxState, SearchFilter, filterMatcher } from './connections.js';
import { parseLogLine, plainLabel } from '../text.js';
import { apiGet } from '../transport.js';
export function LogsPage(props) {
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
  if (newestFirst) visible.reverse();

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
