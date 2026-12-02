import { Button, Input } from '../primitives.js';
import { createElement } from '../react.js';

export const MAX_TEST_SITES = 12;

export function TestSitesEditor(props) {
  const t = props.t;
  const sites = props.sites || [];

  function replace(index, patch) {
    const next = sites.map((site, at) => (at === index ? { ...site, ...patch } : site));
    props.onChange(next);
  }

  function remove(index) {
    props.onChange(sites.filter((site, at) => at !== index));
  }

  function append() {
    if (sites.length >= MAX_TEST_SITES) return;
    props.onChange([...sites, { name: 'New site', url: 'https://' }]);
  }

  return createElement('div', { className: 'clash-proxy-test-editor', 'data-clash-test-editor': 'sites' },
    sites.map((site, index) =>
      createElement('div', { key: index, className: 'clash-proxy-test-editor-row' },
        createElement(Input, {
          value: site.name,
          ariaLabel: t('testSiteName'),
          disabled: !!props.disabled,
          onChange: (event) => replace(index, { name: event.target.value })
        }),
        createElement(Input, {
          value: site.url,
          mono: true,
          ariaLabel: t('testSiteUrl'),
          disabled: !!props.disabled,
          onChange: (event) => replace(index, { url: event.target.value })
        }),
        createElement(Button, {
          iconOnly: true,
          icon: 'close',
          ariaLabel: t('remove'),
          disabled: !!props.disabled || !sites.length,
          onClick: () => remove(index)
        })
      )
    ),
    createElement(Button, {
      small: true,
      label: t('addSite'),
      disabled: !!props.disabled || sites.length >= MAX_TEST_SITES,
      onClick: append
    })
  );
}
