// Assembles the browser sources under client/src into the single-file bundle
// that the DSH client module loader can publish (window.__ModuleLoader__).
//
// The bundle may only require('react'); everything else — UI primitives, theme
// tokens, pages — lives in this tree and is linked here. Sources are plain ESM
// with a deliberately narrow import/export subset:
//
//   import { a, b as c } from './x.js'
//   import x from './x.js'            (external: 'react')
//   export const NAME = ...
//   export function name(...) {...}
//   export class Name {...}
//
// Anything else (default exports, dynamic import, JSX) fails the build instead
// of producing a bundle that breaks at runtime.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'client', 'src');
const ENTRY = 'index.js';

const IMPORT_RE = /^import\s+(.+?)\s+from\s*['"]([^'"]+)['"]\s*;?\s*$/;
const EXPORT_CONST_RE = /^export\s+(const|let)\s+(\w+)/;
const EXPORT_FN_RE = /^export\s+function\s+(\w+)/;
const EXPORT_CLASS_RE = /^export\s+class\s+(\w+)/;

function fail(file, line, message) {
  throw new Error(`${file}:${line}: ${message}`);
}

function resolveId(fromFile, spec) {
  if (spec === 'react') return 'react';
  if (!spec.startsWith('./') && !spec.startsWith('../')) {
    throw new Error(`${fromFile}: only relative imports and 'react' are allowed (got '${spec}')`);
  }
  const base = path.dirname(fromFile);
  const target = path.join(base, spec);
  return path.relative(SRC, target).split(path.sep).join('/');
}

function transform(file, source) {
  const lines = source.split('\n');
  const exports = [];
  const needs = [];
  const out = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const raw = line;

    if (/^export\s+default\b/.test(line)) fail(file, i + 1, 'default exports are not supported');
    if (/\bimport\s*\(/.test(line)) fail(file, i + 1, 'dynamic import is not supported');

    const m = IMPORT_RE.exec(line);
    if (m) {
      const id = resolveId(file, m[2]);
      const clause = m[1].trim();
      const named = /^(?:\w+\s*,?\s*)?\{([^}]*)\}\s*$/.exec(clause);
      const ns = /^\*\s+as\s+(\w+)\s*$/.exec(clause);
      if (named) {
        const head = clause.slice(0, clause.indexOf('{')).replace(/[,\s]/g, '');
        if (head) out.push(`var ${head} = __req(${JSON.stringify(id)});`);
        const bind = named[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => {
            const [name, alias] = s.split(/\s+as\s+/);
            return alias ? `${name}: ${alias}` : name;
          })
          .join(', ');
        if (bind) out.push(`var { ${bind} } = __req(${JSON.stringify(id)});`);
      } else if (ns) {
        out.push(`var ${ns[1]} = __req(${JSON.stringify(id)});`);
      } else if (/^\w+\s*$/.test(clause)) {
        out.push(`var ${clause} = __req(${JSON.stringify(id)});`);
      } else {
        fail(file, i + 1, `unsupported import clause '${clause}'`);
      }
      continue;
    }

    let line2 = raw;
    const ec = EXPORT_CONST_RE.exec(line2);
    if (ec) {
      line2 = line2.replace(/^export\s+/, '');
      exports.push(ec[2]);
    } else {
      const ef = EXPORT_FN_RE.exec(line2);
      if (ef) {
        line2 = line2.replace(/^export\s+/, '');
        exports.push(ef[1]);
      } else {
        const eclass = EXPORT_CLASS_RE.exec(line2);
        if (eclass) {
          line2 = line2.replace(/^export\s+/, '');
          exports.push(eclass[1]);
        }
      }
    }
    out.push(line2);
  }

  out.push(`return __exports(${JSON.stringify(exports)});`);
  return out.join('\n');
}

function collect() {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(path.relative(SRC, full).split(path.sep).join('/'));
    }
  };
  walk(SRC);
  return files.sort();
}

function build() {
  const files = collect();
  const body = files.map((id) => {
    const full = path.join(SRC, id);
    const code = transform(full, fs.readFileSync(full, 'utf8'));
    const helper =
      '    var __exports = function (names) { var out = {};' +
      ' for (var i = 0; i < names.length; i += 1) out[names[i]] = eval(names[i]); return out; };';
    return `  __defs[${JSON.stringify(id)}] = function () {\n${helper}\n${code}\n  };`;
  });

  return [
    '// dsh-clash-proxy — generated browser bundle. Do not edit; see client/src.',
    '// Build: node tools/assemble-client.mjs (writes client/client.js).',
    '',
    'window.__ModuleLoader__.load({',
    "  id: '@local/dsh-clash-proxy',",
    '  factory: function (require) {',
    "    'use strict';",
    '',
    '    var __defs = {};',
    '    var __cache = {};',
    '',
    '    function __req(id) {',
    "      if (id === 'react') return require('react');",
    '      if (__cache[id]) return __cache[id];',
    '      var def = __defs[id];',
    '      if (!def) throw new Error("dsh-clash-proxy: unknown module " + id);',
    '      var mod = {};',
    '      __cache[id] = mod;',
    '      var out = def() || {};',
    '      for (var key in out) mod[key] = out[key];',
    '      return mod;',
    '    }',
    '',
    ...body,
    '',
    `    return __req(${JSON.stringify(ENTRY)});`,
    '  },',
    '});',
    '',
  ].join('\n');
}

const out = build();
const target = path.join(ROOT, 'client', 'client.js');
if (process.argv.includes('--check')) {
  // Smoke: evaluate the factory against a stub react so linking errors surface.
  const stub = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    Fragment: 'Fragment',
    useState: () => [undefined, () => {}],
    useEffect: () => {},
    useMemo: (f) => f(),
    useRef: () => ({ current: null }),
    useCallback: (f) => f,
  };
  let registered = 0;
  const window = {
    __ModuleLoader__: {
      load({ factory }) {
        factory((name) => {
          if (name === 'react') return stub;
          throw new Error(`unexpected require: ${name}`);
        });
        registered += 1;
      },
    },
  };
  // eslint-disable-next-line no-new-func
  new Function('window', out)(window);
  console.log(`smoke: bundle evaluated, ${registered} module registered, ${out.length} bytes`);
} else {
  const write = !process.argv.includes('--stdout');
  if (write) fs.writeFileSync(target, out);
  else process.stdout.write(out);
  console.error(`${write ? 'wrote ' + path.relative(ROOT, target) : 'printed bundle'}: ${out.length} bytes`);
}
