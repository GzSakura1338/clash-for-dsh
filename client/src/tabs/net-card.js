// Exit IP card for the home page: the country and colo the active egress
// answers from, read through the cloudflare trace endpoint.

import { createElement, useEffect, useState } from '../react.js';
import { apiGet } from '../transport.js';
import { Card, Button, InboxState, KV, Loading } from '../primitives.js';
import { normalizeError } from '../normalize.js';

export function IpCard(props) {
  const t = props.t;
  const [state, setState] = useState({ data: null, error: null, busy: true });

  async function load() {
    setState({ data: null, error: null, busy: true });
    try {
      const data = await apiGet('/network/ip');
      setState({ data, error: null, busy: false });
    } catch (err) {
      setState({ data: null, error: normalizeError(err), busy: false });
    }
  }

  useEffect(() => {
    load();
  }, [props.refreshToken]);

  const data = state.data;
  return createElement(Card, {
    title: t('ipInfo'),
    icon: 'pin',
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: t('refresh'), busy: state.busy, onClick: load }),
  },
    state.busy && !data ? createElement(Loading, { label: t('loading') }) : null,
    state.error ? createElement(InboxState, { text: state.error }) : null,
    data ? createElement('div', null,
      createElement(KV, { k: t('ipAddress'), v: data.ip || t('noneDash'), mono: true }),
      createElement(KV, { k: t('ipCountry'), v: data.country || t('noneDash') }),
      createElement(KV, { k: t('ipColo'), v: data.colo || t('noneDash'), mono: true }),
      createElement(KV, { k: t('ipWarp'), v: data.warp === 'off' ? t('disabled') : (data.warp || t('noneDash')) })
    ) : null
  );
}
