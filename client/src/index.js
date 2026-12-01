import React from 'react';
import { h } from './ui/element.js';
import { Icon } from './icons.js';
import { App } from './shell.js';
import { bindFramework, dictionary, panelLabel } from './i18n.js';

const NS = 'dsh-clash-proxy';

export const name = 'dsh-clash-proxy';
export const inject = ['slots', 'locale'];

export function ClashPanelIcon(props) {
  var size = (props && props.size) || 18;
  return h(Icon, { name: 'shield', size: size, active: Boolean(props && props.active) });
}

export function ClashProxyPage(props) {
  return h(App, { theme: props && props.theme ? props.theme : 'system' });
}

export function apply(ctx) {
  ctx.effect(function () {
    return ctx.locale.register(NS, { zh: dictionary('zh'), en: dictionary('en') });
  });

  var bind = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null;
  bindFramework(bind);

  ctx.slots.inject('sidebar.panellist', function () {
    return ctx.slots.register(
      { name: 'sidebar.panellist', id: 'clash-proxy', order: 10, label: panelLabel, locale: NS },
      ClashPanelIcon,
    );
  });

  ctx.slots.inject('main', function* () {
    yield ctx.slots.register(
      { name: 'main', key: 'clash-proxy', locale: NS, children: { 'clashProxy.tab': { kind: 'list', scope: 'root' } } },
      ClashProxyPage,
    );
  });
}
