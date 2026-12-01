// charts.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { Glyph } from './glyphs.js';
import { sparklinePoints } from './groups.js';
import { toNumberOrNull } from './guards.js';
import { cx } from './hooks.js';
import { normalizeTraffic } from './normalize.js';
import { createElement } from './react.js';
import { formatMemory, formatRate } from './text.js';
export function trafficSeries(samples, key) {
  var values = (samples || []).map(function (sample) {
    var value = toNumberOrNull(sample ? sample[key] : null);
    return value === null ? 0 : value;
  });
  if (!values.length) return [0, 0];
  if (values.length === 1) return [values[0], values[0]];
  return values;
}

export function TrafficGraph(props) {
  var upPoints = sparklinePoints(trafficSeries(props.samples, 'up'), 100, 40, 2);
  var downPoints = sparklinePoints(trafficSeries(props.samples, 'down'), 100, 40, 2);
  return createElement('svg', {
    className: 'clash-proxy-traffic-graph',
    viewBox: '0 0 100 40',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true'
  },
    createElement('polyline', { className: 'clash-proxy-spark-up', points: upPoints }),
    createElement('polyline', { className: 'clash-proxy-spark-down', points: downPoints })
  );
}

export function TrafficReading(props) {
  var parts = props.value.split(' ');
  var number = Number(parts[0]);
  return createElement('div', { className: props.className, title: props.label },
    createElement(Glyph, { name: props.icon, size: 14 }),
    createElement('span', {
      className: 'clash-proxy-traffic-value',
      'data-clash-traffic-up': props.icon === 'arrowUp' ? props.raw : undefined,
      'data-clash-traffic-down': props.icon === 'arrowDown' ? props.raw : undefined
    }, isFinite(number) ? number.toFixed(2) : parts[0]),
    createElement('span', { className: 'clash-proxy-traffic-unit' }, parts[1])
  );
}

export function TrafficWidget(props) {
  var t = props.t;
  var traffic = props.traffic || normalizeTraffic(null);
  return createElement('div', { className: cx('clash-proxy-traffic', props.narrow ? 'is-narrow' : null) },
    createElement(TrafficGraph, { samples: props.samples }),
    createElement('div', { className: 'clash-proxy-traffic-rates' },
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-rate is-up', label: t('trafficUp'), icon: 'arrowUp',
        value: formatRate(traffic.up) || '0 B/s', raw: String(traffic.up)
      }),
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-rate is-down', label: t('trafficDown'), icon: 'arrowDown',
        value: formatRate(traffic.down) || '0 B/s', raw: String(traffic.down)
      }),
      createElement(TrafficReading, {
        className: 'clash-proxy-traffic-memory', label: t('settingsMemory'), icon: 'memory',
        value: formatMemory(traffic.memoryBytes) || '0 B'
      })
    )
  );
}

// ------------------------------------------------------------- shell
