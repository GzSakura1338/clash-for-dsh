// tabs/proxies.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { MODE_LABEL_KEYS, MODE_VALUES } from '../core.js';
import { Glyph, failedGroupIcons } from '../glyphs.js';
import { TunnelsCard } from './tunnels-card.js';
import { groupChildren, groupPlainNodes, groupsByName, includesText, nodeChips } from '../groups.js';
import { cx, scrollToRef, useResource } from '../hooks.js';
import { normalizeDelays, normalizeError, normalizeProxies, statusIsOn } from '../normalize.js';
import { Button, Card, CardError, Chip, DelayPill, EmptyState, Input, LabelText, Loading, Segmented } from '../primitives.js';
import { copyText } from '../lib/clipboard.js';
import { Fragment, createElement, useCallback, useEffect, useRef, useState } from '../react.js';
import { plainLabel } from '../text.js';
import { apiGet, apiPost } from '../transport.js';
import { sortNodes, visibleNodeChips } from '../lib/ordering.js';
import { activeFilter, HEAD_STATE_KEY, headStateOf, headStatesUnder, nextSortType, patchHeadState, readHeadStateStore, withHeadStates, writeHeadStateStore } from '../lib/head-state.js';
import { createDebouncer, FILTER_DEBOUNCE_MS } from '../lib/debounce.js';
import { isHttpUrl } from '../lib/url.js';
import { compileMatcher } from '../lib/filter.js';
import { matchNode } from '../lib/node-filter.js';
import { flagChips } from '../groups.js';
import { ProxyHead } from './proxy-head.js';
import { ProxyProvidersCard } from './proxy-providers.js';
export function groupNodeDelay(overlay, groupName, node) {
  var bucket = overlay[groupName];
  if (bucket && bucket[node.name] !== undefined) return bucket[node.name];
  return node.delay;
}

export function ProxyGroupIcon(props) {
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

export function ProxiesPage(props) {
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
    createElement(ProxyProvidersCard, { t: t, lang: props.lang, refreshToken: props.refreshToken }),
    createElement(TunnelsCard, { t: t, refreshToken: props.refreshToken }),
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
