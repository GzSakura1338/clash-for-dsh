import { ClashProxyError } from '../../infra/errors.js';
import { ensureBinary } from '../../kernel/binary/download.js';
import { ENHANCE_STEPS } from '../../enhance/pipeline.js';
import { getVersion } from '../../control/version.js';
import { getDelay, getProxies } from '../../control/proxies.js';
import { binaryRecordSummary } from '../../kernel/binary/record.js';
import { backupStatus } from './backup-files.js';

export function logsOf(deps, { level = '', limit = 100 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 400) {
    throw new ClashProxyError('E_LINES_RANGE', 'lines must be an integer between 1 and 400');
  }
  const entries = deps.log.tailEntries(limit);
  const kept = level ? entries.filter((entry) => entry.level === level) : entries;
  const scopes = [];
  for (const entry of kept) {
    if (entry.scope && !scopes.includes(entry.scope)) scopes.push(entry.scope);
  }
  return {
    lines: kept.map((entry) => `${entry.time} ${entry.level.toUpperCase()} [${entry.scope}] ${entry.message}`),
    entries: kept,
    scopes,
    count: kept.length,
  };
}

export async function coreUpdate(deps) {
  const version = deps.settings.binaryVersion;
  const file = await ensureBinary({ version, cacheDir: deps.paths.cacheDir });
  return { version, file };
}

export async function testProxy(deps, engine, { name, url, timeout = 5000 } = {}) {
  const target = name || await defaultProbeName(engine);
  if (!target) throw new ClashProxyError('E_PROXY_NODE', 'test needs a proxy name');
  const started = Date.now();
  let result;
  try {
    result = await getDelay(engine.client, { name: target, url: url || deps.settings.testUrl, timeout });
  } catch (err) {
    throw err instanceof ClashProxyError ? err : new ClashProxyError('E_TEST_FAILED', `latency probe failed for ${target}`, err);
  }
  return { ...result, name: target, url: url || deps.settings.testUrl, elapsedMs: Date.now() - started };
}

async function defaultProbeName(engine) {
  if (!engine.client) return undefined;
  const { groups } = await getProxies(engine.client);
  const preferred = groups.find((group) => group.name === 'GLOBAL') || groups.find((group) => group.now) || groups[0];
  return preferred && preferred.now ? preferred.now : undefined;
}

export async function diagnose(deps, engine, { limit = 100 } = {}) {
  const state = deps.runtime.snapshot();
  const checks = [];
  const push = (name, ok, detail) => checks.push({ name, ok, detail: String(detail ?? '') });

  const binaryRecord = await binaryRecordSummary(deps.paths.dataDir);
  push('binary', Boolean(state.kernel.version), state.kernel.version + (binaryRecord.versions.length ? ` recorded=${binaryRecord.versions.join(',')}` : ' recorded=none'));
  push('ports', state.ports.mixed > 0 && state.ports.controller > 0, `${state.ports.mixed}/${state.ports.controller}`);
  push('secret', Boolean(deps.controllerSecret()), deps.controllerSecret() ? 'configured' : 'missing');
  push('profiles', Boolean(deps.store.snapshot().current), deps.store.snapshot().current || 'none');

  if (engine.client && state.health.kernel === 'running') {
    try {
      const version = await getVersion(engine.client);
      push('controller', true, version.version);
    } catch (err) {
      push('controller', false, err.message);
    }
  } else {
    push('controller', false, `kernel is ${state.health.kernel}`);
  }

  const policyInstalled = Boolean(engine.policyHandle);
  const egressOk = engine.egressDrift ? false : policyInstalled || state.health.kernel !== 'running';
  const egressDetail = engine.egressDrift
    ? `drifted: ${engine.egressDetail || 'unknown'}`
    : policyInstalled
      ? 'aligned'
      : `inactive (kernel ${state.health.kernel})`;
  push('egress', egressOk, egressDetail);
  push('enhance', true, ENHANCE_STEPS.join(' > '));
  const backups = await backupStatus(deps);
  push('backup', backups.writable, `${backups.count} files${backups.lastAt ? ` last=${backups.lastAt}` : ''} auto=${backups.autoBackupHours}h`);
  const label = state.health.kernel === 'external' ? 'external' : state.health.kernel === 'running' ? 'running' : 'stopped';
  return {
    checks,
    state: label,
    mode: deps.settings.clashMode,
    generatedAt: Date.now(),
    lastError: state.lastError || null,
    logs: deps.log.tail(limit),
    logEntries: deps.log.tailEntries(limit),
    logPath: deps.paths.logPath,
    binaryRecord,
    backups,
  };
}

export function enhanceSteps() {
  return [...ENHANCE_STEPS];
}
