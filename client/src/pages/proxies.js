import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button, Chip } from '../ui/button.js';
import { Segmented } from '../ui/form.js';
import { Icon } from '../icons.js';
import { get, post } from '../api.js';
import { formatDelay } from '../format.js';

function nodeTone(delay) {
  var ms = Number(delay);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  if (ms < 200) return 'success';
  if (ms < 500) return 'warning';
  return 'error';
}

export function ProxiesPage(props) {
  var t = props.t;
  var [data, setData] = React.useState(null);
  var [delays, setDelays] = React.useState({});
  var [testing, setTesting] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/proxies')
      .then(function (next) {
        setData(next);
        var seeds = {};
        ((next && next.groups) || []).forEach(function (group) {
          (group.all || []).forEach(function (name) {
            var node = next.nodes && next.nodes[name];
            if (node && node.delay) seeds[name] = node.delay;
          });
        });
        setDelays(function (prev) { return Object.assign({}, prev, seeds); });
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  function select(group, name) {
    post('/proxies/select', { group: group, node: name })
      .then(function () { load(); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function testGroup(group) {
    setTesting(true);
    setNotice('');
    post('/proxies/delay', { names: group.all })
      .then(function (result) {
        setTesting(false);
        var next = Object.assign({}, delays);
        Object.keys(result || {}).forEach(function (name) {
          next[name] = result[name] && result[name].delay;
        });
        setDelays(next);
      })
      .catch(function (error) {
        setTesting(false);
        setNotice(error.message || String(error));
      });
  }

  var groups = (data && data.groups) || [];

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, groups.length + ' groups'),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    !groups.length
      ? h(Card, { title: t('titleProxies') }, h('div', { className: 'cv-note' }, t('stopped')))
      : h(
          'div',
          { className: 'cv-grid' },
          groups.map(function (group) {
            return h(
              'div',
              { className: 'cv-col-12', key: group.name },
              h(Card, {
                title: group.name,
                icon: h(Icon, { name: 'proxies', size: 16 }),
                testid: 'group-' + group.name,
                actions: h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                  h(Chip, null, group.type),
                  h(Chip, { tone: 'success' }, (group.now || '').slice(0, 24)),
                  h(Button, { label: t('testProxy'), disabled: testing, onClick: function () { testGroup(group); } }),
                ),
              },
                h('div', { className: 'cv-node-grid' },
                  (group.all || []).map(function (name) {
                    var active = name === group.now;
                    var tone = nodeTone(delays[name]);
                    return h(
                      'button',
                      {
                        key: name,
                        type: 'button',
                        className: 'cv-node-tile' + (active ? ' is-active' : ''),
                        onClick: function () { select(group.name, name); },
                      },
                      h('span', { className: 'cv-node-tile-name' }, name),
                      tone ? h('span', { className: 'cv-delay is-' + tone }, formatDelay(delays[name])) : null,
                    );
                  }),
                ),
              ),
            );
          }),
        ),
  );
}

export function ModeBar(props) {
  return h(Segmented, {
    value: props.mode,
    ariaLabel: props.t('mode'),
    options: [
      { value: 'rule', label: props.t('modeRule') },
      { value: 'global', label: props.t('modeGlobal') },
      { value: 'direct', label: props.t('modeDirect') },
    ],
    onChange: props.onChange,
  });
}
