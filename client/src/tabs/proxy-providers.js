import { createElement, useCallback, useState } from '../react.js';
import { useResource } from '../hooks.js';
import { apiGet, apiRequest } from '../transport.js';
import { Button, Card, CardError, Chip, EmptyState, Loading } from '../primitives.js';
import { formatAge } from '../text.js';
import { sayExpire, usageText } from '../lib/usage.js';

export const PROXY_PROVIDERS_STYLE_ID = 'clash-proxy-proxy-providers-styles';
export const PROXY_PROVIDERS_CSS = `
.clash-proxy-sub-provider { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-bottom: 1px solid var(--divider-color); font-size: 12px; }
.clash-proxy-sub-provider-name { font-weight: 600; }
.clash-proxy-sub-provider-muted { color: var(--text-secondary); }
.clash-proxy-sub-provider-traffic { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
`;

export function ensureProxyProviderStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(PROXY_PROVIDERS_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PROXY_PROVIDERS_STYLE_ID;
  style.textContent = PROXY_PROVIDERS_CSS;
  document.head.appendChild(style);
}

export function ProxyProvidersCard(props) {
  const zh = props.lang === 'zh';
  ensureProxyProviderStyles();
  const t = props.t;
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const resource = useResource(useCallback(function () {
    return apiGet('/proxies/providers');
  }, [props.refreshToken]), [props.refreshToken]);
  const items = (resource.data && resource.data.items) || [];

  function update(name) {
    setBusy(name);
    apiRequest('/proxies/providers/' + encodeURIComponent(name), { method: 'PUT', body: {} })
      .then(() => { resource.refresh(); return null; })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  function updateAll() {
    setBusy('*');
    let chain = Promise.resolve();
    items.forEach((item) => {
      chain = chain.then(() => apiRequest('/proxies/providers/' + encodeURIComponent(item.name), { method: 'PUT', body: {} }));
    });
    chain
      .then(() => { resource.refresh(); return null; })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  if (!resource.loading && !items.length && !error) return null;

  return createElement(Card, {
    title: t('cardProviders'),
    subtitle: t('cardProvidersHint'),
    icon: 'profiles',
    className: 'clash-proxy-sub-providers-card',
    actions: resource.loading ? createElement(Loading, { t: t }) : createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, {
        variant: 'ghost',
        icon: 'refresh',
        label: busy === '*' ? t('providerUpdate') : t('providerUpdateAll'),
        disabled: Boolean(busy),
        'data-clash-provider-all': '1',
        onClick: updateAll,
      })),
  },
    error ? createElement(CardError, { t: t, error: error, onDismiss: function () { setError(null); } }) : null,
    items.length ? createElement('div', { className: 'clash-proxy-sub-providers' }, items.map((item) => createElement('div', {
      key: item.name,
      className: 'clash-proxy-sub-provider',
      'data-clash-proxy-provider': item.name,
    },
      createElement('span', { className: 'clash-proxy-sub-provider-name' }, item.name),
      item.type ? createElement(Chip, { tone: 'muted', label: String(item.type) }) : null,
      createElement(Chip, { tone: 'primary', label: String(item.count) + ' ' + t('providerNodes') }),
      item.traffic ? createElement('span', { className: 'clash-proxy-sub-provider-traffic' }, usageText(t, item.traffic, zh)) : null,
      item.traffic && item.traffic.expire && !item.traffic.total
        ? createElement('span', { className: 'clash-proxy-sub-provider-muted', 'data-clash-provider-expire': item.name }, sayExpire(t, item.traffic.expire, zh))
        : null,
      item.updatedAt ? createElement('span', { className: 'clash-proxy-sub-provider-muted' }, formatAge(t, Date.parse(item.updatedAt))) : null,
      createElement(Button, {
        label: t('providerUpdate'),
        variant: 'ghost',
        busy: busy === item.name,
        'data-clash-provider-update': item.name,
        onClick: function () { update(item.name); },
      })
    ))) : createElement(EmptyState, { t: t, text: t('providerNone') }),
  );
}
