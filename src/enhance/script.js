import vm from 'node:vm';
import { isMapping } from './merge.js';

export function runScript(source, config, profileName = '', { timeoutMs = 2000 } = {}) {
  if (typeof source !== 'string' || !source.trim()) return { ok: false, config, error: 'script is empty' };
  const sandbox = {
    console: { log() {}, error() {}, warn() {} },
    JSON,
    Math,
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    isNaN,
    parseInt,
    parseFloat,
    structuredClone,
  };
  const context = vm.createContext(sandbox);
  let mainFn;
  try {
    const wrapped = `(function(){ ${source}\n; return typeof main === 'function' ? main : null; })()`;
    mainFn = vm.runInContext(wrapped, context, { timeout: timeoutMs, filename: 'profile-script.js' });
  } catch (err) {
    return { ok: false, config, error: `script compile failed: ${err.message}` };
  }
  if (typeof mainFn !== 'function') return { ok: false, config, error: 'script does not define main()' };
  try {
    const result = mainFn(cloneInput(config), profileName);
    if (!isMapping(result)) return { ok: false, config, error: 'script returned a non-mapping value' };
    return { ok: true, config: JSON.parse(JSON.stringify(result)), error: '' };
  } catch (err) {
    return { ok: false, config, error: `script threw: ${err.message}` };
  }
}

function cloneInput(config) {
  return JSON.parse(JSON.stringify(config ?? {}));
}
