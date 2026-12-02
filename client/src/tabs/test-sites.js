import { Button, Chip, DelayPill } from '../primitives.js';
import { createElement, useState } from '../react.js';
import { plainLabel } from '../text.js';
import { apiPost } from '../transport.js';

export const TEST_SITES = [
  { name: 'Apple', url: 'https://www.apple.com' },
  { name: 'GitHub', url: 'https://www.github.com' },
  { name: 'Google', url: 'https://www.google.com' },
  { name: 'YouTube', url: 'https://www.youtube.com' }
];

export function TestSites(props) {
  const t = props.t;
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState('');

  function probe(site) {
    setBusy(site.name);
    apiPost('/test', { url: site.url })
      .then((result) => {
        setResults((previous) => ({
          ...previous,
          [site.name]: result && result.ok
            ? { ok: true, delay: Number(result.data.delay || 0), alive: Boolean(result.data.alive), node: result.data.name || '' }
            : { ok: false, message: result && result.error ? result.error.message : '' }
        }));
      })
      .catch((error) => setResults((previous) => ({ ...previous, [site.name]: { ok: false, message: error.message } })))
      .finally(() => setBusy(''));
  }

  function probeAll() {
    let index = 0;
    const tick = () => {
      const site = TEST_SITES[index++];
      if (!site) return;
      setBusy('all');
      apiPost('/test', { url: site.url })
        .then((result) => {
          setResults((previous) => ({
            ...previous,
            [site.name]: result && result.ok
              ? { ok: true, delay: Number(result.data.delay || 0), alive: Boolean(result.data.alive), node: result.data.name || '' }
              : { ok: false, message: result && result.error ? result.error.message : '' }
          }));
        })
        .catch(() => {})
        .then(tick);
    };
    tick();
  }

  const allBusy = busy === 'all';

  return createElement('div', { className: 'clash-proxy-test-sites' },
    createElement('div', { className: 'clash-proxy-test-result' },
      createElement(Button, { small: true, variant: 'primary', icon: 'play', label: t('testAllSites'), busy: allBusy, onClick: probeAll })
    ),
    TEST_SITES.map((site) => {
      const entry = results[site.name];
      return createElement('div', { key: site.name, className: 'clash-proxy-test-site', 'data-clash-site': site.name },
        createElement('span', { className: 'clash-proxy-test-site-name' }, site.name),
        createElement('span', { className: 'clash-proxy-test-site-url' }, plainLabel(site.url)),
        entry
          ? entry.ok
            ? (entry.alive
              ? createElement(DelayPill, { t: t, delay: entry.delay })
              : createElement(Chip, { label: t('testFail'), tone: 'error' }))
            : createElement(Chip, { label: t('testFail'), tone: 'error' })
          : createElement('span', { className: 'clash-proxy-muted' }, t('noneDash')),
        createElement(Button, { small: true, icon: 'refresh', ariaLabel: site.name, busy: busy === site.name, onClick: () => probe(site) })
      );
    })
  );
}
