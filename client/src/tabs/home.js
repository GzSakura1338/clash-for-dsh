// tabs/home.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { TrafficGraph } from '../charts.js';
import { MODE_LABEL_KEYS, MODE_VALUES } from '../core.js';
import { Glyph } from '../glyphs.js';
import { nodeChips } from '../groups.js';
import { useInterval, useNowStamp, useResource } from '../hooks.js';
import { normalizeConfig, normalizeConnections, normalizeDelays, normalizeError, normalizeProxies, normalizeRules, normalizeTestResult, normalizeTraffic, stateLabelKey, stateTone, statusIsOn } from '../normalize.js';
import { Banner, Button, Card, CardError, Chip, DelayPill, KV, Segmented, Select, StatusDot, Switch } from '../primitives.js';
import { Fragment, createElement, useCallback, useState } from '../react.js';
import { IpCard } from './net-card.js';
import { InboxState } from './connections.js';
import { formatBytes, formatMemory, formatRate, formatTime, formatUptime, plainLabel } from '../text.js';
import { apiGet, apiPost } from '../transport.js';
export function currentNodes(groups) {
  return (groups || []).map(function (group) {
    var node = null;
    for (var i = 0; i < group.nodes.length; i += 1) {
      if (group.nodes[i].name === group.now) { node = group.nodes[i]; break; }
    }
    return { group: group, node: node };
  });
}

export function kernelActions(view) {
  var t = view.t;
  if (!view.status || view.status.state === 'stopped' || view.status.state === 'unconfigured') {
    return [
      createElement(Button, {
        key: 'start',
        variant: 'primary',
        small: true,
        icon: 'play',
        label: t('start'),
        busy: view.busy === 'start',
        onClick: function () { view.run('start'); }
      })
    ];
  }
  return [
    createElement(Button, {
      key: 'stop',
      variant: 'danger',
      small: true,
      icon: 'stop',
      label: t('stop'),
      disabled: view.busy !== null && view.busy !== 'stop',
      busy: view.busy === 'stop',
      onClick: function () { view.ask('stop'); }
    }),
    createElement(Button, {
      key: 'restart',
      small: true,
      icon: 'restart',
      label: t('restart'),
      disabled: view.busy !== null && view.busy !== 'restart',
      busy: view.busy === 'restart',
      onClick: function () { view.ask('restart'); }
    })
  ];
}

