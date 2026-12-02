// tabs/settings.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { CONFIG_LOG_LEVEL_OPTIONS } from '../core.js';
import { Glyph } from '../glyphs.js';
import { includesText } from '../groups.js';
import { cx, noop, useResource } from '../hooks.js';
import { checkLabelKey, normalizeConfig, normalizeDiagnose, normalizeError, normalizeTraffic } from '../normalize.js';
import { Banner, Button, Card, CardError, Chip, EmptyState, Input, Loading, Row, Segmented, Select, Switch } from '../primitives.js';
import { Fragment, createElement, useCallback, useEffect, useMemo, useState } from '../react.js';
import { CoreRow } from './core-row.js';
import { NAV_ITEMS } from '../core.js';
import { TestSitesEditor } from './test-sites-editor.js';
import { formatMemory, formatTime, plainLabel } from '../text.js';
import { apiGet, apiPost } from '../transport.js';
import { exportJson } from '../lib/download.js';
import { copyText } from '../lib/clipboard.js';
import { dirOfFile } from '../lib/paths.js';
export function formFromConfig(config) {
  if (!config) return null;
  return {
    mode: config.mode || 'mihomo',
    externalProxyUrl: config.externalProxyUrl || '',
    profilePath: config.profilePath || '',
    subscriptionUserAgent: config.subscriptionUserAgent || '',
    mixedPort: config.mixedPort === null || config.mixedPort === undefined ? '' : String(config.mixedPort),
    clashMode: config.clashMode || 'rule',
    autoStart: !!config.autoStart,
    failMode: config.failMode || 'open',
    noProxyExtra: (config.noProxyExtra || []).join('\n'),
    binaryVersion: config.binaryVersion || '',
    logLevel: config.logLevel || 'info',
    healthIntervalMs: config.healthIntervalMs === null || config.healthIntervalMs === undefined ? '' : String(config.healthIntervalMs),
    autoUpdateProfileHours: config.autoUpdateProfileHours === null || config.autoUpdateProfileHours === undefined ? '' : String(config.autoUpdateProfileHours),
    testUrl: config.testUrl || '',
    startPage: config.startPage || 'home',
    startupScript: config.startupScript || '',
    accentColor: config.accentColor || '',
    railCollapsed: !!config.railCollapsed,
    autoBackupHours: config.autoBackupHours === null || config.autoBackupHours === undefined ? '0' : String(config.autoBackupHours),
    scriptTimeoutMs: config.scriptTimeoutMs === null || config.scriptTimeoutMs === undefined ? '2000' : String(config.scriptTimeoutMs),
    testSites: (config.testSites || []).map(function (site) { return { name: site.name, url: site.url }; }),
    ipv6: !!config.ipv6,
    unifiedDelay: !!config.unifiedDelay
  };
}

export function splitNoProxyList(text) {
  return String(text || '').split(/[\s,]+/).map(function (item) { return item.trim(); }).filter(Boolean);
}

export function copyPath(props, config, kind, t) {
  var dir = '';
  if (config) {
    if (kind === 'config') dir = config.dataDir || '';
    else if (kind === 'logs') dir = dirOfFile(config.logPath || '') || (config.dataDir || '');
    else if (kind === 'core') dir = config.cacheDir || '';
    else if (kind === 'backup') dir = config.dataDir ? config.dataDir + '/backups' : '';
  }
  if (!dir) { if (props.notice) props.notice('warning', t('configure')); return; }
  copyText(dir).then(function (okay) {
    if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? dir : t('copyFailed') + ' ' + dir);
  });
}

export function copyEndpoint(props, t, port, lang) {
  var url = port ? 'http://127.0.0.1:' + port : '';
  if (!url) { if (props.notice) props.notice('warning', lang === 'zh' ? '端口尚未分配' : 'port not assigned'); return; }
  var label = lang === 'zh' ? '已复制 ' + url : 'copied ' + url;
  try {
    if (navigator && navigator.clipboard) navigator.clipboard.writeText(url);
  } catch (error) {}
  if (props.notice) props.notice('success', label);
}

