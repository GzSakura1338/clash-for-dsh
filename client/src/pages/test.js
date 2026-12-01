import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button, Chip } from '../ui/button.js';
import { Icon } from '../icons.js';
import { get, post } from '../api.js';
import { formatDelay } from '../format.js';

export function TestPage(props) {
  var t = props.t;
  var [groups, setGroups] = React.useState([]);
  var [group, setGroup] = React.useState('');
  var [results, setResults] = React.useState({});
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    get('/proxies')
      .then(function (data) {
        var list = (data && data.groups) || [];
        setGroups(list);
        if (list.length) setGroup(list[0].name);
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }, []);

  var active = groups.filter(function (item) { return item.name === group; })[0] || null;
  var nodes = (active && active.all) || [];

  function run() {
    setBusy(true);
    setNotice('');
    post('/proxies/delay', { nodes: nodes })
      .then(function (data) {
        setResults(data || {});
        setBusy(false);
      })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  var ordered = nodes
    .map(function (name) { return { name: name, result: results[name] }; })
    .sort(function (a, b) {
      var da = a.result && a.result.delay ? a.result.delay : Infinity;
      var db = b.result && b.result.delay ? b.result.delay : Infinity;
      return da - db;
    });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      groups.length
        ? h('select', {
            className: 'cv-select',
            value: group,
            onChange: function (event) { setGroup(event.target.value); },
          }, groups.map(function (item) { return h('option', { key: item.name, value: item.name }, item.name); }))
        : null,
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'speed', size: 14 }), label: busy ? t('testing') : t('testProxy'), disabled: busy || !nodes.length, onClick: run }),
    ),
    h(Card, { title: t('cardTest'), icon: h(Icon, { name: 'test', size: 16 }) },
      ordered.length
        ? h('div', { className: 'cv-grid' },
            ordered.slice(0, 80).map(function (entry) {
              var tone = entry.result && entry.result.alive ? 'success' : entry.result ? 'error' : null;
              return h('div', { className: 'cv-col-3', key: entry.name },
                h('div', { className: 'cv-node-tile' },
                  h('span', { className: 'cv-node-tile-name cv-ellipsis', title: entry.name }, entry.name),
                  h(Chip, { tone: tone }, formatDelay(entry.result && entry.result.delay)),
                ),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('none')),
    ),
  );
}
