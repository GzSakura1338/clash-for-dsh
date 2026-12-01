import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Chip } from '../ui/button.js';
import { Icon } from '../icons.js';
import { get } from '../api.js';

export function RulesPage(props) {
  var t = props.t;
  var [items, setItems] = React.useState([]);
  var [types, setTypes] = React.useState([]);
  var [query, setQuery] = React.useState('');
  var [notice, setNotice] = React.useState('');

  React.useEffect(function () {
    get('/rules')
      .then(function (data) {
        var list = (data && data.items) || [];
        setItems(list);
        var counts = {};
        list.forEach(function (rule) { counts[rule.type] = (counts[rule.type] || 0) + 1; });
        setTypes(Object.keys(counts).map(function (type) { return { type: type, count: counts[type] }; }));
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }, []);

  var visible = items.filter(function (rule) {
    if (!query) return true;
    return (rule.type + ' ' + rule.payload + ' ' + rule.proxy).toLowerCase().indexOf(query.toLowerCase()) >= 0;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, items.length + ' rules'),
      h('input', {
        className: 'cv-input',
        placeholder: 'search',
        value: query,
        onChange: function (event) { setQuery(event.target.value); },
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      types.slice(0, 8).map(function (entry) {
        return h('button', {
          key: entry.type,
          type: 'button',
          className: 'cv-chip',
          onClick: function () { setQuery(entry.type); },
        }, entry.type + ' · ' + entry.count);
      }),
    ),
    notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
    h(Card, { title: t('titleRules'), icon: h(Icon, { name: 'rules', size: 16 }) },
      visible.length
        ? h('div', { className: 'cv-table' },
            h('div', { className: 'cv-table-head' }, h('span', null, 'type'), h('span', null, 'payload'), h('span', null, 'proxy')),
            visible.slice(0, 200).map(function (rule, index) {
              return h('div', { className: 'cv-table-row', key: rule.type + index },
                h('span', { className: 'cv-ellipsis' }, rule.type),
                h('span', { className: 'cv-ellipsis', title: rule.payload }, rule.payload),
                h('span', { className: 'cv-ellipsis' }, rule.proxy),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('stopped')),
    ),
  );
}
