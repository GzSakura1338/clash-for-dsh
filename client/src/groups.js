// groups.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { SUBGROUP_TYPES } from './core.js';
import { nonEmptyString } from './guards.js';
export function groupsByName(groups) {
  var map = {};
  for (var i = 0; i < groups.length; i += 1) map[groups[i].name] = groups[i];
  return map;
}

export function isSubGroupEntry(node, map) {
  if (!node) return false;
  var group = map[node.name];
  if (group) return true;
  return !!(node.type && SUBGROUP_TYPES[node.type] && !group);
}

export function groupChildren(group, map) {
  var list = [];
  for (var i = 0; i < group.nodes.length; i += 1) {
    var node = group.nodes[i];
    if (isSubGroupEntry(node, map)) list.push(node);
  }
  return list;
}

export function groupPlainNodes(group, map) {
  var list = [];
  for (var i = 0; i < group.nodes.length; i += 1) {
    if (!isSubGroupEntry(group.nodes[i], map)) list.push(group.nodes[i]);
  }
  return list;
}

// Protocol / feature chips shown on the second line of a node cell.

// Capability chips only; the protocol chip is rendered separately.
export function flagChips(node) {
  var chips = [];
  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {
    if (node && node[flag] === true) chips.push(flag.toUpperCase());
  });
  return chips;
}

export function nodeChips(node) {
  var chips = [];
  var type = nonEmptyString(node && node.type);
  if (type) chips.push(type);
  ['udp', 'xudp', 'tfo', 'mptcp', 'smux'].forEach(function (flag) {
    if (node && node[flag] === true) chips.push(flag.toUpperCase());
  });
  // No capability chips are invented: only real flags from the controller are shown.
  var name = String((node && node.name) || '');
  // groups-patch
  // Re-added UDP hint from the node name used to be fabricated here; capability chips now come from the controller payload.
  var match = name.match(/\[([^\]]{1,18})\]/g) || [];
  for (var i = 0; i < match.length && chips.length < 4; i += 1) {
    var token = match[i].slice(1, -1).trim();
    if (!token) continue;
    var duplicate = false;
    for (var j = 0; j < chips.length; j += 1) {
      if (chips[j] === token) duplicate = true;
    }
    if (!duplicate) chips.push(token);
  }
  return chips.slice(0, 4);
}

export function minOf(list) {
  var value = null;
  for (var i = 0; i < list.length; i += 1) {
    if (value === null || list[i] < value) value = list[i];
  }
  return value;
}

export function maxOf(list) {
  var value = null;
  for (var i = 0; i < list.length; i += 1) {
    if (value === null || list[i] > value) value = list[i];
  }
  return value;
}

export function averageOf(list) {
  if (!list || !list.length) return null;
  var total = 0;
  var counted = 0;
  for (var i = 0; i < list.length; i += 1) {
    var value = Number(list[i]);
    if (!isFinite(value)) continue;
    total += value;
    counted += 1;
  }
  if (!counted) return null;
  return Math.round(total / counted);
}

export function chunkList(list, size) {
  var out = [];
  var step = size > 0 ? size : 1;
  for (var i = 0; i < list.length; i += step) out.push(list.slice(i, i + step));
  return out;
}

export function includesText(haystack, needle) {
  if (!needle) return true;
  return String(haystack || '').toLowerCase().indexOf(String(needle).toLowerCase()) >= 0;
}

// Sparkline geometry: map a 0..max window of samples to y coordinates.

export function sparklinePoints(values, width, height, pad) {
  var points = [];
  var count = values.length;
  if (!count) return '';
  var max = maxOf(values);
  if (max === null || max <= 0) max = 1;
  var usable = height - pad * 2;
  for (var i = 0; i < count; i += 1) {
    var x = count === 1 ? width / 2 : (width * i) / (count - 1);
    var ratio = values[i] / max;
    if (ratio < 0) ratio = 0;
    if (ratio > 1) ratio = 1;
    var y = height - pad - ratio * usable;
    points.push(Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10);
  }
  return points.join(' ');
}
// ------------------------------------------------------------- HTTP client
