import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

function facadeMethods() {
  const source = read('src/app/service.js');
  const names = new Set();
  for (const line of source.split('\n')) {
    const match = line.match(/^  (?:async )?([a-zA-Z][a-zA-Z0-9]*)\([^)]*\) \{/);
    if (match && match[1] !== 'constructor') names.add(match[1]);
  }
  return [...names].sort();
}

function hostSources() {
  const files = ['src/host/tool.js', 'src/host/plugin.js', 'src/host/routes/register.js', 'src/host/routes/table.js'];
  for (const dir of ['src/host/routes/handlers']) {
    for (const name of readdirSync(join(ROOT, dir))) files.push(`${dir}/${name}`);
  }
  return files.map(read).join('\n');
}

test('every facade method is reachable from the host layer', () => {
  const host = hostSources();
  const unreachable = facadeMethods().filter((name) => !host.includes(`service.${name}(`));
  assert.deepEqual(unreachable, []);
});

test('the route table only calls methods that exist', () => {
  const methods = new Set(facadeMethods());
  const host = hostSources();
  const unknown = [];
  for (const match of host.matchAll(/service\.([a-zA-Z][a-zA-Z0-9]*)\(/g)) {
    if (!methods.has(match[1])) unknown.push(match[1]);
  }
  assert.deepEqual([...new Set(unknown)], []);
});
