import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button, Chip } from '../ui/button.js';
import { Icon } from '../icons.js';
import { get } from '../api.js';

const LEVELS = ['', 'debug', 'info', 'warn', 'error'];

export function LogsPage(props) {
  var t = props.t;
  var [lines, setLines] = React.useState([]);
  var [total, setTotal] = React.useState(0);
  var [level, setLevel] = React.useState('');
  var [auto, setAuto] = React.useState(true);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/logs?lines=200')
      .then(function (data) {
        setLines((data && data.lines) || []);
        setTotal((data && data.total) || 0);
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
    if (!auto) return undefined;
    var timer = setInterval(load, 3000);
    return function () { clearInterval(timer); };
  }, [auto]);

  var visible = lines.filter(function (line) {
    if (!level) return true;
    return line.toLowerCase().indexOf(' ' + level + ' ') >= 0 || line.toLowerCase().indexOf(level) <= 40;
  });

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      LEVELS.map(function (entry) {
        return h(Button, {
          key: entry || 'all',
          variant: level === entry ? 'contained' : 'ghost',
          label: entry || 'all',
          onClick: function () { setLevel(entry); },
        });
      }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      h(Chip, null, visible.length + ' / ' + total),
      h(Button, { label: auto ? 'pause' : 'resume', variant: auto ? 'outlined' : 'ghost', onClick: function () { setAuto(!auto); } }),
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    notice ? h('div', { className: 'cv-note is-error' }, notice) : null,
    h(Card, { title: t('titleLogs'), icon: h(Icon, { name: 'logs', size: 16 }) },
      h('pre', { className: 'cv-log' }, visible.length ? visible.join('\n') : t('none')),
    ),
  );
}
