// normalize.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { firstInt, firstString, isObject, nonEmptyString, toInt, toNumberOrNull } from './guards.js';
import { timestampMs } from './text.js';
export function normalizeError(raw) {
  if (isObject(raw)) {
    return {
      code: nonEmptyString(raw.code),
      message: nonEmptyString(raw.message)
    };
  }
  if (typeof raw === 'string' && raw.trim()) return { code: '', message: raw.trim() };
  return null;
}

export function normalizeStatus(data) {
  if (!isObject(data)) return null;
  var subscription = isObject(data.subscription) ? data.subscription : {};
  return {
    enabled: data.enabled === true || data.state === 'running' || data.state === 'starting',
    state: nonEmptyString(data.state) || 'unknown',
    mixedPort: firstInt(data.mixedPort, data.mixed_port),
    controllerPort: firstInt(data.controllerPort, data.controller_port),
    mode: nonEmptyString(data.mode),
    externalProxyUrlHost: nonEmptyString(data.externalProxyUrlHost),
    clashMode: nonEmptyString(data.clashMode),
    binaryVersion: nonEmptyString(data.binaryVersion),
    kernelVersion: firstString(data.kernelVersion, data.version),
    subscription: {
      configured: subscription.configured === true || !!nonEmptyString(subscription.host),
      host: nonEmptyString(subscription.host),
      updatedAt: subscription.updatedAt !== undefined ? subscription.updatedAt : null
    },
    policyInstalled: data.policyInstalled === true,
    failMode: nonEmptyString(data.failMode),
    lastError: normalizeError(data.lastError),
    startedAt: toNumberOrNull(data.startedAt),
    uptimeMs: toNumberOrNull(data.uptimeMs),
    autoStart: data.autoStart === true
  };
}

export function normalizeSubscription(data) {
  var raw = isObject(data) && isObject(data.subscription) ? data.subscription : data;
  if (!isObject(raw)) return null;
  return {
    configured: raw.configured === true || !!nonEmptyString(raw.host),
    host: nonEmptyString(raw.host),
    updatedAt: raw.updatedAt !== undefined ? raw.updatedAt : null,
    profilePath: nonEmptyString(raw.profilePath)
  };
}

export function normalizeConfig(data) {
  var raw = isObject(data) && isObject(data.config) ? data.config : data;
  if (!isObject(raw)) return null;
  var extra = Array.isArray(raw.noProxyExtra) ? raw.noProxyExtra : [];
  return {
    mode: nonEmptyString(raw.mode) || 'mihomo',
    externalProxyUrl: nonEmptyString(raw.externalProxyUrl),
    externalProxyUrlConfigured: raw.externalProxyUrlConfigured === true || !!nonEmptyString(raw.externalProxyUrl),
    profilePath: nonEmptyString(raw.profilePath),
    subscriptionUrlConfigured: raw.subscriptionUrlConfigured === true,
    subscriptionUserAgent: nonEmptyString(raw.subscriptionUserAgent),
    mixedPort: firstInt(raw.mixedPort) !== null ? firstInt(raw.mixedPort) : 0,
    clashMode: nonEmptyString(raw.clashMode) || 'rule',
    autoStart: raw.autoStart === true,
    failMode: raw.failMode === 'closed' ? 'closed' : 'open',
    noProxyExtra: extra.map(function (item) { return String(item).trim(); }).filter(Boolean),
    binaryVersion: nonEmptyString(raw.binaryVersion),
    logLevel: nonEmptyString(raw.logLevel) || 'info',
    healthIntervalMs: firstInt(raw.healthIntervalMs) !== null ? firstInt(raw.healthIntervalMs) : 0,
    autoUpdateProfileHours: firstInt(raw.autoUpdateProfileHours) !== null ? firstInt(raw.autoUpdateProfileHours) : 0,
    testUrl: nonEmptyString(raw.testUrl),
    editableFields: Array.isArray(raw.editableFields) ? raw.editableFields.map(function (item) { return String(item); }) : [],
    dataDir: nonEmptyString(raw.dataDir),
    runtimeConfigPath: nonEmptyString(raw.runtimeConfigPath)
  };
}

var FLAG_KEYS = ['udp', 'xudp', 'tfo', 'mptcp', 'smux'];

