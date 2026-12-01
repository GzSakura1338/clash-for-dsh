import React from 'react';
import { h } from '../ui/element.js';
import { Card } from '../ui/card.js';
import { Button } from '../ui/button.js';
import { Switch } from '../ui/form.js';
import { Icon } from '../icons.js';
import { get, post } from '../api.js';

const FIELD_TYPES = {
  mode: 'string',
  externalProxyUrl: 'string',
  profilePath: 'string',
  subscriptionUserAgent: 'string',
  mixedPort: 'number',
  clashMode: 'enum:rule|global|direct',
  autoStart: 'boolean',
  failMode: 'enum:open|close',
  noProxyExtra: 'list',
  binaryVersion: 'string',
  logLevel: 'enum:debug|info|warn|error',
  healthIntervalMs: 'number',
  autoUpdateProfileHours: 'number',
  testUrl: 'string',
};

const SECTIONS = [
  { title: 'General', fields: ['clashMode', 'failMode', 'logLevel', 'autoStart'] },
  { title: 'Kernel', fields: ['binaryVersion', 'mixedPort', 'healthIntervalMs'] },
  { title: 'Subscription', fields: ['profilePath', 'subscriptionUserAgent', 'autoUpdateProfileHours', 'testUrl'] },
  { title: 'Network', fields: ['mode', 'externalProxyUrl', 'noProxyExtra'] },
];

export function SettingsPage(props) {
  var t = props.t;
  var [config, setConfig] = React.useState(null);
  var [draft, setDraft] = React.useState({});
  var [busy, setBusy] = React.useState(false);
  var [notice, setNotice] = React.useState('');

  function load() {
    get('/config')
      .then(function (data) {
        setConfig(data);
        setDraft({});
      })
      .catch(function (error) { setNotice(error.message || String(error)); });
  }

  React.useEffect(function () {
    load();
  }, []);

  if (!config) return h('div', { className: 'cv-page-content' }, h('div', { className: 'cv-note' }, t('loading')));

  var editable = config.editableFields || [];
  var restartFields = config.restartFields || [];

  function valueOf(field) {
    return field in draft ? draft[field] : config[field];
  }

  function setField(field, value) {
    setDraft(function (prev) { return Object.assign({}, prev, { [field]: value }); });
  }

  function save() {
    var patch = {};
    Object.keys(draft).forEach(function (key) {
      if (JSON.stringify(draft[key]) !== JSON.stringify(config[key])) patch[key] = draft[key];
    });
    if (!Object.keys(patch).length) return;
    setBusy(true);
    setNotice('');
    post('/config', patch)
      .then(function (data) {
        setConfig(data);
        setDraft({});
        setBusy(false);
      })
      .catch(function (error) {
        setBusy(false);
        setNotice(error.message || String(error));
      });
  }

  function renderField(field) {
    var type = FIELD_TYPES[field] || 'string';
    var value = valueOf(field);
    var changed = field in draft && JSON.stringify(draft[field]) !== JSON.stringify(config[field]);
    if (type === 'boolean') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h(Switch, { checked: Boolean(value), onChange: function (next) { setField(field, next); } }),
      );
    }
    if (type.indexOf('enum:') === 0) {
      var options = type.slice(5).split('|');
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('select', {
          className: 'cv-select',
          value: String(value ?? ''),
          onChange: function (event) { setField(field, event.target.value); },
        }, options.map(function (option) { return h('option', { key: option, value: option }, option); })),
      );
    }
    if (type === 'number') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('input', {
          className: 'cv-input',
          type: 'number',
          value: String(value ?? ''),
          onChange: function (event) { setField(field, Number(event.target.value)); },
        }),
      );
    }
    if (type === 'list') {
      return h('div', { className: 'cv-field', key: field },
        h('label', { className: 'cv-field-label' }, field),
        h('input', {
          className: 'cv-input',
          value: Array.isArray(value) ? value.join(', ') : String(value ?? ''),
          onChange: function (event) {
            setField(field, event.target.value.split(',').map(function (entry) { return entry.trim(); }).filter(Boolean));
          },
        }),
      );
    }
    return h('div', { className: 'cv-field', key: field },
      h('label', { className: 'cv-field-label' }, field + (changed && restartFields.indexOf(field) >= 0 ? ' (restart)' : '')),
      h('input', {
        className: 'cv-input',
        value: String(value ?? ''),
        onChange: function (event) { setField(field, event.target.value); },
      }),
    );
  }

  return h(
    'div',
    { className: 'cv-page-content' },
    h(
      'div',
      { className: 'cv-toolbar' },
      h('span', { className: 'cv-note' }, config.dataDir || ''),
      h('div', { className: 'cv-toolbar-spacer' }, null),
      notice ? h('span', { className: 'cv-note is-error' }, notice) : null,
      h(Button, { icon: h(Icon, { name: 'refresh', size: 14 }), label: t('refresh'), onClick: load }),
      h(Button, { variant: 'contained', label: t('save'), disabled: busy || !Object.keys(draft).length, onClick: save }),
    ),
    h('div', { className: 'cv-grid' },
      SECTIONS.map(function (section) {
        return h('div', { className: 'cv-col-6', key: section.title },
          h(Card, { title: section.title, icon: h(Icon, { name: 'settings', size: 16 }) },
            section.fields
              .filter(function (field) { return editable.indexOf(field) >= 0; })
              .map(renderField),
          ),
        );
      }),
      h('div', { className: 'cv-col-12' },
        h(Card, { title: 'Paths', icon: h(Icon, { name: 'folder', size: 16 }) },
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'dataDir'), h('span', { className: 'cv-mono' }, config.dataDir || '')),
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'runtimeConfig'), h('span', { className: 'cv-mono' }, config.runtimeConfigPath || '')),
          h('div', { className: 'cv-field' }, h('label', { className: 'cv-field-label' }, 'restartFields'), h('span', { className: 'cv-mono' }, restartFields.join(', ')),
          ),
        ),
      ),
    ),
  );
}
