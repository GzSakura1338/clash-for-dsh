// tabs/connections.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { CONNECTIONS_POLL_MS } from '../core.js';
import { Glyph } from '../glyphs.js';
import { cx, useInterval, useNowStamp, useResource } from '../hooks.js';
import { destinationText, normalizeConnections, normalizeError } from '../normalize.js';
import { Button, Card, CardError, Input, LabelText, Segmented } from '../primitives.js';
import { Fragment, createElement, useCallback, useEffect, useRef, useState } from '../react.js';
import { formatBytes, formatDuration, plainLabel } from '../text.js';
import { apiGet, apiPost } from '../transport.js';
import { orderConnections } from '../lib/ordering.js';
import { compileMatcher } from '../lib/filter.js';
import { CONN_CHAIN_EMPTY, chainText, rateText, rateTotal, totalText } from '../lib/conn-view.js';
import { closedSummary, trackClosed } from '../lib/conn-history.js';
import { exportCsv } from '../lib/download.js';
export function connectionChainText(entry) {
  var chains = entry && entry.chains ? entry.chains : [];
  if (!chains.length) return '';
  var labels = [];
  for (var i = 0; i < chains.length; i += 1) labels.push(plainLabel(chains[i]));
  return labels.join(' \u203A ');
}

export function ConnectionsPage(props) {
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
              createElement('th', null, t('connHost')),
              createElement('th', null, t('connRule')),
              createElement('th', { className: 'clash-proxy-is-optional' }, t('connChains')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connUpload')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connDownload')),
              createElement('th', { className: 'clash-proxy-is-num' }, t('connDuration')),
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
                createElement('td', { className: 'clash-proxy-conn-host' },
                  createElement(LabelText, { value: destinationText(entry) || t('noneDash') })
                ),
                createElement('td', { className: 'clash-proxy-conn-rule' },
                  entry.rule && props.focusRules
                    ? createElement('button', { type: 'button', className: 'clash-proxy-rule-link', 'data-clash-rule-link': encodeURIComponent(entry.rule),
                      onClick: function () { props.focusRules(entry.rule); } }, plainLabel(entry.rule))
                    : null,
                  entry.rule
                    ? createElement(Fragment, null,
                      createElement(LabelText, { value: entry.rule }),
                      entry.rulePayload ? createElement('span', { className: 'clash-proxy-rule-type' }, ' / ' + plainLabel(entry.rulePayload)) : null
                    )
                    : createElement('span', { className: 'clash-proxy-rule-type' }, t('noneDash'))
                ),
                createElement('td', { className: 'clash-proxy-conn-chains clash-proxy-is-optional' },
                  connectionChainText(entry) || t('noneDash')
                ),
                createElement('td', { className: 'clash-proxy-is-num clash-proxy-conn-rate' }, speedCell(entry, 'upSpeed', t)),
                createElement('td', { className: 'clash-proxy-is-num clash-proxy-conn-rate' }, speedCell(entry, 'downSpeed', t)),
                createElement('td', { className: 'clash-proxy-is-num' }, formatDuration(entry.startMs, nowMs)),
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

export function speedCell(entry, key, t) {
  return createElement(Fragment, null,
    createElement('span', { className: 'clash-proxy-conn-rate-now' }, rateText(entry[key], t('noneDash'))),
    createElement('span', { className: 'clash-proxy-conn-rate-total' }, totalText(rateTotal(entry, key), t('noneDash'))));
}

export function SearchFilter(props) {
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

export function filterMatcher(query, flags) {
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

export function InboxState(props) {
  return createElement('div', { className: cx('clash-proxy-inbox', props.className) },
    createElement(Glyph, { name: 'inbox', size: 64 }),
    createElement('span', null, props.text)
  );
}
