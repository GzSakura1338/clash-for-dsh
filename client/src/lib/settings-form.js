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
    testSites: (config.testSites || []).map((site) => ({ name: site.name, url: site.url })),
    ipv6: !!config.ipv6,
    unifiedDelay: !!config.unifiedDelay
  };
}

export function splitNoProxyList(text) {
  return String(text || '')
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function httpOk(value) {
  return /^https?:\/\//i.test(value);
}

export function validateForm(form, t) {
  const problems = [];
  if (!form) return problems;
  const portValue = String(form.mixedPort).trim();
  if (portValue !== '') {
    const port = Number(portValue);
    if (!Number.isFinite(port) || Math.floor(port) !== port || port < 0 || port > 65535) problems.push(t('portInvalid'));
  }
  const hoursValue = String(form.autoUpdateProfileHours).trim();
  if (hoursValue !== '') {
    const hours = Number(hoursValue);
    if (!Number.isFinite(hours) || Math.floor(hours) !== hours || hours < 0) problems.push(t('hoursInvalid'));
  }
  const healthValue = String(form.healthIntervalMs).trim();
  if (healthValue !== '') {
    const health = Number(healthValue);
    if (!Number.isFinite(health) || Math.floor(health) !== health || health < 0) problems.push(t('healthInvalid'));
  }
  for (const site of form.testSites || []) {
    if (!String(site.name || '').trim()) problems.push(t('testSiteNameInvalid'));
    else if (!httpOk(String(site.url || '').trim())) problems.push(t('testSiteUrlInvalid'));
  }
  const testUrlValue = String(form.testUrl).trim();
  if (testUrlValue && !httpOk(testUrlValue)) problems.push(t('testUrlInvalid'));
  const externalValue = String(form.externalProxyUrl).trim();
  if (externalValue && !/^(http|https|socks5):\/\//i.test(externalValue)) problems.push(t('externalUrlInvalid'));
  return problems;
}

export function buildPayload(form, initial, isEditable) {
  const editable = typeof isEditable === 'function' ? isEditable : () => true;
  const base = formFromConfig(initial);
  const payload = {};
  if (!form || !base) return payload;
  const add = (key, value) => {
    if (base[key] !== form[key] && editable(key)) payload[key] = value;
  };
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
