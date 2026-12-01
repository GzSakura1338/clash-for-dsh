// tabs/test.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { TEST_CHUNK_SIZE } from '../core.js';
import { averageOf, chunkList, groupPlainNodes, groupsByName, maxOf, minOf } from '../groups.js';
import { cx, useResource } from '../hooks.js';
import { normalizeDelays, normalizeProxies } from '../normalize.js';
import { Button, Card, CardError, Chip, DelayPill, LabelText, Select } from '../primitives.js';
import { Fragment, createElement, useCallback, useRef, useState } from '../react.js';
import { InboxState } from './connections.js';
import { plainLabel } from '../text.js';
import { apiGet, apiPost } from '../transport.js';
export function TestPage(props) {
  var t = props.t;
  var [showLatency, setShowLatency] = useState(false);
  var [groupName, setGroupName] = useState('');
  var [results, setResults] = useState({});
  var [running, setRunning] = useState(false);
  var [tested, setTested] = useState(0);
  var [total, setTotal] = useState(0);
  var [actionError, setActionError] = useState(null);
  var stopFlag = useRef(false);
  var generation = useRef(0);
  var acc = useRef({});

  var resource = useResource(useCallback(function () {
    return apiGet('/proxies');
  }, [props.refreshToken]), [props.refreshToken]);

  var proxies = normalizeProxies(resource.data);
  var groups = proxies.groups || [];
  var map = groupsByName(groups);
  var effective = groupName && map[groupName] ? groupName : (groups.length ? groups[0].name : '');
  var activeGroup = map[effective] || null;
  var nodes = activeGroup ? groupPlainNodes(activeGroup, map) : [];
  var groupOptions = groups.map(function (group) {
    return { value: group.name, label: plainLabel(group.name) };
  });

  function stopRun() {
    stopFlag.current = true;
    setRunning(false);
  }

  function startRun() {
    if (!activeGroup || running) return;
    var names = nodes.map(function (node) { return node.name; });
    if (!names.length) {
      props.notice('info', t('testGroupEmpty'));
      return;
    }
    stopFlag.current = false;
    generation.current += 1;
    var myGeneration = generation.current;
    acc.current = {};
    setResults({});
    setTested(0);
    setTotal(names.length);
    setRunning(true);
    setActionError(null);
    var chunks = chunkList(names, TEST_CHUNK_SIZE);
    var index = 0;

    function finish(kind) {
      if (generation.current !== myGeneration) return;
      setRunning(false);
      if (kind === 'cancelled') props.notice('info', t('testCancelled'));
      else props.notice('success', t('testDone'));
    }

    function step() {
      if (generation.current !== myGeneration) return;
      if (stopFlag.current) {
        finish('cancelled');
        return;
      }
      if (index >= chunks.length) {
        finish('done');
        return;
      }
      var part = chunks[index];
      index += 1;
      apiPost('/proxies/delay', { nodes: part, group: effective }).then(function (result) {
        if (generation.current !== myGeneration) return;
        var values = result && result.ok ? normalizeDelays(result.data) : {};
        for (var i = 0; i < part.length; i += 1) {
          var name = part[i];
          var value = values[name];
          acc.current[name] = (value !== undefined && value !== null) ? value : -1;
        }
        var snapshot = {};
        for (var key in acc.current) {
          if (Object.prototype.hasOwnProperty.call(acc.current, key)) snapshot[key] = acc.current[key];
        }
        setResults(snapshot);
        setTested(Object.keys(snapshot).length);
        step();
      });
    }

    step();
  }

  function changeGroup(next) {
    if (running) {
      stopFlag.current = true;
      generation.current += 1;
      setRunning(false);
    }
    setResults({});
    setTested(0);
    setTotal(0);
    setActionError(null);
    setGroupName(next);
  }

  var valid = [];
  if (nodes.length && results) {
    for (var i = 0; i < nodes.length; i += 1) {
      var delayValue = results[nodes[i].name];
      if (delayValue !== undefined && delayValue !== null && Number(delayValue) > 0) valid.push(Number(delayValue));
    }
  }
  var fastest = valid.length ? minOf(valid) : null;
  var slowest = valid.length ? maxOf(valid) : null;
  var average = valid.length ? averageOf(valid) : null;

  function renderRow(node) {
    var delayValue = results[node.name];
    var pending = delayValue === undefined || delayValue === null;
    return createElement('div', {
      key: 'test-' + encodeURIComponent(node.name),
      className: cx('clash-proxy-testrow', !pending && Number(delayValue) <= 0 ? 'is-error' : null),
      'data-clash-test-node': encodeURIComponent(node.name)
    },
      createElement('span', { className: 'clash-proxy-testrow-name' },
        createElement(LabelText, { value: node.name, title: plainLabel(node.name) })
      ),
      createElement('span', { className: 'clash-proxy-testrow-state' },
        pending
          ? createElement(Chip, { label: t('testPending'), tone: 'muted' })
          : createElement(DelayPill, { t: t, delay: delayValue })
      )
    );
  }

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, { icon: 'refresh', label: t('testAll'), variant: 'primary', disabled: true })
    ),
    createElement(InboxState, { text: t('noUnlockTest') }),
    createElement('div', { className: 'clash-proxy-test-toggle' },
      createElement(Button, { label: t('nodeTest'), variant: 'ghost', icon: showLatency ? 'chevronUp' : 'chevronDown',
        onClick: function () { setShowLatency(!showLatency); } })
    ),
    showLatency ? createElement(Card, {
      title: t('cardTest'),
      subtitle: t('subtitleTest'),
      icon: 'wifiTest',
      className: 'clash-proxy-testcard'
    },
      createElement('div', { className: 'clash-proxy-test-head' },
        createElement(Select, {
          value: effective,
          onChange: function (event) { changeGroup(event.target.value); },
          options: groupOptions,
          ariaLabel: t('testGroupSelect')
        }),
        createElement(Button, {
          variant: 'primary',
          icon: 'play',
          label: t('testStart'),
          busy: running,
          disabled: !activeGroup,
          onClick: startRun
        }),
        running ? createElement(Button, {
          variant: 'danger',
          icon: 'stop',
          label: t('testStop'),
          onClick: stopRun
        }) : null,
        createElement('div', { className: 'clash-proxy-test-progress' },
          t('testProgress') + ' ' + String(tested) + ' / ' + String(total || nodes.length)
        )
      ),
      createElement('div', { className: 'clash-proxy-test-totals' },
        createElement('span', null, t('testFastest'), ' ', fastest !== null ? createElement(DelayPill, { t: t, delay: fastest }) : t('testNoResult')),
        createElement('span', null, t('testSlowest'), ' ', slowest !== null ? createElement(DelayPill, { t: t, delay: slowest }) : t('testNoResult')),
        createElement('span', null, t('testAverage'), ' ', average !== null ? createElement(DelayPill, { t: t, delay: average }) : t('testNoResult'))
      ),
      resource.error ? createElement(CardError, {
        t: t,
        error: resource.error,
        onDismiss: function () { resource.setError(null); }
      }) : null,
      nodes.length
        ? createElement('div', { className: 'clash-proxy-testlist' }, nodes.map(renderRow))
        : createElement('div', { className: 'clash-proxy-test-empty' },
          resource.loading ? t('loading') : (activeGroup ? t('testGroupEmpty') : t('testSelectHint')))
    ) : null
  );
}

// ------------------------------------------------------------- settings page
