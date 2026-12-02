// text.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { nonEmptyString, toNumberOrNull } from './guards.js';
export function formatTime(value) {
  if (value === null || value === undefined || value === '') return '';
  var date;
  if (typeof value === 'number' && isFinite(value)) date = new Date(value < 1000000000000 ? value * 1000 : value);
  else date = new Date(value);
  if (!date || isNaN(date.getTime())) return String(value);
  function pad(v) { return v < 10 ? '0' + v : String(v); }
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

export function formatUptime(t, ms) {
  var value = toNumberOrNull(ms);
  if (value === null || value < 0) return t('noneDash');
  var seconds = Math.floor(value / 1000);
  var days = Math.floor(seconds / 86400);
  var hours = Math.floor((seconds % 86400) / 3600);
  var minutes = Math.floor((seconds % 3600) / 60);
  var secs = seconds % 60;
  var parts = [];
  if (days > 0) parts.push(days + t('unitDay'));
  if (days > 0 || hours > 0) parts.push(hours + t('unitHour'));
  if (days > 0 || hours > 0 || minutes > 0) parts.push(minutes + t('unitMinute'));
  parts.push(secs + t('unitSecond'));
  return parts.join(' ');
}

export function delayTone(delay) {
  if (delay === null || delay === undefined) return 'untested';
  var value = Number(delay);
  if (!isFinite(value)) return 'untested';
  if (value <= 0 || value > 100000) return 'error';
  if (value >= 400) return 'warn';
  if (value >= 250) return 'fast';
  return 'success';
}

export function delayText(t, delay) {
  var tone = delayTone(delay);
  if (tone === 'untested') return t('noneDash');
  if (tone === 'error') return t('nodeTimeout');
  return String(Math.round(Number(delay))) + t('delayUnit');
}

export function formatDelayClass(delay) {
  var tone = delayTone(delay);
  if (tone === 'success') return 'is-success';
  if (tone === 'fast') return 'is-fast';
  if (tone === 'warn') return 'is-warn';
  if (tone === 'error') return 'is-error';
  return 'is-muted';
}

export function logLevelKind(raw) {
  var value = String(raw || '').toLowerCase();
  if (value === 'warn' || value === 'warning' || value === 'wrn') return 'warn';
  if (value === 'error' || value === 'fatal' || value === 'panic' || value === 'err') return 'error';
  return 'info';
}

export function padClock(value) {
  return value < 10 ? '0' + value : String(value);
}

export function shortLogTime(time) {
  var text = nonEmptyString(time);
  if (!text) return '';
  if (/^(\d{2}:\d{2}:\d{2})/.test(text)) return text.slice(0, 8);
  var stamp = text.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(?:Z|z|[-+]\d{2}:\d{2})/);
  if (stamp) {
    var when = new Date(stamp[0]);
    if (!isNaN(when.getTime())) {
      return padClock(when.getHours()) + ':' + padClock(when.getMinutes()) + ':' + padClock(when.getSeconds());
    }
  }
  var match = text.match(/T(\d{2}:\d{2}:\d{2})/);
  if (match) return match[1];
  if (text.length >= 19) return text.slice(11, 19);
  return text;
}

// Log lines arrive in two shapes:
//   mihomo kernel:  time="2026-...T20:28:31+08:00" level=info msg="[TCP] ..."
//   host service:   2026-11-26T12:35:48.566Z [info] 代理测试: HTTP 204 in 197ms