export function HomePage(props) {
  var t = props.t;
  var [groupName, setGroupName] = useState('');
  var [nodeBusy, setNodeBusy] = useState(false);
  var [currentDelay, setCurrentDelay] = useState(null);
  var [busy, setBusy] = useState(null);
  var [confirmAction, setConfirmAction] = useState(null);
  var [actionError, setActionError] = useState(null);
  var [modeBusy, setModeBusy] = useState(false);
  var [testBusy, setTestBusy] = useState(false);
  var [testResult, setTestResult] = useState(null);
  var [testError, setTestError] = useState(null);
  var nowMs = useNowStamp(1000);

  var proxiesResource = useResource(useCallback(function () {
    return apiGet('/proxies');
  }, [props.refreshToken]), [props.refreshToken]);

  var configResource = useResource(useCallback(function () {
    return apiGet('/config');
  }, [props.refreshToken]), [props.refreshToken]);

  var traffic = props.traffic || normalizeTraffic(null);
  var status = props.status;
  var rulesResource = useResource(useCallback(function () {
    return apiGet('/rules');
  }, [props.refreshToken]), [props.refreshToken]);
  var homeRules = normalizeRules(rulesResource.data, status).rules || [];
  var homeRuleCounts = {};
  var homeMatchTarget = '';
  for (var hr = 0; hr < homeRules.length; hr += 1) {
    var hrRule = homeRules[hr] || {};
    if (typeof hrRule.proxy === 'string' && hrRule.proxy) {
      homeRuleCounts[hrRule.proxy] = (homeRuleCounts[hrRule.proxy] || 0) + 1;
    }
    if (!homeMatchTarget && hrRule.type === 'Match' && typeof hrRule.proxy === 'string') homeMatchTarget = hrRule.proxy;
  }
  var proxies = normalizeProxies(proxiesResource.data);
  var config = normalizeConfig(configResource.data);
  var groups = proxies.groups || [];
  var entries = currentNodes(groups);
  var current = entries.find(function (entry) { return entry.group.name === groupName; }) ||
    entries.find(function (entry) { return entry.group.type === 'Selector' && entry.group.name !== 'GLOBAL'; }) || entries[0];
  var nodes = current ? current.group.nodes : [];
  var selected = current && current.node;
  var delay = selected && currentDelay && currentDelay.name === selected.name && currentDelay.group === current.group.name
    ? currentDelay.delay : selected && selected.delay;
  var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);
  var system = systemResource.data || null;
  var subscription = status && status.subscription;
  var profileResource = useResource(useCallback(function () { return apiGet('/profiles'); }, [props.refreshToken]), [props.refreshToken]);
  var profileItems = (profileResource.data && profileResource.data.items) || [];
  var activeProfile =
    profileItems.find(function (item) { return item.uid === (profileResource.data && profileResource.data.current); }) || null;

  function switchProfile(uid) {
    if (!uid || uid === (activeProfile && activeProfile.uid)) return;
    apiPost('/profiles/' + uid + '/select', {}).then(function (result) {
      if (result && result.ok) { props.notice('success', t('profileSwitchDone')); props.refreshStatus(); props.refresh(); }
      else setActionError(normalizeError(result && result.error));
    });
  }
  var subExtra = (subscription && subscription.extra) || {};
  var subUsed = (subExtra.upload || 0) + (subExtra.download || 0);
  var subTotal = subExtra.total || 0;
  var subUsage = formatBytes(subUsed) + ' / ' + (subTotal ? formatBytes(subTotal) : '\u2014');
  var subPercent = subTotal ? Math.min(100, Math.round((subUsed * 100) / subTotal)) : 0;
  var source = subscription && subscription.host ? subscription.host.split('://')[0] : t('noneDash');
  var connectionsResource = useResource(useCallback(function () {
    return apiGet('/connections');
  }, [props.refreshToken]), [props.refreshToken]);
  useInterval(function () {
    if (statusIsOn(status)) connectionsResource.reload();
  }, 3000);
  var connections = normalizeConnections(connectionsResource.data).connections.length;

  function changeNode(name) {
    if (!current || current.group.now === name || nodeBusy) return;
    setNodeBusy(true);
    setActionError(null);
    apiPost('/proxies/select', { group: current.group.name, node: name }).then(function (result) {
      setNodeBusy(false);
      if (result && result.ok) {
        proxiesResource.reload();
        props.refreshStatus();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function measureCurrent() {
    if (!selected || nodeBusy) return;
    setNodeBusy(true);
    setActionError(null);
    apiPost('/proxies/delay', { group: current.group.name, nodes: [selected.name] }).then(function (result) {
      setNodeBusy(false);
      if (result && result.ok) {
        setCurrentDelay({ group: current.group.name, name: selected.name, delay: normalizeDelays(result.data)[selected.name] });
        proxiesResource.reload();
      } else setActionError(normalizeError(result && result.error));
    });
  }
  var uptimeMs = null;
  if (status && status.startedAt) {
    uptimeMs = Math.max(0, nowMs - status.startedAt);
  } else if (status) {
    uptimeMs = status.uptimeMs;
  }
  var stateText = status ? t(stateLabelKey(status.state)) : t('stateUnknown');
  var modeValue = status && status.clashMode ? status.clashMode : 'rule';
  var modeIcons = { rule: 'directions', global: 'language', direct: 'multiStop' };
  var modeOptions = MODE_VALUES.map(function (value) {
    return { value: value, label: t(MODE_LABEL_KEYS[value]), icon: modeIcons[value] };
  });

  function run(action) {
    setConfirmAction(null);
    setBusy(action);
    setActionError(null);
    apiPost('/' + action).then(function (result) {
      setBusy(null);
      if (result && result.ok) {
        props.notice('success', t(action === 'start' ? 'start' : action === 'stop' ? 'stop' : 'restart'));
        props.refresh();
      } else {
        setActionError(normalizeError(result && result.error));
      }
    });
  }

  function ask(action) {
    setActionError(null);
    setConfirmAction(action);
  }

  function changeMode(next) {
    if (next === modeValue || modeBusy) return;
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

  function runTest() {
    setTestBusy(true);
    setTestError(null);
    apiPost('/test').then(function (result) {
      setTestBusy(false);
      if (result && result.ok) {
        setTestResult(normalizeTestResult(result.data));
      } else {
        setTestError(normalizeError(result && result.error));
      }
    });
  }

  var confirmText = confirmAction === 'stop' ? t('stopConfirm') : confirmAction === 'restart' ? t('restartConfirm') : null;

  return createElement(Fragment, null,
    createElement(CardError, { t: t, error: actionError, onDismiss: function () { setActionError(null); } }),
    createElement('div', { className: 'clash-proxy-home' },
      createElement(Card, {
        className: 'clash-proxy-home-subscription',
        title: t('titleSubscription'),
        icon: 'cloudUpload',
        actions: createElement(Button, {
          label: t('titleSubscription'), icon: 'nav-profiles',
          onClick: function () { props.navigate('subscription'); }
        })
      },
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'nav-profiles', size: 18 }),
          createElement('span', { className: 'clash-proxy-home-profile-select' },
            createElement(Select, { value: activeProfile ? activeProfile.uid : '', ariaLabel: t('profileSwitch'),
              options: profileItems.length
                ? profileItems.map(function (item) { return { value: item.uid, label: item.name }; })
                : [{ value: '', label: t('noneDash') }],
              onChange: function (event) { switchProfile(event.target.value); } })
          )
        ),
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'history', size: 18 }),
          t('subscriptionUpdatedAt') + ': ' + (subscription && subscription.updatedAt ? formatTime(subscription.updatedAt) : t('noneDash'))
        ),
        createElement('div', { className: 'clash-proxy-home-profile-row' },
          createElement(Glyph, { name: 'speed', size: 18 }),
          t('profileUsage') + ': ' + subUsage
        ),
        createElement('small', { className: 'clash-proxy-profile-percent' }, String(subPercent) + '%'),
        createElement('div', { className: 'clash-proxy-profile-progress', title: t('subUsageNote') }, createElement('div', { className: 'clash-proxy-profile-progress-fill', style: { width: String(subPercent) + '%' } }))
      ),
      createElement(Card, {
        className: 'clash-proxy-home-current',
        title: t('cardCurrent'),
        icon: 'networkCheck',
        actions: createElement(Fragment, null,
          createElement(Button, { iconOnly: true, icon: 'wifiTest', label: t('groupTestNodes'), disabled: !selected, busy: nodeBusy, onClick: measureCurrent }),
          createElement(Button, { iconOnly: true, icon: 'sort', label: t('sortNodes'), disabled: true }),
          createElement(Button, { label: t('titleProxies'), icon: 'chevronRight', onClick: function () { props.navigate('proxies'); } })
        )
      },
        current ? createElement(Fragment, null,
          createElement('div', { className: 'clash-proxy-current-chip' },
            createElement('div', null,
              createElement('div', { className: 'clash-proxy-current-name' }, plainLabel(current.group.now)),
              createElement('div', { className: 'clash-proxy-current-types' },
                selected ? nodeChips(selected).map(function (chip) { return createElement(Chip, { key: chip, label: chip }); }) : null
              )
            ),
            delay > 0 ? createElement('span', { className: 'clash-proxy-current-delay' }, Math.round(delay)) : null
          ),
          createElement('fieldset', { className: 'clash-proxy-current-select' },
            createElement('legend', null, t('ruleEntry')),
            createElement(Select, { value: current.group.name, onChange: function (event) { setGroupName(event.target.value); },
              options: groups.map(function (group) { return { value: group.name, label: plainLabel(group.name) }; }), ariaLabel: t('ruleEntry') }),
            createElement('small', { className: 'clash-proxy-current-hint' },
              props.focusRules
                ? createElement('button', { type: 'button', className: 'clash-proxy-rule-link', 'data-clash-home-rule-link': encodeURIComponent(current.group.name),
                  onClick: function () { props.focusRules(current.group.name); } },
                  (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +
                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))
                : (current.group.name === homeMatchTarget ? (props.lang === 'zh' ? '默认 · ' : 'Default · ') : '') +
                  (homeRuleCounts[current.group.name] || 0) + (props.lang === 'zh' ? ' 条规则' : ' rules'))
          ),
          createElement('fieldset', { className: 'clash-proxy-current-select' },
            createElement('legend', null, t('nodeEntry')),
            createElement(Select, { value: current.group.now, disabled: nodeBusy,
              onChange: function (event) { changeNode(event.target.value); },
              options: nodes.map(function (node) { return { value: node.name, label: plainLabel(node.name) }; }), ariaLabel: t('nodeEntry') }),
            delay > 0 ? createElement('span', { className: 'clash-proxy-current-delay' }, Math.round(delay)) : null
          )
        ) : createElement(InboxState, { text: proxiesResource.loading ? t('loading') : t('groupEmpty') })
      ),
      createElement(Card, { title: t('networkCard'), icon: 'nav-profiles', className: 'clash-proxy-home-network' },
        createElement(Segmented, {
          options: [{ value: 'system', label: t('systemProxy'), icon: 'computer' }, { value: 'tun', label: t('tunMode'), icon: 'troubleshoot' }],
          value: 'system', disabled: true, block: true, ariaLabel: t('networkCard')
        }),
        createElement('div', { className: 'clash-proxy-mode-note' }, t('networkInfo'), ' ', createElement(Glyph, { name: 'help', size: 13 })),
        createElement('div', { className: 'clash-proxy-network-control' },
          createElement('div', null,
            createElement(Glyph, { name: 'playCircle', size: 24 }),
            t('systemProxy'),
            createElement(Glyph, { name: 'nav-settings', size: 18 }),
            createElement(Switch, { checked: false, disabled: true, ariaLabel: t('systemProxy') })
          )
        )
      ),
      createElement(Card, {
        className: 'clash-proxy-home-mode',
        title: t('cardMode'),
        subtitle: t('hintMode'),
        icon: 'router'
      },
        createElement(Segmented, {
          options: modeOptions,
          value: modeValue,
          onChange: changeMode,
          disabled: modeBusy,
          block: true,
          ariaLabel: t('fieldMode')
        }),
        createElement('div', { className: 'clash-proxy-mode-note' }, t(modeValue === 'global' ? 'modeGlobalNote' : modeValue === 'direct' ? 'modeDirectNote' : 'modeRuleNote'))
      ),
      createElement(Card, {
        className: 'clash-proxy-home-span clash-proxy-home-traffic',
        title: t('trafficStats'),
        icon: 'speed'
      },
        createElement('div', { className: 'clash-proxy-home-plot', 'aria-label': t('trafficHint') },
          createElement('span', null, t('trafficUp')),
          createElement('span', null, t('trafficDown')),
          createElement('small', { className: 'clash-proxy-plot-window' }, t('trafficWindow')),
          createElement(TrafficGraph, { samples: props.trafficSamples }),
          createElement('small', { className: 'clash-proxy-plot-count' }, props.lang === 'zh'
            ? '数据点：' + props.trafficSamples.length + ' | 压缩后：' + props.trafficSamples.length + ' | 帧率：15'
            : 'Samples: ' + props.trafficSamples.length + ' | Compressed: ' + props.trafficSamples.length + ' | FPS: 15'),
          createElement('small', { className: 'clash-proxy-plot-smooth' }, props.lang === 'zh' ? '平滑' : 'Smooth')
        ),
        createElement('div', { className: 'clash-proxy-home-metrics' },
          [
            [t('uploadSpeed'), 'arrowUp', formatRate(traffic.up) || '0.00 B/s', 'upload'],
            [t('downloadSpeed'), 'arrowDown', formatRate(traffic.down) || '0.00 B/s', 'download'],
            [props.lang === 'zh' ? '活跃连接' : 'Active connections', 'link', String(connections), 'connections'],
            [t('connUpload'), 'cloudUploadRounded', formatBytes(traffic.upTotal) || '0.00 B', 'upload'],
            [t('connDownload'), 'cloudDownload', formatBytes(traffic.downTotal) || '0.00 B', 'download'],
            [t('kernelMemory'), 'chip', formatMemory(traffic.memoryBytes) || '0.00 B', 'memory']
          ].map(function (metric, index) {
            return createElement('div', { key: index, className: 'clash-proxy-home-metric is-' + metric[3] },
              createElement(Glyph, { name: metric[1], size: 22 }),
              createElement('div', null, metric[0], createElement('strong', null, metric[2]))
            );
          })
        )
      ),
      createElement(Card, {
        className: 'clash-proxy-home-test',
        title: t('websiteTests'),
        icon: 'wifiTest'
      },
        createElement('div', { className: 'clash-proxy-test-result' },
          createElement(Button, {
            small: true,
            variant: 'primary',
            icon: 'play',
            label: t('test'),
            busy: testBusy,
            onClick: runTest
          }),
          testResult ? createElement(Chip, {
            label: testResult.ok ? t('testOk') : t('testFail'),
            tone: testResult.ok ? 'success' : 'error'
          }) : null,
          testResult && testResult.status ? createElement(Chip, {
            label: t('testStatus') + ' ' + String(testResult.status)
          }) : null,
          testResult ? createElement(DelayPill, { t: t, delay: testResult.ms }) : createElement('span', { className: 'clash-proxy-muted' }, t('testHint'))
        ),
        testResult && testResult.url ? createElement('div', { className: 'clash-proxy-test-url' }, plainLabel(testResult.url)) : null,
        createElement(CardError, { t: t, error: testError, onDismiss: function () { setTestError(null); } })
      ),
      createElement(IpCard, { t: t, refreshToken: props.refreshToken }),
      createElement(Card, {
        className: 'clash-proxy-home-kernel',
        title: t('cardKernel'),
        subtitle: t('hintKernel'),
        icon: 'activity',
        actions: createElement(Fragment, null,
          createElement(Button, { variant: 'ghost', icon: 'refresh', label: t('egressCheck'), 'data-clash-egress-check': '1',
            onClick: function () {
              apiPost('/egress/check').then(function (result) {
                var fieldLabel = { mixed: t('fieldMixedPort'), controller: t('fieldControllerPort'), mode: t('cardMode'), generation: t('egressGeneration') };
                var changeText = result.changes && result.changes.length
                  ? result.changes.map(function (change) { return (fieldLabel[change.field] || change.field) + ' ' + change.from + ' ' + String.fromCharCode(8594) + ' ' + change.to; }).join('  ')
                  : (result.detail || t('egressDrift'));
                props.notice('success', result.aligned ? t('egressCheckDone') : changeText);
                props.refreshStatus();
              }).catch(function (err) {
                props.notice('error', normalizeError(err));
              });
            } }),
          props.navigate
            ? createElement(Button, { variant: 'ghost', icon: 'settings', label: t('kernelSettings'), 'data-clash-kernel-settings': '1',
              onClick: function () { props.navigate('settings'); } })
            : null
        )
      },
        createElement('div', { className: 'clash-proxy-state-line' },
          createElement(StatusDot, { tone: status ? stateTone(status.state) : 'muted' }),
          createElement('span', { className: 'clash-proxy-state-text' }, stateText),
          createElement('span', { className: 'clash-proxy-state-meta' },
            t('fieldUptime') + ' ' + formatUptime(t, uptimeMs))
        ),
        createElement(KV, { k: t('fieldMixedPort'), v: status && status.mixedPort ? String(status.mixedPort) : t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldControllerPort'), v: status && status.controllerPort ? String(status.controllerPort) : t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldBinary'), v: (status && status.binaryVersion) || t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldKernel'), v: (status && status.kernelVersion) || t('noneDash'), mono: true }),
        createElement(KV, { k: t('fieldEgress'), v: status ? (status.egressDrift ? t('egressDrift') : status.policyInstalled ? t('egressAligned') : t('disabled')) : t('noneDash'), kvTitle: status && status.egressDetail ? status.egressDetail : undefined }),
        createElement(KV, { k: t('fieldFailMode'), v: status && status.failMode === 'closed' ? t('failModeClosed') : t('failModeOpen') }),
        status && status.lastError ? createElement(Banner, {
          tone: 'error',
          title: t('kernelLastError'),
          message: status.lastError
        }) : null,
        confirmAction ? createElement(Banner, {
          tone: 'warn',
          title: confirmText,
          dismissLabel: t('cancel'),
          onDismiss: function () { setConfirmAction(null); }
        }) : null,
        confirmAction ? createElement('div', { className: 'clash-proxy-kernel-actions' },
          createElement(Button, {
            variant: confirmAction === 'stop' ? 'danger' : 'primary',
            small: true,
            label: t('confirm'),
            onClick: function () { run(confirmAction); }
          }),
          createElement(Button, {
            variant: 'ghost',
            small: true,
            label: t('cancel'),
            onClick: function () { setConfirmAction(null); }
          })
        ) : null,
        createElement('div', { className: 'clash-proxy-kernel-actions' },
          kernelActions({
            t: t,
            status: status,
            busy: busy,
            run: run,
            ask: ask
          })
        )
      ),
      createElement(Card, {
        title: t('cardSystem'),
        subtitle: t('hintSystem'),
        icon: 'nav-settings'
      },
        createElement(KV, { k: t('fieldSystem'), v: system ? system.platform + ' ' + system.release + ' / ' + system.arch : t('noneDash') }),
        createElement(KV, { k: t('fieldMemory'), v: system ? formatBytes(system.memoryBytes) : t('noneDash') }),
        createElement(KV, {
          k: t('settingsDataDir'),
          v: (config && config.dataDir) || t('noneDash'),
          mono: true
        }),
        createElement(KV, {
          k: t('settingsSubscriptionSource'),
          v: status && status.subscription && status.subscription.host ? status.subscription.host : t('noneDash'),
          mono: true
        }),
        createElement(KV, {
          k: t('fieldFailMode'),
          v: status && status.failMode === 'closed' ? t('failModeClosed') : t('failModeOpen')
        })
      )
    )
  );
}

// ------------------------------------------------------------- proxies page
