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
import { liveEntry } from '../lib/conn-detail.js';
import { sortBy, sortIndicator, toggleSorting } from '../lib/conn-sort.js';
import { clampWidth, readWidths, widthOf, writeWidths } from '../lib/conn-columns.js';
import { ConnDetail } from './conn-detail.js';
import { closedSummary, trackClosed } from '../lib/conn-history.js';
import { exportCsv } from '../lib/download.js';
import { CONN_COLUMNS, defaultVisibility, isVisible, moveColumn, readOrder, readVisibility, resetColumns, toggleColumn, visibleColumns, writeColumns } from '../lib/conn-columns.js';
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
  var [detailId, setDetailId] = useState(null);
  var [sorting, setSorting] = useState(null);
  var [widths, setWidths] = useState({});
  function columnWidth(id) { return widthOf(widths, id); }

  function startResize(id, event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    var startX = event && event.clientX !== undefined ? event.clientX : 0;
    var from = columnWidth(id);
    function move(moveEvent) {
      var delta = (moveEvent && moveEvent.clientX !== undefined ? moveEvent.clientX : startX) - startX;
      var next = Object.assign({}, widths);
      next[id] = clampWidth(id, from + delta);
      setWidths(next);
    }
    function stop() {
      if (typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return;
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', stop);
      setWidths(function (current) {
        writeWidths(columnsStore.current, current);
        return current;
      });
    }
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
  }
  function toggleSort(field) { setSorting(function (previous) { return toggleSorting(previous, field); }); }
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
    setWidths(readWidths(storage));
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
  visible = sortBy(visible, sorting);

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
    setDetailId(function (previous) { return previous === id ? null : id; });
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement(ConnDetail, {
      t: t,
      entry: liveEntry(visible.filter(function (entry) { return entry.id === detailId; })[0] || null, connections),
      nowMs: nowMs,
      closed: connTab === 'closed',
      closing: closingId === detailId,
      onClose: function () { setDetailId(null); },
      onCloseConnection: function (id) { closeOne(id); setDetailId(null); },
      focusRules: props.focusRules
    }),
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
                var indicator = sortIndicator(sorting, column.id);
                return createElement('th', {
                  key: column.id,
                  className: column.className + (indicator ? ' is-sorted' : ''),
                  'data-clash-sort': column.id,
                  style: { width: columnWidth(column.id) + 'px' },
                  onClick: function () { toggleSort(column.id); }
                }, t(column.labelKey), indicator ? createElement('span', { className: 'clash-proxy-sort-mark' }, indicator) : null,
                createElement('span', {
                  className: 'clash-proxy-col-grip',
                  'data-clash-col-grip': column.id,
                  onMouseDown: function (event) { if (event && typeof event.stopPropagation === 'function') event.stopPropagation(); startResize(column.id, event); }
                }));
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

export function connRuleCell(entry, ctx) {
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