export function parseLogLine(line) {
  var raw = String(line == null ? '' : line);
  var time = '';
  var level = 'info';
  var message = raw;
  var scope = '';
  var match = raw.match(/^time="([^"]*)"\s+level=([A-Za-z]+)\s+msg="([\s\S]*?)"?$/);
  if (match) {
    time = match[1];
    level = logLevelKind(match[2]);
    message = match[3];
  } else if (raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+([A-Za-z]+)\s+\[([^\]]*)\]\s+([\s\S]*)$/)) {
    match = raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+([A-Za-z]+)\s+\[([^\]]*)\]\s+([\s\S]*)$/);
    time = match[1];
    level = logLevelKind(match[2]);
    scope = match[3];
    message = match[4];
  } else {
    match = raw.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+\[([A-Za-z]+)\]\s+([\s\S]*)$/);
    if (match) {
      time = match[1];
      level = logLevelKind(match[2]);
      message = match[3];
    } else {
      var hinted = (raw.match(/\[(error|fatal|panic|warn|warning|info|debug|trace)\]/i) || [])[1]
        || (raw.match(/level=([A-Za-z]+)/i) || [])[1];
      level = logLevelKind(hinted);
    }
  }
  return {
    time: shortLogTime(time),
    level: level,
    scope: scope,
    message: message,
    raw: raw
  };
}

export let RI_BASE = 0x1F1E6;

export let RI_LIMIT = 0x1F1FF;

export function isRegionalIndicator(cp) {
  return cp >= RI_BASE && cp <= RI_LIMIT;
}

export function isPictograph(cp) {
  if (cp >= 0x1F000 && cp <= 0x1FAFF) return true;
  if (cp >= 0x2600 && cp <= 0x27BF) return true;
  if (cp >= 0x2B00 && cp <= 0x2BFF) return true;
  if (cp >= 0xFE00 && cp <= 0xFE0F) return true;
  if (cp === 0x200D || cp === 0x20E3) return true;
  if (cp === 0x203C || cp === 0x2049 || cp === 0x2122 || cp === 0x2139) return true;
  if (cp >= 0x2194 && cp <= 0x2199) return true;
  if (cp >= 0x21A9 && cp <= 0x21AA) return true;
  if (cp >= 0x231A && cp <= 0x231B) return true;
  if (cp >= 0x23E9 && cp <= 0x23FA) return true;
  if (cp === 0x24C2) return true;
  if (cp >= 0x25AA && cp <= 0x25FE) return true;
  if (cp >= 0x2934 && cp <= 0x2935) return true;
  if (cp === 0x3030 || cp === 0x303D || cp === 0x3297 || cp === 0x3299) return true;
  return false;
}

export function codePointAt(text, index) {
  if (typeof text.codePointAt === 'function') return text.codePointAt(index);
  var high = text.charCodeAt(index);
  if (high >= 0xD800 && high <= 0xDBFF && index + 1 < text.length) {
    return (high - 0xD800) * 1024 + (text.charCodeAt(index + 1) - 0xDC00) + 0x10000;
  }
  return high;
}

export function fromCodePoint(cp) {
  if (typeof String.fromCodePoint === 'function') return String.fromCodePoint(cp);
  if (cp <= 0xFFFF) return String.fromCharCode(cp);
  var value = cp - 0x10000;
  return String.fromCharCode((value >> 10) + 0xD800, (value & 0x3FF) + 0xDC00);
}