export function SettingsPage(props) {
  var t = props.t;
  var status = props.status;
  var systemResource = useResource(useCallback(function () { return apiGet('/system'); }, [props.refreshToken]), [props.refreshToken]);
  var system = systemResource.data || null;
  var [settingsQuery, setSettingsQuery] = useState('');
  var showNotice = props.notice || noop;
  var [busy, setBusy] = useState('');
  var [initial, setInitial] = useState(null);
  var [form, setForm] = useState(null);
  var [validation, setValidation] = useState(null);
  var [saveError, setSaveError] = useState(null);
  var [diagnose, setDiagnose] = useState(null);
  var [diagnoseError, setDiagnoseError] = useState(null);
  var [diagnoseAt, setDiagnoseAt] = useState(null);

  var resource = useResource(useCallback(function () {
    return apiGet('/config');
  }, [props.refreshToken]), [props.refreshToken]);

  var coreRecorded = !!(resource.data && resource.data.binaryRecord && Array.isArray(resource.data.binaryRecord.versions) && resource.data.binaryVersion && resource.data.binaryRecord.versions.indexOf(resource.data.binaryVersion) >= 0);
  var coreBehind = Boolean(props.status && props.status.kernelVersion && resource.data && resource.data.binaryVersion && props.status.kernelVersion !== resource.data.binaryVersion);

  var trafficResource = useResource(useCallback(function () {
    return apiGet('/traffic');
  }, [props.refreshToken]), [props.refreshToken]);

  useEffect(function () {
    if (!resource.data) return;
    var normalized = normalizeConfig(resource.data);
    if (!normalized) return;
    setInitial(normalized);
    setForm(formFromConfig(normalized));
    setValidation(null);
    setSaveError(null);
  }, [resource.data]);

  var editable = initial && initial.editableFields.length ? initial.editableFields : [];

  function isEditable(key) {
    return !editable.length || editable.indexOf(key) >= 0;
  }

  function updateField(key, value) {
    setForm(function (previous) {
      if (!previous) return previous;
      var next = Object.assign({}, previous);
      next[key] = value;
      return next;
    });
    setValidation(null);
  }

  var dirtyPaths = useMemo(function () {
    if (!form || !initial) return [];
    var base = formFromConfig(initial);
    return Object.keys(base).filter(function (key) {
      return form[key] !== base[key];
    });
  }, [form, initial]);

  var dirty = dirtyPaths.length > 0;

  useEffect(function () {
    if (props.onDirtyChange) props.onDirtyChange(dirty);
    return undefined;
  }, [dirty]);

  function validate() {
    var problems = [];
    var portValue = String(form.mixedPort).trim();
    if (portValue !== '') {
      var port = Number(portValue);
      if (!isFinite(port) || Math.floor(port) !== port || port < 0 || port > 65535) problems.push(t('portInvalid'));
    }
    var hoursValue = String(form.autoUpdateProfileHours).trim();
    if (hoursValue !== '') {
      var hours = Number(hoursValue);
      if (!isFinite(hours) || Math.floor(hours) !== hours || hours < 0) problems.push(t('hoursInvalid'));
    }
    var healthValue = String(form.healthIntervalMs).trim();
    if (healthValue !== '') {
      var health = Number(healthValue);
      if (!isFinite(health) || Math.floor(health) !== health || health < 0) problems.push(t('healthInvalid'));
    }
    (form.testSites || []).forEach(function (site) {
      if (!String(site.name || '').trim()) problems.push(t('testSiteNameInvalid'));
      else if (!/^https?:\/\//i.test(String(site.url || '').trim())) problems.push(t('testSiteUrlInvalid'));
    });
    var testUrlValue = String(form.testUrl).trim();
    if (testUrlValue && !/^https?:\/\//i.test(testUrlValue)) problems.push(t('testUrlInvalid'));
    var externalValue = String(form.externalProxyUrl).trim();
    if (externalValue && !/^(http|https|socks5):\/\//i.test(externalValue)) problems.push(t('externalUrlInvalid'));
    return problems;
  }

  function buildPayload() {
    var base = formFromConfig(initial);
    var payload = {};
    function add(key, value) {
      if (base[key] !== form[key] && isEditable(key)) payload[key] = value;
    }
    add('mode', form.mode);
    add('externalProxyUrl', form.externalProxyUrl.trim());
    add('profilePath', form.profilePath.trim());
    add('subscriptionUserAgent', form.subscriptionUserAgent.trim());
    add('mixedPort', form.mixedPort.trim() === '' ? 0 : Number(form.mixedPort.trim()));
    add('clashMode', form.clashMode);
    add('autoStart', !!form.autoStart);
    add('failMode', form.failMode);
    add('noProxyExtra', splitNoProxyList(form.noProxyExtra));
    add('binaryVersion', form.binaryVersion.trim());
    add('logLevel', form.logLevel);
    add('healthIntervalMs', form.healthIntervalMs.trim() === '' ? 0 : Number(form.healthIntervalMs.trim()));
    add('autoUpdateProfileHours', form.autoUpdateProfileHours.trim() === '' ? 0 : Number(form.autoUpdateProfileHours.trim()));
    add('testUrl', form.testUrl.trim());
    add('startPage', form.startPage);
    add('startupScript', form.startupScript.trim());
    add('accentColor', form.accentColor.trim());
    add('railCollapsed', !!form.railCollapsed);
    add('autoBackupHours', form.autoBackupHours.trim() === '' ? 0 : Number(form.autoBackupHours.trim()));
    add('scriptTimeoutMs', form.scriptTimeoutMs.trim() === '' ? 2000 : Number(form.scriptTimeoutMs.trim()));
    add('ipv6', !!form.ipv6);
    add('unifiedDelay', !!form.unifiedDelay);
    if (JSON.stringify(base.testSites) !== JSON.stringify(form.testSites)) payload.testSites = form.testSites;
    return payload;
  }

  var save = useCallback(function () {
    if (!form || !initial || busy) return;
    var problems = validate();
    if (problems.length) {
      setValidation(problems);
      return;
    }
    setValidation(null);
    setSaveError(null);
    var payload = buildPayload();
    if (!Object.keys(payload).length) {
      showNotice('success', t('settingsNoChanges'));
      return;
    }
    setBusy('save');
    apiPost('/config', payload).then(function (result) {
      setBusy('');
      if (!result || !result.ok) {
        setSaveError(normalizeError(result && result.error));
        showNotice('error', (result && result.error && result.error.message) || t('errorTitle'));
        return;
      }
      var normalized = normalizeConfig(result.data);
      if (normalized) {
        setInitial(normalized);
        setForm(formFromConfig(normalized));
      }
      showNotice('success', t('settingsSaved'));
      if (props.refresh) props.refresh();
    });
  }, [form, initial, busy, t, showNotice]);

  useEffect(function () {
    if (props.registerSave) props.registerSave(save);
    return function () {
      if (props.registerSave) props.registerSave(null);
    };
  }, [save]);

  function reloadForm() {
    if (!initial) return;
    setForm(formFromConfig(initial));
    setValidation(null);
    setSaveError(null);
  }

  function runDiagnose() {
    if (busy) return;
    setBusy('diagnose');
    setDiagnoseError(null);
    apiGet('/diagnose?lines=100').then(function (result) {
      setBusy('');
      if (!result || !result.ok) {
        setDiagnoseError(normalizeError(result && result.error));
        return;
      }
      setDiagnose(normalizeDiagnose(result.data));
      setDiagnoseAt(Date.now());
    });
  }

  if (!form || !initial) {
    return createElement(Card, null,
      resource.error ? createElement(CardError, {
        t: t,
        error: resource.error,
        onDismiss: function () { resource.setError(null); }
      }) : null,
      resource.loading ? createElement(Loading, { t: t }) : null,
      !resource.loading && !resource.error ? createElement(EmptyState, { t: t, text: t('emptyGeneric') }) : null,
      resource.error ? createElement(Button, { label: t('retry'), small: true, onClick: resource.reload }) : null
    );
  }

  function readonlySwitch(labelKey, reasonKey) {
    var reason = t(reasonKey || 'notSupportedHere');
    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: reason,
      control: createElement(Switch, { checked: false, disabled: true, ariaLabel: t(labelKey), title: reason }) });
  }

  function settingsCard(titleKey, rows) {
    var title = t(titleKey);
    var query = settingsQuery.trim();
    var visible = query && !includesText(title, query) ? rows.filter(function (row) {
      return includesText(row.props.label, query);
    }) : rows;
    return visible.length ? createElement(Card, { title: title },
      createElement('div', { className: 'clash-proxy-rows' }, visible)
    ) : null;
  }

  function selectRow(field, options, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Select, {
        value: form[field],
        ariaLabel: t(labelKey),
        disabled: !isEditable(field) || !!busy,
        options: options.map(function (option) {
          return { value: option.value, label: t(option.labelKey) };
        }),
        onChange: function (event) { updateField(field, event.target.value); }
      })
    });
  }

  function unsupportedRow(labelKey, reasonKey) {
    return createElement(Row, { key: labelKey, settings: true, label: t(labelKey), hint: t(reasonKey || 'notSupportedHere'),
      control: createElement(Chip, { label: t('notSupportedHere'), tone: 'warning', title: t(reasonKey || 'notSupportedHere') }) });
  }

  function textRow(field, labelKey, hintKey, mono) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Input, {
        value: form[field],
        mono: mono,
        disabled: !isEditable(field) || !!busy,
        ariaLabel: t(labelKey),
        onChange: function (event) { updateField(field, event.target.value); }
      })
    });
  }

  function segmentedRow(field, options, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Segmented, {
        small: true,
        value: form[field],
        ariaLabel: t(labelKey),
        disabled: !!busy,
        options: options.map(function (item) {
          return { value: item.value, label: t(item.labelKey) };
        }),
        onChange: function (value) { updateField(field, value); }
      })
    });
  }

  function switchRow(field, labelKey, hintKey) {
    return createElement(Row, {
      key: field,
      settings: true,
      label: t(labelKey),
      hint: hintKey ? t(hintKey) : '',
      control: createElement(Switch, {
        checked: !!form[field],
        ariaLabel: t(labelKey),
        disabled: !!busy,
        onChange: function () { updateField(field, !form[field]); }
      })
    });
  }

  var traffic = normalizeTraffic(trafficResource.data);
  var memoryText = formatMemory(traffic.memoryBytes) || t('noneDash');
  if (traffic.memoryBytes && traffic.memoryLimitBytes) {
    memoryText = formatMemory(traffic.memoryBytes) + ' / ' + formatMemory(traffic.memoryLimitBytes);
  }
  var diagOk = diagnose && diagnose.checks.length && diagnose.checks.every(function (check) { return check.ok; });
  var diagBody = [];
  if (diagnoseError) {
    diagBody.push(createElement(CardError, {
      key: 'err',
      t: t,
      error: diagnoseError,
      onDismiss: function () { setDiagnoseError(null); }
    }));
  } else if (!diagnose) {
    diagBody.push(createElement(EmptyState, { key: 'idle', t: t, text: t('settingsDiagIdle') }));
  } else {
    diagBody.push(createElement('div', { key: 'meta', className: 'clash-proxy-diag-meta' },
      createElement(Chip, {
        label: diagOk ? t('settingsDiagAllOk') : t('settingsDiagHasFail'),
        tone: diagOk ? 'success' : 'error'
      }),
      createElement('span', { className: 'clash-proxy-muted' },
        t('settingsDiagAt') + ' ' + (formatTime(diagnose.generatedAt) || formatTime(diagnoseAt) || t('noneDash')))
    ));
    if (diagnose.lastError) {
      diagBody.push(createElement('div', { key: 'lastError', className: 'clash-proxy-banner-msg' },
        diagnose.lastError.code + ' ' + diagnose.lastError.message));
    }
    diagBody = diagBody.concat(diagnose.checks.map(function (check) {
      var labelKey = checkLabelKey(check.name);
      return createElement('div', {
        key: check.name,
        className: 'clash-proxy-check-row',
        'data-clash-check': check.name,
        'data-clash-check-ok': check.ok ? 'true' : 'false'
      },
        createElement('span', {
          className: cx('clash-proxy-check-icon', check.ok ? 'is-ok' : 'is-fail')
        },
          createElement(Glyph, { name: check.ok ? 'check' : 'close', size: 12 })
        ),
        createElement('span', { className: 'clash-proxy-check-name' }, labelKey ? t(labelKey) : plainLabel(check.name)),
        createElement('span', { className: 'clash-proxy-check-detail' }, plainLabel(check.detail) || t('noneDash'))
      );
    }));
  }

  if (diagnose && diagnose.logEntries && diagnose.logEntries.length) {
    diagBody.push(createElement('div', { key: 'logs', className: 'clash-proxy-diag-logs' },
      createElement('span', { className: 'clash-proxy-muted' }, t('settingsDiagLogs')),
      diagnose.logEntries.slice(-6).map(function (entry, index) {
        return createElement('div', { key: 'log-' + index, className: 'clash-proxy-diag-log', 'data-clash-diag-log': entry.level },
          createElement('span', { className: 'clash-proxy-diag-log-scope' }, entry.scope || t('noneDash')),
          createElement('span', { className: 'clash-proxy-diag-log-level' }, entry.level.toUpperCase()),
          createElement('span', { className: 'clash-proxy-diag-log-msg' }, plainLabel(entry.message))
        );
      })
    ));
  }
  return createElement(Fragment, null,
    validation ? createElement(Banner, {
      tone: 'error',
      title: t('settingsInvalidTitle'),
      message: validation.join('; ')
    }) : null,
    saveError ? createElement(CardError, {
      t: t,
      error: saveError,
      onDismiss: function () { setSaveError(null); }
    }) : null,
    createElement('div', { className: 'clash-proxy-page-actions clash-proxy-settings-search' },
      createElement(Input, { value: settingsQuery, placeholder: t('searchSettings'), ariaLabel: t('searchSettings'),
        onChange: function (event) { setSettingsQuery(event.target.value); } })
    ),
    createElement('div', { className: cx('clash-proxy-settings', settingsQuery.trim() ? 'is-filtered' : null) },
      createElement('div', { className: 'clash-proxy-settings-column' },
        settingsCard('systemSettings', [
          createElement(Row, { key: 'runningMode', settings: true, label: t('runningMode'), control: createElement('span', { className: 'clash-proxy-settings-value' }, status ? (status.state === 'running' ? 'Sidecar' : status.state === 'external' ? 'External' : t('disabled')) : t('noneDash')) }),
          createElement(Row, { key: 'platform', settings: true, label: t('fieldSystem'), control: createElement('span', { className: 'clash-proxy-settings-value' }, system ? system.platform + ' ' + system.arch : t('noneDash')) }),
          readonlySwitch('tunMode', 'reasonTun'), readonlySwitch('systemProxy', 'reasonSystemProxy'),
          switchRow('autoStart', 'settingsAutoStart'), readonlySwitch('silentLaunch', 'reasonSilentLaunch')
        ]),
        settingsCard('clashSettings', [
          readonlySwitch('lanAccess', 'reasonLanAccess'), readonlySwitch('dnsOverride', 'reasonDns'), switchRow('ipv6', 'ipv6'), switchRow('unifiedDelay', 'unifiedDelay'),
          selectRow('logLevel', CONFIG_LOG_LEVEL_OPTIONS, 'settingsLogLevel'),
          textRow('mixedPort', 'fieldMixedPort', null, true),
          textRow('testUrl', 'fieldTestUrl', 'fieldTestUrlHint', true),
          createElement(Row, { key: 'testSites', settings: true, label: t('fieldTestSites'), hint: t('fieldTestSitesHint'), control: createElement(TestSitesEditor, { t: t, sites: form.testSites || [], disabled: !!busy, onChange: function (next) { updateField('testSites', next); } }) }),
          createElement(Row, { key: 'external', settings: true, label: t('externalController'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: props.status && props.status.controllerPort ? 'http://127.0.0.1:' + props.status.controllerPort : t('configure'), onClick: function () { copyEndpoint(props, t, props.status && props.status.controllerPort, props.lang); } }) }),
          createElement(Row, { key: 'webui', settings: true, label: t('webInterface'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: 'http://127.0.0.1:' + ((props.status && props.status.mixedPort) || 0), onClick: function () { copyEndpoint(props, t, (props.status && props.status.mixedPort) || 0, props.lang); } }) }),
          createElement(CoreRow, { key: 'core', t: t, lang: props.lang, status: props.status, refresh: props.refresh }),
          createElement(Row, { key: 'geo', settings: true, label: t('updateGeoData'), control: createElement(Button, { variant: 'ghost', label: t('update'),
            onClick: function () {
              apiPost('/geo/update', {}).then(function (result) {
                if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('geoUpdated') : t('geoUpdateFailed'));
              });
            } }), }),
          createElement(Row, { key: 'tunnels', settings: true, label: t('trafficTunnels'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('configure'), onClick: function () { if (props.navigate) props.navigate('proxies'); } }) })
        ])
      ),
      createElement('div', { className: 'clash-proxy-settings-column' },
        settingsCard('basicSettings', [
          createElement(Row, { key: 'language', settings: true, label: t('language'),
            control: createElement(Select, { value: props.lang, ariaLabel: t('language'),
              options: [{ value: 'zh', label: '简体中文' }, { value: 'en', label: 'English' }],
              onChange: function (event) { props.changeLang(event.target.value); } }) }),
          createElement(Row, { key: 'theme', settings: true, label: t('theme'),
            control: createElement(Segmented, { value: props.theme === 'system' ? 'light' : props.theme, ariaLabel: t('theme'), onChange: props.changeTheme,
              options: [{ value: 'light', label: t('themeLight') }, { value: 'dark', label: t('themeDark') }, { value: 'system', label: t('themeSystem') }] }) }),
          createElement(Row, { key: 'copyEnvType', settings: true, label: t('copyEnvType'), hint: t('copyEnvHint'), control: createElement(Select, {
            value: 'none', ariaLabel: t('copyEnvType'),
            options: envShells().map(function (shell) { return { value: shell, label: shell === 'none' ? t('copyEnvNone') : shell }; }),
            onChange: function (event) {
              var shell = event.target.value;
              if (shell === 'none') return;
              var port = (props.status && props.status.mixedPort) || 0;
              if (!port) { if (props.notice) props.notice('warning', t('configure')); return; }
              copyText(envExports(port, shell)).then(function (okay) {
                if (props.notice) props.notice(okay ? 'success' : 'warning', okay ? t('copyEnvDone') : t('copyEnvFailed'));
              });
            }
          }) }),
          createElement(Row, { key: 'startPage', settings: true, label: t('startPage'), control: createElement(Select, {
            value: form.startPage || 'home', ariaLabel: t('startPage'),
            options: NAV_ITEMS.map(function (item) { return { value: item.id, label: t(item.labelKey) }; }),
            onChange: function (event) { updateField('startPage', event.target.value); }
          }) }),
          textRow('startupScript', 'fieldStartupScript', 'fieldStartupScriptHint', true),
          textRow('autoBackupHours', 'fieldAutoBackup', 'fieldAutoBackupHint', true),
          textRow('scriptTimeoutMs', 'fieldScriptTimeout', 'fieldScriptTimeoutHint', true),
          createElement(Row, { key: 'accentColor', settings: true, label: t('fieldAccentColor'), hint: t('fieldAccentColorHint'),
            control: createElement(Input, {
              value: form.accentColor || '', placeholder: '#0A84FF', ariaLabel: t('fieldAccentColor'), mono: true,
              onChange: function (event) { updateField('accentColor', event.target.value); }
            }) }),
          createElement(Row, { key: 'railCollapsed', settings: true, label: t('fieldRailCollapsed'), hint: t('fieldRailCollapsedHint'),
            control: createElement(Switch, { checked: !!form.railCollapsed, ariaLabel: t('fieldRailCollapsed'),
              onChange: function (event) { updateField('railCollapsed', event.target.checked); } }) }),
          createElement(Row, { key: 'backupNow', settings: true, label: t('backupNow'),
            control: createElement(Button, { variant: 'ghost', label: t('backupNowAction'),
              onClick: function () {
                apiPost('/backup', {}).then(function (result) {
                  if (props.notice) props.notice(result && result.ok ? 'success' : 'error', result && result.ok ? t('backupDone') : t('backupFailed'));
                });
              } }) }),
          unsupportedRow('miscSettings'),
          unsupportedRow('hotkeySettings')
        ]),
        settingsCard('advancedSettings', [
          createElement(Row, { key: 'backup', settings: true, label: t('backupSettings'), control: createElement(Button, { variant: 'ghost', icon: 'chevronRight', label: t('open'), onClick: function () { if (props.navigate) props.navigate('subscription'); } }) }),
          createElement(Row, { key: 'config', settings: true, label: t('currentConfig'), control: createElement('span', { className: 'clash-proxy-settings-value' }, t('settingsRuntimePath')) }),
          createElement(Row, { key: 'configDir', settings: true, label: t('configDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'config', t); } }) }),
          createElement(Row, { key: 'coreDir', settings: true, label: t('coreDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'core', t); } }) }),
          createElement(Row, { key: 'logsDir', settings: true, label: t('logsDirectory'), control: createElement(Button, { variant: 'ghost', icon: 'copy', label: t('open'), onClick: function () { copyPath(props, resource.data, 'logs', t); } }) }),
          createElement(Row, { key: 'updates', settings: true, label: t('checkUpdates'), control: createElement(Button, {
            variant: 'ghost',
            label: coreBehind ? (coreRecorded ? t('coreReady') : t('coreAvailable')) : t('coreLatest'),
            onClick: function () {
              if (!coreBehind) { if (props.refresh) props.refresh(); if (props.notice) props.notice('info', t('coreLatest')); return; }
              if (coreRecorded) { apiPost('/restart', {}).then(function (result) { if (result && result.ok && props.notice) props.notice('success', t('coreReady')); if (props.refresh) props.refresh(); }); return; }
              apiPost('/core/update', {}).then(function (result) {
                if (result && result.ok) { if (props.notice) props.notice('success', t('coreAvailable')); if (props.refresh) props.refresh(); }
                else if (props.notice) props.notice('error', t('coreUpdateFailed'));
              });
            }
          }) }),
          unsupportedRow('developerTools'),
          createElement(Row, { key: 'diagnoseExport', settings: true, label: t('exportDiagnose'), control: createElement(Button, {
            variant: 'ghost',
            icon: 'download',
            label: t('export'),
            onClick: function () {
              apiGet('/diagnose?lines=200').then(function (result) {
                if (!result || !result.ok) { if (props.notice) props.notice('error', t('diagnoseExportFailed')); return; }
                exportJson(result.data, 'clash-for-dsh-diagnose');
                if (props.notice) props.notice('success', t('exportDiagnose'));
              });
            }
          }) }),
          unsupportedRow('liteModeSettings'),
          unsupportedRow('exit'),
          
          createElement(Row, { key: 'version', settings: true, label: t('vergeVersion'), control: createElement('span', { className: 'clash-proxy-settings-value' }, '1.0') })
        ])
      ),
      createElement('div', { className: 'clash-proxy-settings-footer' },
        createElement('span', { className: 'clash-proxy-muted' },
          dirty ? t('save') + ' (' + String(dirtyPaths.length) + ')' : t('settingsNoChanges')),
        createElement(Button, {
          small: true,
          icon: 'refresh',
          label: t('settingsReload'),
          disabled: !!busy || !dirty,
          onClick: reloadForm
        })
      )
    )
  );
}
