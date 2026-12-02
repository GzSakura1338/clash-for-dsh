import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBytes, formatMemory, formatRate, parseLogLine } from '../client/src/text.js';

test('formatBytes switches units at 1024 and keeps one decimal above', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1023), '1023 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(1024 * 1024), '1.0 MB');
  assert.equal(formatBytes(150 * 1024), '150 KB');
  assert.equal(formatBytes(-1), '');
  assert.equal(formatBytes('nope'), '');
  assert.equal(formatRate(2048), '2.0 KB/s');
});

test('formatMemory reports megabytes only for positive sizes', () => {
  assert.equal(formatMemory(1048576), '1.0 MB');
  assert.equal(formatMemory(1536 * 1024), '1.5 MB');
  assert.equal(formatMemory(0), '');
  assert.equal(formatMemory(-5), '');
  assert.equal(formatMemory(null), '');
});

test('parseLogLine reads the host logger shape into time/level/scope', () => {
  const entry = parseLogLine('2026-01-02T03:04:05.678Z WARN [egress] policy drift on mixed-port');
  assert.match(entry.time, /^\d{2}:\d{2}:\d{2}$/);
  assert.equal(entry.level, 'warn');
  assert.equal(entry.scope, 'egress');
  assert.equal(entry.message, 'policy drift on mixed-port');
  assert.equal(entry.raw, '2026-01-02T03:04:05.678Z WARN [egress] policy drift on mixed-port');
});

test('parseLogLine accepts the tracing key=value shape', () => {
  const entry = parseLogLine('time="2026-01-02T03:04:05Z" level=ERR msg="kernel exited"');
  assert.equal(entry.level, 'error');
  assert.equal(entry.scope, '');
  assert.equal(entry.message, 'kernel exited');
});

test('parseLogLine falls back to keyword sniffing for raw mihomo lines', () => {
  const entry = parseLogLine('level=warning msg="[TCP] dial failed"');
  assert.equal(entry.level, 'warn');
  assert.equal(entry.message, 'level=warning msg="[TCP] dial failed"');
  const plain = parseLogLine('[error] connect timeout');
  assert.equal(plain.level, 'error');
  assert.equal(plain.time, '');
  assert.equal(plain.scope, '');
});