export function sanitizeLabel(value) {
  var raw = value === null || value === undefined ? '' : String(value);
  var parts = [];
  var buffer = '';
  var countries = [];
  function flush() {
    if (!buffer) return;
    parts.push({ kind: 'text', value: buffer });
    buffer = '';
  }
  var index = 0;
  while (index < raw.length) {
    var cp = codePointAt(raw, index);
    var width = cp > 0xFFFF ? 2 : 1;
    if (isRegionalIndicator(cp)) {
      var next = index + width < raw.length ? codePointAt(raw, index + width) : -1;
      if (isRegionalIndicator(next)) {
        var code = String.fromCharCode(0x41 + (cp - RI_BASE)) + String.fromCharCode(0x41 + (next - RI_BASE));
        flush();
        parts.push({ kind: 'code', value: code });
        countries.push(code);
        index += width * 2;
        continue;
      }
      index += width;
      continue;
    }
    if (isPictograph(cp)) {
      index += width;
      continue;
    }
    buffer += fromCodePoint(cp);
    index += width;
  }
  flush();

  // trim only the outer whitespace that a stripped glyph may have exposed
  if (parts.length && parts[0].kind === 'text') {
    var first = parts[0].value.replace(/^\s+/, '');
    if (first) parts[0] = { kind: 'text', value: first };
    else parts.shift();
  }
  if (parts.length && parts[parts.length - 1].kind === 'text') {
    var last = parts[parts.length - 1].value.replace(/\s+$/, '');
    if (last) parts[parts.length - 1] = { kind: 'text', value: last };
    else parts.pop();
  }

  var textParts = [];
  for (var i = 0; i < parts.length; i += 1) {
    if (parts[i].kind === 'text') textParts.push(parts[i].value);
  }
  var text = textParts.join('').replace(/\s+/g, ' ').trim();

  var plain = '';
  for (var j = 0; j < parts.length; j += 1) {
    var piece = parts[j];
    var value = piece.value;
    if (piece.kind === 'text') {
      if (plain && !/\s$/.test(plain) && !/^\s/.test(value)) plain += ' ';
      plain += value;
    } else {
      if (plain && !/\s$/.test(plain)) plain += ' ';
      plain += value;
      if (!/\s$/.test(plain)) plain += ' ';
    }
  }
  plain = plain.replace(/\s+/g, ' ').trim();

  return { text: text, plain: plain || text, parts: parts, countries: countries };
}

export function plainLabel(value) {
  if (value === null || value === undefined) return '';
  return String(value);
}

// ------------------------------------------------------------- formatting helpers

export function formatBytes(bytes, perSecond) {
  var value = toNumberOrNull(bytes);
  if (value === null || value < 0) return '';
  var units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  var text = unit === 0 ? String(Math.round(value)) : value.toFixed(value >= 100 ? 0 : 1);
  return text + ' ' + units[unit] + (perSecond ? '/s' : '');
}

export function formatRate(bytes) {
  return formatBytes(bytes, true);
}

export function formatMemory(bytes) {
  var value = toNumberOrNull(bytes);
  if (value === null || value <= 0) return '';
  return (value / 1048576).toFixed(1) + ' MB';
}

export function timestampMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && isFinite(value)) {
    return value < 1000000000000 ? Math.round(value * 1000) : Math.round(value);
  }
  var parsed = Date.parse(String(value));
  return isNaN(parsed) ? null : parsed;
}

export function formatAge(t, value) {
  var stamp = timestampMs(value);
  if (stamp === null) return t('noneDash');
  var delta = Date.now() - stamp;
  if (delta < 0) delta = 0;
  var seconds = Math.floor(delta / 1000);
  if (seconds < 60) return t('ageJustNow');
  var unitKey = 'unitSecond';
  var amount = seconds;
  if (seconds >= 86400) {
    unitKey = 'unitDay';
    amount = Math.floor(seconds / 86400);
  } else if (seconds >= 3600) {
    unitKey = 'unitHour';
    amount = Math.floor(seconds / 3600);
  } else {
    unitKey = 'unitMinute';
    amount = Math.floor(seconds / 60);
  }
  return String(t('ageTemplate'))
    .replace('{n}', String(amount))
    .replace('{unit}', String(t(unitKey)));
}

export function formatDuration(startValue, nowMs) {
  var start = timestampMs(startValue);
  if (start === null) return '';
  var elapsed = Math.max(0, (nowMs || Date.now()) - start);
  var seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return seconds + 's';
  var minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + ':' + padClock(seconds % 60);
  var hours = Math.floor(minutes / 60);
  return hours + ':' + padClock(minutes % 60) + ':' + padClock(seconds % 60);
}

export function formatNumber(value) {
  var number = toNumberOrNull(value);
  if (number === null) return '';
  return String(Math.round(number));
}

// ------------------------------------------------------------- payload normalizers
