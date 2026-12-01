#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
const root = args.find((a) => !a.startsWith('--')) ?? 'src';
const strict = args.includes('--strict');

const MAX_LINES = 350;
const TARGET_LINES = 250;
const MAX_EXPORTS = 6;
const COMMENT_RATIO = 0.08;
const MAX_TOTAL = 6000;
const BANNED = new Set(['utils.js', 'helpers.js', 'common.js', 'misc.js', 'util.js']);
const LAYERS = ['host', 'app', 'kernel', 'control', 'profile', 'enhance', 'state', 'egress', 'infra'];
const ALLOW = {
  infra: ['infra'],
  kernel: ['infra', 'kernel'],
  control: ['infra', 'control'],
  profile: ['infra', 'profile'],
  enhance: ['infra', 'enhance'],
  state: ['infra', 'state'],
  egress: ['infra', 'egress'],
  app: ['infra', ...LAYERS.slice(0, 8)],
  host: ['infra', 'app'],
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

function layerOf(rel) {
  const first = rel.split(sep)[0];
  return LAYERS.includes(first) ? first : null;
}

const files = walk(root);
const rows = [];
const violations = [];
const total = { lines: 0, comment: 0, files: files.length };

for (const file of files) {
  const rel = relative(root, file);
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const count = lines.length;
  const comments = lines.filter((l) => /^\s*\/\//.test(l) || /^\s*\*/.test(l) || /^\s*\/\*/.test(l)).length;
  const exports = (src.match(/^\s*export\s+(?:async\s+)?(?:function|class|const|let|var)/gm) ?? []).length;

  total.lines += count;
  total.comment += comments;
  rows.push({ rel, lines: count, exports, comment: comments });

  if (count > MAX_LINES) violations.push(`AC-101 lines=${count} file=${rel}`);
  if (BANNED.has(rel.split(sep).pop())) violations.push(`AC-106 banned-name file=${rel}`);
  if (exports > MAX_EXPORTS) violations.push(`AC-105 exports=${exports} file=${rel}`);
  if (comments / count > COMMENT_RATIO) violations.push(`AC-111 comment-ratio=${(comments / count * 100).toFixed(1)}% file=${rel}`);
  if (/\/\*\*[\s\S]{0,400}@param/.test(src)) violations.push(`AC-111 jsdoc-template file=${rel}`);
  if (/^\s*export\s+default\s/m.test(src) && !/index\.js$/.test(rel)) violations.push(`AC-113 default-export file=${rel}`);
  if (/^\s*\/\/\s*(const|let|function|return|if|await|=\s)/m.test(src)) violations.push(`AC-112 commented-code file=${rel}`);
  if (/\b(TODO|FIXME)\b(?!.*#\d)/.test(src)) violations.push(`AC-112 bare-todo file=${rel}`);

  const from = layerOf(rel);
  for (const m of src.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) {
    const targetRel = join(rel, '..', m[1]);
    const to = layerOf(targetRel.replace(/\.js$/, ''));
    if (!from || !to || to === from) continue;
    const ok = ALLOW[from]?.includes(to);
    if (!ok) violations.push(`AC-109 import ${from}->${to} file=${rel}`);
  }
}

rows.sort((a, b) => b.lines - a.lines);
const tight = rows.filter((r) => r.lines <= TARGET_LINES).length;
const pct = rows.length ? (tight / rows.length * 100).toFixed(1) : '0.0';

console.log(`dir=${root} files=${total.files} lines=${total.lines} comment=${total.comment} (${(total.comment / Math.max(total.lines, 1) * 100).toFixed(1)}%)`);
console.log(`files<=${TARGET_LINES}=${tight}/${rows.length} (${pct}%)  max=${rows[0]?.lines ?? 0} ${rows[0]?.rel ?? '-'}`);
if (rows.length && pct < 90) violations.push(`AC-102 files<=${TARGET_LINES} pct=${pct}%`);
if (total.lines > MAX_TOTAL) violations.push(`AC-115 total-lines=${total.lines}`);

console.log('\nfile\tlines\texports\tcomment');
for (const r of rows) console.log(`${r.rel}\t${r.lines}\t${r.exports}\t${r.comment}`);

if (violations.length) {
  console.log(`\n${violations.length} violation(s):`);
  for (const v of violations) console.log('  ' + v);
  if (strict) process.exit(1);
} else {
  console.log('\nno violations');
}
