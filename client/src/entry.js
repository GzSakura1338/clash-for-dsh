// entry.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { FRAMEWORK_T, NS, PANEL_ID } from './core.js';
import { ClashPanelIcon } from './glyphs.js';
import { MESSAGES } from './messages.js';
import { ClashProxyPage } from './panel.js';
export function apply(ctx) {
  ctx.effect(function () {
    return ctx.locale.register(NS, { zh: MESSAGES.zh, en: MESSAGES.en });
  }, 'clash-proxy: dictionaries');

  var frameworkBind = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null;
  FRAMEWORK_T = typeof frameworkBind === 'function' ? frameworkBind : null;
  var t = function (key) { return (typeof FRAMEWORK_T === 'function' ? FRAMEWORK_T(key) : key); };

  ctx.effect(function () {
    return ctx.slots.inject('sidebar.panellist', function () {
      return ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 10,
        label: function () { return (typeof FRAMEWORK_T === 'function' ? FRAMEWORK_T('panelLabel') : t('panelLabel')); },
        locale: NS
      }, ClashPanelIcon);
    });
  }, 'clash-proxy: sidebar entry');

  ctx.effect(function () {
    return ctx.slots.inject('main', function* () {
      yield ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        children: { 'clashProxy.tab': { kind: 'list', scope: 'root' } }
      }, ClashProxyPage);
    });
  }, 'clash-proxy: panel page');
}

// ------------------------------------------------------------- i18n
