import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button, Chip, IconButton } from '../ui/button.js';
import { Icon } from '../icons.js';
import { get, post, put, del } from '../api.js';

const TYPE_LABEL = {
  remote: '订阅',
  local: '本地',
  merge: 'Merge',
  script: 'Script',
  rules: 'Rules',
  proxies: 'Proxies',
  groups: 'Groups',
};

export function ProfilePage(props) {
  var t = props.t;
  var [data, setData] = React.useState({ current: '', items: [] });
  var [editing, setEditing] = React.useState('');
  var [text, setText] = React.useState('');
  var [type, setType] = React.useState('merge');
  var [name, setName] = React.useState('');
  var [url, setUrl] = React.useState('');
  var [notice, setNotice] = React.useState('');
  var [busy, setBusy] = React.useState(false);

  function load() {
    get('/profiles')
      .then(function (next) { setData(next || { current: '', items: [] }); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  function openEditor(uid) {
    setEditing(uid);
    setText('');
    get('/profiles/' + uid + '/file')
      .then(function (result) { setText(result && result.text ? result.text : ''); })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  function act(path, body) {
    setBusy(true);
    setNotice('');
    post(path, body || {})
      .then(function () { setBusy(false); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  function createItem() {
    if (!name.trim()) return;
    act('/profiles', { type: type, name: name.trim(), url: type === 'remote' ? url.trim() : undefined })
      .then(function () { setName(''); setUrl(''); });
  }

  function saveFile() {
    if (!editing) return;
    setBusy(true);
    setNotice('');
    put('/profiles/' + editing + '/file', { text: text })
      .then(function () { setBusy(false); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  function removeItem(uid) {
    setBusy(true);
    del('/profiles/' + uid)
      .then(function () { setBusy(false); if (editing === uid) setEditing(''); load(); })
      .catch(function (error) { setBusy(false); setNotice(error.message || String(error)); });
  }

  var items = data.items || [];

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h('select', { className: 'cv-select', value: type, onChange: function (event) { setType(event.target.value); } },
        Object.keys(TYPE_LABEL).map(function (key) { return h('option', { key: key, value: key }, TYPE_LABEL[key]); }),
      ),
      h('input', { className: 'cv-input', placeholder: 'name', value: name, onChange: function (event) { setName(event.target.value); } }),
      type === 'remote'
        ? h('input', { className: 'cv-input', placeholder: 'https://…', value: url, onChange: function (event) { setUrl(event.target.value); } })
        : null,
      h(Button, { icon: h(Icon, { name: 'upload', size: 14 }), label: t('save'), disabled: busy || !name.trim(), onClick: createItem }),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
    ),
    h('div', { className: 'cv-grid' },
      h('div', { className: 'cv-col-5' },
        h(Card, { title: t('titleProfile'), icon: h(Icon, { name: 'profile', size: 16 }) },
          items.length
            ? h('div', { className: 'cv-profile-list' },
                items.map(function (item) {
                  return h('div', { key: item.uid, className: 'cv-profile-row' + (item.uid === data.current ? ' is-current' : '') },
                    h('div', { className: 'cv-profile-main' },
                      h('span', { className: 'cv-profile-name' }, item.name || item.uid),
                      h(Chip, { tone: item.uid === data.current ? 'success' : null }, TYPE_LABEL[item.type] || item.type),
                      item.urlHost ? h('span', { className: 'cv-mono' }, item.urlHost) : null,
                    ),
                    h('div', { className: 'cv-profile-actions' },
                      item.uid !== data.current
                        ? h(Button, { variant: 'ghost', label: 'select', disabled: busy, onClick: function () { act('/profiles/' + item.uid + '/select'); } })
                        : null,
                      item.type === 'remote'
                        ? h(IconButton, { icon: 'refresh', title: 'refresh', onClick: function () { act('/profiles/' + item.uid + '/refresh'); } })
                        : null,
                      h(IconButton, { icon: 'folder', title: 'edit', onClick: function () { openEditor(item.uid); } }),
                      h(IconButton, { icon: 'close', title: 'delete', onClick: function () { removeItem(item.uid); } }),
                    ),
                  );
                }),
              )
            : h('div', { className: 'cv-note' }, t('noProfileHint')),
        ),
      ),
      h('div', { className: 'cv-col-7' },
        h(Card, {
          title: editing ? 'editor · ' + editing : 'editor',
          icon: h(Icon, { name: 'profile', size: 16 }),
          actions: editing ? h(Button, { variant: 'contained', label: t('save'), disabled: busy, onClick: saveFile }) : null,
        },
          editing
            ? h('textarea', {
                className: 'cv-editor',
                value: text,
                spellCheck: false,
                onChange: function (event) { setText(event.target.value); },
              })
            : h('div', { className: 'cv-note' }, t('noProfileHint')),
        ),
      ),
    ),
  );
}
