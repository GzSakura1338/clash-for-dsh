import { Card, Chip, MonoPath } from '../primitives.js';
import { createElement, useCallback, useEffect, useState } from '../react.js';
import { apiGet } from '../transport.js';

export function TunnelsCard(props) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(function () {
    apiGet('/tunnels').then(function (result) { setData(result); setError(null); })
      .catch(function (err) { setError(err); });
  }, []);
  useEffect(function () { load(); }, [load, props.refreshToken]);
  if (!data || !data.total) return null;
  const t = props.t;
  return createElement(Card, {
    title: t('cardTunnels'),
    subtitle: t('cardTunnelsHint'),
    icon: 'info',
    className: 'clash-proxy-tunnels-card',
    actions: createElement(Chip, {
      label: data.valid + ' / ' + data.total,
      tone: data.valid === data.total ? 'success' : 'warning'
    })
  },
    error ? createElement('div', { className: 'clash-proxy-card-body' }, error.message) : null,
    createElement('div', { className: 'clash-proxy-tunnels' },
      data.tunnels.map(function (tunnel, index) {
        return createElement('div', {
          key: String(index),
          className: 'clash-proxy-tunnel-row',
          'data-clash-tunnel': tunnel.proxy + ':' + tunnel.port
        },
          createElement('div', { className: 'clash-proxy-tunnel-main' },
            createElement('span', { className: 'clash-proxy-tunnel-name' }, tunnel.proxy || '—'),
            createElement(Chip, {
              label: tunnel.valid ? t('tunnelValid') : t('tunnelInvalid'),
              tone: tunnel.valid ? 'success' : 'error'
            })
          ),
          createElement('div', { className: 'clash-proxy-tunnel-sub' },
            createElement(MonoPath, { text: (tunnel.address || '—') + ':' + tunnel.port + ' → ' + (tunnel.target || '—') })
          )
        );
      })
    )
  );
}
