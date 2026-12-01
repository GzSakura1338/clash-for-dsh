import { createElement, useCallback, useState } from '../react.js';
import { useResource } from '../hooks.js';
import { apiGet, apiRequest } from '../transport.js';
import { Button, Card, CardError, Chip, EmptyState, Loading } from '../primitives.js';
import { formatAge } from '../text.js';

export const PROVIDERS_STYLE_ID = 'clash-proxy-providers-styles';
export const PROVIDERS_CSS = `
.clash-proxy-providers { display: flex; flex-direction: column; }
.clash-proxy-provider-row { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-bottom: 1px solid var(--divider-color); font-size: 12px; }
.clash-proxy-provider-name { font-weight: 600; }
.clash-proxy-provider-muted { color: var(--text-secondary); }
`;

export function ensureProviderStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(PROVIDERS_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PROVIDERS_STYLE_ID;
  style.textContent = PROVIDERS_CSS;
  document.head.appendChild(style);
}

export function RuleProvidersCard(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  ensureProviderStyles();
  const t = props.t;
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const resource = useResource(useCallback(function () {
    return apiGet('/rules/providers');
  }, [props.refreshToken]), [props.refreshToken]);
  const items = (resource.data && resource.data.items) || [];

  function update(name) {
    setBusy(name);
    apiRequest('/rules/providers/' + encodeURIComponent(name), { method: 'PUT', body: {} })
      .then(() => { resource.refresh(); return null; })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  return createElement(Card, {
    title: say('规则提供者', 'Rule providers'),
    icon: 'nav-rules',
    actions: resource.loading ? createElement(Loading, { t: t }) : createElement(Button, {
      iconOnly: true,
      icon: 'refresh',
      label: say('刷新', 'Refresh'),
      onClick: function () { resource.refresh(); },
    }),
  },
    error ? createElement(CardError, { t: t, error: error, onDismiss: function () { setError(null); } }) : null,
    items.length ? createElement('div', { className: 'clash-proxy-providers' }, items.map((item) => createElement('div', {
      key: item.name,
      className: 'clash-proxy-provider-row',
      'data-clash-provider': item.name,
    },
      createElement('span', { className: 'clash-proxy-provider-name' }, item.name),
      createElement(Chip, { tone: 'primary', label: item.type || 'file' }),
      item.behavior ? createElement('span', { className: 'clash-proxy-provider-muted' }, item.behavior) : null,
      createElement('span', { className: 'clash-proxy-provider-muted' }, say('规则 ', 'rules ') + item.count),
      createElement('span', { className: 'clash-proxy-provider-muted' }, item.updatedAt ? formatAge(t, Date.parse(item.updatedAt)) : t('noneDash')),
      createElement(Button, {
        label: say('更新', 'Update'),
        variant: 'ghost',
        busy: busy === item.name,
        onClick: function () { update(item.name); },
      })
    ))) : createElement(EmptyState, { t: t, text: say('没有规则提供者（使用本地规则）', 'no providers configured') }),
  );
}
