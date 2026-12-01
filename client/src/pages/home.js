import React from 'react';
import { h } from '../ui/element.js';
import { Card, Stat, Empty } from '../ui/card.js';
import { Button, Chip } from '../ui/button.js';
import { Segmented } from '../ui/form.js';
import { Icon } from '../icons.js';
import { get, post } from '../api.js';
import { formatBytes, formatUptime } from '../format.js';

function Spark(props) {
  var values = props.values || [];
  if (!values.length) return h('svg', { className: 'cv-spark' });
  var max = Math.max.apply(null, values.concat([1]));
  var step = 100 / Math.max(1, values.length - 1);
  var points = values
    .map(function (value, index) {
      var y = 100 - Math.min(100, (value / max) * 100);
      return (index * step).toFixed(2) + ',' + y.toFixed(2);
    })
    .join(' ');
  return h(
    'svg',
    { className: 'cv-spark', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    h('polyline', {
      points: points,
      fill: 'none',
      stroke: props.color || 'var(--cv-primary)',
      'stroke-width': 1.6,
      'vector-effect': 'non-scaling-stroke',
    }),
  );
}

export function HomePage(props) {
  var t = props.t;
  var status = props.status || {};
  var [proxies, setProxies] = React.useState(null);
  var [group, setGroup] = React.useState('');
  var [samples, setSamples] = React.useState([]);
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    var alive = true;
    get('/proxies')
      .then(function (data) {
        if (!alive) return;
        setProxies(data);
        var groups = (data && data.groups) || [];
        var preferred = groups.filter(function (item) { return item.name === 'GLOBAL'; })[0] || groups[0];
        setGroup(preferred ? preferred.name : '');
      })
      .catch(function () {});
    return function () { alive = false; };
  }, [status.state]);

  React.useEffect(function () {
    setSamples(function (prev) {
      var next = prev.concat([Number(props.traffic && props.traffic.up) + Number(props.traffic && props.traffic.down)]);
      return next.slice(-60);
    });
  }, [props.traffic]);

  var groups = (proxies && proxies.groups) || [];
  var active = groups.filter(function (item) { return item.name === group; })[0] || null;
  var nodes = (active && active.all) || [];

  function changeMode(next) {
    setBusy(true);
    setNotice('');
    post('/rules/mode', { mode: next })
      .then(function () { setBusy(false); })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  function selectNode(name) {
    setBusy(true);
    setNotice('');
    post('/proxies/select', { group: group, node: name })
      .then(function () { setBusy(false); })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-grid' },
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardProfile'), icon: h(Icon, { name: 'profile', size: 16 }), testid: 'card-profile' },
          status.subscription && status.subscription.host
            ? h('div', null,
                h(Stat, { label: t('subscription'), value: status.subscription.host }),
                h(Stat, { label: 'profile', value: status.profile || '-' }),
                h(Stat, { label: t('policy'), value: status.policyInstalled ? t('installed') : t('notInstalled') })
              )
            : h(Empty, { title: t('noProfile'), hint: t('noProfileHint') }),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, {
          title: t('cardProxy'),
          icon: h(Icon, { name: 'proxies', size: 16 }),
          testid: 'card-proxy',
          actions: groups.length
            ? h('select', {
                className: 'cv-select',
                value: group,
                onChange: function (event) { setGroup(event.target.value); },
                'aria-label': t('switchGroup'),
              }, groups.map(function (item) { return h('option', { key: item.name, value: item.name }, item.name); }))
            : null,
        },
          !groups.length
            ? h(Empty, { title: t('stopped'), hint: t('noProfileHint') })
            : h('div', null,
                h('div', { className: 'cv-node' },
                  h('span', { className: 'cv-node-name' }, (active && active.now) || '-'),
                  h(Icon, { name: 'check', size: 14 }),
                ),
                h('div', { style: { marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' } },
                  nodes.slice(0, 12).map(function (name) {
                    return h(Button, {
                      key: name,
                      variant: name === (active && active.now) ? 'contained' : 'ghost',
                      label: name,
                      disabled: busy,
                      onClick: function () { selectNode(name); },
                    });
                  }),
                ),
              ),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardMode'), icon: h(Icon, { name: 'router', size: 16 }), testid: 'card-mode' },
          h(Segmented, {
            value: status.clashMode || 'rule',
            ariaLabel: t('mode'),
            options: [
              { value: 'rule', label: t('modeRule') },
              { value: 'global', label: t('modeGlobal') },
              { value: 'direct', label: t('modeDirect') },
            ],
            onChange: changeMode,
          }),
          h(Stat, { label: t('failMode'), value: status.failMode || '-' }),
          notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardNetwork'), icon: h(Icon, { name: 'dns', size: 16 }), testid: 'card-network' },
          h(Stat, { label: t('mixedPort'), value: status.mixedPort || '-' }),
          h(Stat, { label: t('controllerPort'), value: status.controllerPort || '-' }),
          h(Stat, { label: t('policy'), value: status.policyInstalled ? t('installed') : t('notInstalled') }),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-12' },
        h(Card, { title: t('cardTraffic'), icon: h(Icon, { name: 'speed', size: 16 }), testid: 'card-traffic' },
          h(Spark, { values: samples }),
          h('div', { style: { display: 'flex', gap: '24px', marginTop: '8px' } },
            h(Chip, { tone: 'primary' }, t('down') + ' ' + formatBytes(props.traffic && props.traffic.down)),
            h(Chip, { tone: 'warning' }, t('up') + ' ' + formatBytes(props.traffic && props.traffic.up)),
            h(Chip, null, t('memory') + ' ' + formatBytes(props.traffic && props.traffic.memory)),
          ),
        ),
      ),
      h(
        'div',
        { className: 'cv-col-6' },
        h(Card, { title: t('cardClashInfo'), icon: h(Icon, { name: 'info', size: 16 }), testid: 'card-clashinfo' },
          h(Stat, { label: t('coreVersion'), value: status.coreVersion || '-' }),
          h(Stat, { label: t('uptime'), value: formatUptime(status.uptime) }),
          h(Stat, { label: t('state'), value: status.state || '-' }),
        ),
      ),
    ),
  );
}
