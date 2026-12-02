import { ClashProxyError } from '../infra/errors.js';
import { parseYaml } from '../infra/yaml.js';
import { capture, enforce } from './authoritative.js';
import { applySequence, parseSequenceText, reconcileProxyGroups } from './seq.js';
import { applyMerge, isMapping } from './merge.js';
import { runScript } from './script.js';
import { applyBuiltins } from './builtin.js';
import { normalizeDns } from './dns.js';
import { cleanupProxyGroups } from './cleanup.js';
import { useSort } from './field.js';

export const ENHANCE_STEPS = Object.freeze([
  'seq:rules',
  'seq:proxies',
  'seq:groups',
  'capture',
  'builtin',
  'dns',
  'merge:global',
  'script:global',
  'merge:profile',
  'script:profile',
  'enforce',
  'cleanup',
  'tail',
  'sort',
]);

export async function enhance({ base, settings = {}, store, ports = {}, scripts = {}, scriptTimeoutMs = 2000 } = {}) {
  if (!isMapping(base)) throw new ClashProxyError('E_PROFILE_ENHANCE', 'base config must be a mapping');
  const notes = [];
  const errors = [];
  const applied = [];
  let config = base;

  for (const kind of ['rules', 'proxies', 'groups']) {
    config = await applyKindSequences(config, kind, store, notes, errors);
    applied.push(`seq:${kind}`);
  }

  const captured = capture(settings, ports);
  applied.push('capture');

  const builtins = applyBuiltins(config, builtinNames(settings));
  config = builtins.config;
  notes.push(...builtins.notes);
  applied.push('builtin');

  config = normalizeDns(config, { nameservers: settings.nameservers });
  applied.push('dns');

  config = await applyOverlays(config, store, 'merge', notes, errors);
  applied.push('merge:global');

  config = await applyScripts(config, store, 'script', notes, errors, scripts, scriptTimeoutMs);
  applied.push('script:global');

  config = await applyProfileOverlays(config, store, notes, errors, scripts, scriptTimeoutMs);
  applied.push('merge:profile');
  applied.push('script:profile');

  const finalConfig = enforce(config, captured);
  applied.push('enforce');

  const cleaned = cleanupProxyGroups(finalConfig);
  applied.push('cleanup');

  const tailed = tail(cleaned, notes);
  applied.push('tail');

  const sorted = useSort(tailed);
  applied.push('sort');

  return { config: sorted, notes, errors, applied, captured };
}

async function applyKindSequences(config, kind, store, notes, errors) {
  if (!store) return config;
  const items = store.snapshot().items.filter((item) => item.type === kind);
  let next = config;
  const added = [];
  const deleted = [];
  for (const item of items) {
    try {
      const override = parseSequenceText(await store.readFile(item.uid), kind);
      if (kind === 'proxies') {
        for (const entry of [...(override.prepend ?? []), ...(override.append ?? [])]) {
          const name = typeof entry === 'string' ? entry : entry?.name;
          if (typeof name === 'string' && name !== '') added.push(name);
        }
        for (const entry of override.delete ?? []) {
          if (typeof entry === 'string' && entry !== '') deleted.push(entry);
        }
      }
      next = applySequence(next, kind, override);
      notes.push(`seq ${kind} <- ${item.uid}`);
    } catch (err) {
      errors.push({ step: `seq:${kind}`, uid: item.uid, message: err.message });
    }
  }
  if (kind === 'proxies' && (added.length || deleted.length)) {
    next = reconcileProxyGroups(next, { added, deleted });
    if (added.length) notes.push(`seq proxies -> ${added.length} name(s) into selector`);
  }
  return next;
}

async function applyOverlays(config, store, type, notes, errors) {
  if (!store) return config;
  let next = config;
  for (const item of store.snapshot().items.filter((entry) => entry.type === type)) {
    try {
      const overlay = parseYaml(await store.readFile(item.uid));
      if (!isMapping(overlay)) throw new ClashProxyError('E_PROFILE_ENHANCE', `overlay ${item.uid} is not a mapping`);
      next = applyMerge(next, overlay);
      notes.push(`merge <- ${item.uid}`);
    } catch (err) {
      errors.push({ step: `merge:${type}`, uid: item.uid, message: err.message });
    }
  }
  return next;
}

async function applyScripts(config, store, type, notes, errors, scripts, timeoutMs) {
  if (!store) return config;
  let next = config;
  for (const item of store.snapshot().items.filter((entry) => entry.type === type)) {
    const source = typeof scripts[item.uid] === 'string' ? scripts[item.uid] : await readScript(store, item, errors, `script:${type}`);
    if (typeof source !== 'string') continue;
    const result = runScript(source, next, item.name, { timeoutMs });
    if (result.ok) {
      next = result.config;
      notes.push(`script <- ${item.uid}`);
    } else {
      errors.push({ step: `script:${type}`, uid: item.uid, message: result.error });
    }
  }
  return next;
}

async function applyProfileOverlays(config, store, notes, errors, scripts, timeoutMs) {
  if (!store) return config;
  const { current, items } = store.snapshot();
  if (!current) return config;
  const item = items.find((entry) => entry.uid === current);
  if (!item) return config;
  const option = item.option || {};
  let next = config;

  for (const ref of [option.merge].filter(Boolean)) {
    try {
      const overlay = parseYaml(await store.readFile(ref));
      if (!isMapping(overlay)) throw new ClashProxyError('E_PROFILE_ENHANCE', `overlay ${ref} is not a mapping`);
      next = applyMerge(next, overlay);
      notes.push(`merge(profile) <- ${ref}`);
    } catch (err) {
      errors.push({ step: 'merge:profile', uid: ref, message: err.message });
    }
  }

  const scriptRef = option.script;
  if (scriptRef) {
    const source = typeof scripts[scriptRef] === 'string' ? scripts[scriptRef] : await readScript(store, { uid: scriptRef }, errors, 'script:profile');
    if (typeof source === 'string') {
      const result = runScript(source, next, item.name, { timeoutMs });
      if (result.ok) {
        next = result.config;
        notes.push(`script(profile) <- ${scriptRef}`);
      } else {
        errors.push({ step: 'script:profile', uid: scriptRef, message: result.error });
      }
    }
  }
  return next;
}

async function readScript(store, item, errors, step) {
  try {
    return await store.readFile(item.uid);
  } catch (err) {
    errors.push({ step, uid: item.uid, message: err.message });
    return undefined;
  }
}

function tail(config, notes) {
  const next = { ...config };
  if (!Array.isArray(next['proxy-groups'])) return next;
  const groups = next['proxy-groups'].filter((group) => {
    if (!group || !Array.isArray(group.proxies)) return true;
    return group.proxies.length > 0;
  });
  if (groups.length !== next['proxy-groups'].length) {
    notes.push(`tail: dropped ${next['proxy-groups'].length - groups.length} empty group(s)`);
    next['proxy-groups'] = groups;
  }
  return next;
}

function builtinNames(settings) {
  const names = Array.isArray(settings.builtinScripts) ? settings.builtinScripts : ['lowercase', 'hy_alpn'];
  return names;
}
