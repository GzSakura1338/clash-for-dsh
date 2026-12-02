import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const tool = readFileSync(join(ROOT, 'src/host/tool.js'), 'utf8');
const service = readFileSync(join(ROOT, 'src/app/service.js'), 'utf8');

function actions() {
  const block = tool.match(/const ACTIONS = \[(.*?)\];/s);
  assert.ok(block, 'ACTIONS declaration missing');
  return [...block[1].matchAll(/'([a-z_]+)'/g)].map((match) => match[1]);
}

function dispatchCases() {
  const block = tool.slice(tool.indexOf('switch (args?.action)'), tool.indexOf('default:'));
  const cases = new Map();
  const entries = [...block.matchAll(/case '([a-z_]+)':/g)];
  entries.forEach((entry, index) => {
    const start = entry.index + entry[0].length;
    const end = index + 1 < entries.length ? entries[index + 1].index : block.length;
    cases.set(entry[1], block.slice(start, end));
  });
  return cases;
}

function facadeMethods() {
  return new Set(
    service
      .split('\n')
      .map((line) => line.match(/^  (?:async )?([a-zA-Z][a-zA-Z0-9]*)\([^)]*\) \{/))
      .filter(Boolean)
      .map((match) => match[1])
      .filter((name) => name !== 'constructor'),
  );
}

test('every declared action has a dispatch branch and no branch is undeclared', () => {
  const declared = new Set(actions());
  const cases = dispatchCases();
  assert.deepEqual([...cases.keys()].filter((name) => !declared.has(name)), []);
  assert.deepEqual([...declared].filter((name) => !cases.has(name)), []);
});

test('each dispatch branch calls a facade method that exists', () => {
  const methods = facadeMethods();
  const unknown = [];
  for (const [action, body] of dispatchCases()) {
    const calls = [...body.matchAll(/service\.([a-zA-Z][a-zA-Z0-9]*)\(/g)].map((match) => match[1]);
    assert.ok(calls.length > 0, `action ${action} never calls the service`);
    for (const call of calls) if (!methods.has(call)) unknown.push(`${action} -> ${call}`);
  }
  assert.deepEqual(unknown, []);
});

test('the dispatch switch ends with a default branch', () => {
  const after = tool.slice(tool.indexOf('switch (args?.action)'));
  assert.match(after, /\n    default:\s*\n?/);
});
