import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button, Chip } from '../ui/button.js';
import { Icon } from '../icons.js';
import { get, post, del } from '../api.js';
import { formatBytes } from '../format.js';

const POLL_MS = 2000;

export function ConnectionsPage(props) {
  var t = props.t;
  var [data, setData] = React.useState({ total: 0, items: [] });
  var [query, setQuery] = React.useState('');
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/connections')
      .then(function (next) { setData(next || { total: 0, items: [] }); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
    var timer = setInterval(load, POLL_MS);
    return function () { clearInterval(timer); };
  }, []);

  function closeOne(id) {
    del('/connections/' + encodeURIComponent(id))
      .then(load)
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function closeAll() {
    post('/connections/close', { all: true })
      .then(load)
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  var items = data.items.filter(function (item) {
    if (!query) return true;
    var hay = (item.host + ' ' + item.rule + ' ' + item.chains.join(',')).toLowerCase();
    return hay.indexOf(query.toLowerCase()) >= 0;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h(Chip, { tone: 'primary' }, (t('connections') + ' ' + data.total).trim()),
      h('input', {
        className: 'cv-input',
        placeholder: 'search',
        value: query,
        onChange: function (event) { setQuery(event.target.value); },
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'close', size: 14 }), label: t('close'), onClick: closeAll }),
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    h(Card, { title: t('titleConnections') },
      items.length
        ? h('div', { className: 'cv-table' },
            h('div', { className: 'cv-table-head' },
              h('span', null, 'host'), h('span', null, 'rule'), h('span', null, 'chains'),
              h('span', null, '↑'), h('span', null, '↓'), h('span', null, ''),
            ),
            items.slice(0, 60).map(function (item) {
              return h('div', { className: 'cv-table-row', key: item.id },
                h('span', { className: 'cv-ellipsis', title: item.host }, item.host),
                h('span', { className: 'cv-ellipsis' }, item.rule),
                h('span', { className: 'cv-ellipsis' }, item.chains.join(' > ')),
                h('span', null, formatBytes(item.upload)),
                h('span', null, formatBytes(item.download)),
                h('button', { type: 'button', className: 'cv-iconbtn', onClick: function () { closeOne(item.id); }, 'aria-label': 'close' },
                  h(Icon, { name: 'close', size: 14 }),
                ),
              );
            }),
          )
        : h('div', { className: 'cv-note' }, t('none')),
    ),
  );
}