function memberOf(node, registry) {
  var nodeName = '';
  if (typeof node === 'string') nodeName = node;
  else if (isObject(node)) nodeName = nonEmptyString(node.name);
  if (!nodeName) return null;
  var known = isObject(registry[nodeName]) ? registry[nodeName] : null;
  var delay = null;
  if (isObject(node) && typeof node.delay === 'number' && isFinite(node.delay)) delay = node.delay;
  if (delay === null && known && typeof known.delay === 'number' && isFinite(known.delay)) delay = known.delay;
  var type = isObject(node) ? nonEmptyString(node.type) : '';
  if (!type && known) type = nonEmptyString(known.type);
  var member = { name: nodeName, type: type, delay: delay };
  FLAG_KEYS.forEach(function (flag) {
    var value = isObject(node) && typeof node[flag] === 'boolean' ? node[flag] : (known ? known[flag] === true : false);
    if (value) member[flag] = true;
  });
  return member;
}
export function normalizeProxies(data) {
  var groups = [];
  if (!isObject(data)) return { groups: groups };
  var registry = isObject(data.nodes) ? data.nodes : {};
  var source = Array.isArray(data.groups) ? data.groups : [];
  source.forEach(function (raw) {
    if (!isObject(raw)) return;
    var name = nonEmptyString(raw.name);
    if (!name) return;
    var list = Array.isArray(raw.all) ? raw.all : (Array.isArray(raw.nodes) ? raw.nodes : []);
    var nodes = [];
    list.forEach(function (node) {
      var member = memberOf(node, registry);
      if (member) nodes.push(member);
    });
    groups.push({
      name: name,
      type: nonEmptyString(raw.type),
      now: nonEmptyString(raw.now),
      icon: nonEmptyString(raw.icon),
      nodes: nodes
    });
  });
  return { groups: groups };
}

export function normalizeRules(data, status) {
  var rules = [];
  var source = isObject(data) && Array.isArray(data.rules) ? data.rules : [];
  source.forEach(function (raw, index) {
    if (!isObject(raw)) return;
    var extra = isObject(raw.extra) ? raw.extra : {};
    rules.push({
      index: firstInt(raw.index) !== null ? firstInt(raw.index) : index + 1,
      type: nonEmptyString(raw.type),
      payload: raw.payload != null ? String(raw.payload) : '',
      proxy: firstString(raw.proxy, raw.target, raw.policy),
      size: firstInt(raw.size),
      disabled: extra.disabled === true,
      hitCount: firstInt(extra.hitCount, extra.hits),
      hitAt: extra.hitAt !== undefined ? extra.hitAt : null,
      missCount: firstInt(extra.missCount),
      missAt: extra.missAt !== undefined ? extra.missAt : null
    });
  });
  var mode = '';
  if (isObject(data)) mode = firstString(data.mode, data.clashMode);
  if (!mode && status) mode = status.clashMode;
  mode = mode.toLowerCase();
  if (mode !== 'rule' && mode !== 'global' && mode !== 'direct') mode = '';
  return { mode: mode, rules: rules };
}

// POST /proxies/delay returns { ok, data: { results: [{ name, delay, error? }] } }.

export function normalizeDelays(data) {
  var delays = {};
  if (!isObject(data)) return delays;
  var results = Array.isArray(data.results) ? data.results : [];
  results.forEach(function (entry) {
    if (!isObject(entry)) return;
    var name = firstString(entry.name, entry.node);
    if (!name) return;
    var delay = null;
    if (typeof entry.delay === 'number' && isFinite(entry.delay)) delay = entry.delay;
    else if (entry.error) delay = -1;
    delays[name] = delay;
  });
  if (Array.isArray(data.delays)) {
    data.delays.forEach(function (entry) {
      if (!isObject(entry)) return;
      var name = firstString(entry.name, entry.node);
      if (name) delays[name] = toNumberOrNull(entry.delay);
    });
  }
  return delays;
}

export function normalizeTestResult(data) {
  if (!isObject(data)) return { ok: null, status: null, ms: null, url: '' };
  var status = firstInt(data.status, data.statusCode);
  var ok = null;
  if (data.ok === true) ok = true;
  else if (data.ok === false) ok = false;
  else if (status !== null) ok = status >= 200 && status < 400;
  return {
    ok: ok,
    status: status,
    ms: firstInt(data.ms, data.durationMs, data.elapsedMs),
    url: nonEmptyString(data.url)
  };
}

export function normalizeDiagnose(data) {
  if (!isObject(data)) return null;
  var checks = [];
  var source = Array.isArray(data.checks) ? data.checks : [];
  source.forEach(function (raw) {
    if (!isObject(raw)) return;
    checks.push({
      name: nonEmptyString(raw.name) || 'check',
      ok: raw.ok === true,
      detail: nonEmptyString(raw.detail)
    });
  });
  return {
    generatedAt: data.generatedAt !== undefined ? data.generatedAt : null,
    state: nonEmptyString(data.state),
    mode: nonEmptyString(data.mode),
    checks: checks,
    lastError: normalizeError(data.lastError),
    logs: Array.isArray(data.logs) ? data.logs.map(function (item) { return String(item); }) : [],
    logEntries: Array.isArray(data.logEntries) ? data.logEntries.filter(isObject).map(function (entry) {
      return {
        time: String(entry.time || ''),
        level: String(entry.level || ''),
        scope: String(entry.scope || ''),
        message: String(entry.message || '')
      };
    }) : []
  };
}

