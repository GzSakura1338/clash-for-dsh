import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

function walk(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

const errorsSource = readFileSync(join(ROOT, 'src/infra/errors.js'), 'utf8');
const codes = [...errorsSource.matchAll(/^  '([A-Z][A-Z0-9_]+)',/gm)].map((match) => match[1]);
const codePaths = walk('src').filter((file) => file.endsWith('.js') && !file.includes('infra/errors.js') && !file.includes('routes/codes.js'));
const codeText = codePaths.map((file) => readFileSync(join(ROOT, file), 'utf8')).join('\n');

test('every declared error code is produced somewhere', () => {
  assert.ok(codes.length > 40, `expected a full code table, got ${codes.length}`);
  const dead = codes.filter((code) => !codeText.includes(code));
  assert.deepEqual(dead, []);
});

test('no file throws a code the table does not declare', () => {
  const declared = new Set(codes);
  const unknown = [];
  for (const file of codePaths) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const match of text.matchAll(/new ClashProxyError\('([A-Z][A-Z0-9_]+)'/g)) {
      if (!declared.has(match[1])) unknown.push(`${file}: ${match[1]}`);
    }
  }
  assert.deepEqual(unknown, []);
});