export function normalizeLogs(data) {
  if (!isObject(data)) return { lines: [], count: 0 };
  var lines = Array.isArray(data.lines) ? data.lines.map(function (item) { return String(item == null ? '' : item); }) : [];
  return { lines: lines, count: toInt(data.count) !== null ? toInt(data.count) : lines.length };
}

export function statusIsOn(status) {
  return !!status && (status.state === 'running' || status.state === 'starting');
}

export function stateLabelKey(state) {
  if (state === 'running') return 'stateRunning';
  if (state === 'starting') return 'stateStarting';
  if (state === 'stopping') return 'stateStopping';
  if (state === 'stopped') return 'stateStopped';
  if (state === 'unconfigured') return 'stateUnconfigured';
  if (state === 'error') return 'stateError';
  if (state === 'failed') return 'stateFailed';
  return 'stateUnknown';
}

export function stateTone(state) {
  if (state === 'running') return 'success';
  if (state === 'starting' || state === 'stopping') return 'warn';
  if (state === 'error') return 'error';
  return 'muted';
}

export function checkLabelKey(name) {
  var map = {
    binary: 'checkBinary',
    'runtime-config': 'checkRuntimeConfig',
    'proxy-policy': 'checkProxyPolicy',
    kernel: 'checkKernel',
    controller: 'checkController',
    subscription: 'checkSubscription'
  };
  return map[name] || '';
}


// ------------------------------------------------------------- label sanitation
//
// Node / group / subscription names come from the provider and commonly embed
// regional-indicator flag emoji, which render as tofu boxes in this browser.
// sanitizeLabel() turns a flag pair into a plain 2-letter code that is drawn
// with a small monospace chip, and strips every remaining pictograph. The
// original string is kept for API calls and DOM hooks; only display text and
// title attributes go through this helper.

export function normalizeTraffic(data) {
  if (!isObject(data)) {
    return { up: 0, down: 0, upTotal: 0, downTotal: 0, memoryBytes: null, memoryLimitBytes: null };
  }
  return {
    up: toNumberOrNull(data.up) || 0,
    down: toNumberOrNull(data.down) || 0,
    upTotal: toNumberOrNull(data.upTotal) || 0,
    downTotal: toNumberOrNull(data.downTotal) || 0,
    memoryBytes: toNumberOrNull(data.memoryBytes),
    memoryLimitBytes: toNumberOrNull(data.memoryLimitBytes)
  };
}

export function destinationText(entry) {
  var host = nonEmptyString(entry.host);
  if (host) return host;
  var ip = nonEmptyString(entry.destinationIP);
  var port = firstInt(entry.destinationPort);
  if (!ip) return '';
  return port !== null ? ip + ':' + port : ip;
}

export function normalizeConnections(data) {
  var raw = isObject(data) ? data : {};
  var list = Array.isArray(raw.connections) ? raw.connections : [];
  var connections = [];
  for (var index = 0; index < list.length; index += 1) {
    var entry = list[index];
    if (!isObject(entry)) continue;
    var id = firstString(entry.id, entry.ID);
    if (!id) continue;
    var chains = [];
    if (Array.isArray(entry.chains)) {
      for (var c = 0; c < entry.chains.length; c += 1) {
        var chain = nonEmptyString(entry.chains[c]);
        if (chain) chains.push(chain);
      }
    }
    connections.push({
      id: id,
      host: destinationText(entry),
      destinationIP: nonEmptyString(entry.destinationIP),
      destinationPort: firstInt(entry.destinationPort),
      sourceIP: nonEmptyString(entry.sourceIP),
      sourcePort: firstInt(entry.sourcePort),
      network: nonEmptyString(entry.network),
      type: nonEmptyString(entry.type),
      processPath: nonEmptyString(entry.processPath),
      rule: nonEmptyString(entry.rule),
      rulePayload: entry.rulePayload === null || entry.rulePayload === undefined ? '' : String(entry.rulePayload),
      chains: chains,
      upload: toNumberOrNull(entry.upload) || 0,
      download: toNumberOrNull(entry.download) || 0,
      upSpeed: toNumberOrNull(entry.upSpeed),
      downSpeed: toNumberOrNull(entry.downSpeed),
      start: entry.start === undefined ? null : entry.start,
      startMs: timestampMs(entry.start)
    });
  }
  return {
    uploadTotal: toNumberOrNull(raw.uploadTotal) || 0,
    downloadTotal: toNumberOrNull(raw.downloadTotal) || 0,
    memoryBytes: toNumberOrNull(raw.memoryBytes),
    connections: connections
  };
}

// ------------------------------------------------------------- proxy helpers
