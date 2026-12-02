// tabs/rules.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { cx, useResource } from '../hooks.js';
import { normalizeRules } from '../normalize.js';
import { Card, Select } from '../primitives.js';
import { effectiveFilter } from '../lib/ordering.js';
import { createElement, useCallback, useEffect, useState } from '../react.js';
import { InboxState, SearchFilter, filterMatcher } from './connections.js';
import { plainLabel } from '../text.js';
import { apiGet } from '../transport.js';
import { RuleProvidersCard } from './rule-providers.js';
export function RulesPage(props) {
  var t = props.t;
  var [query, setQuery] = useState(props.ruleQuery || '');
  useEffect(function () {
    if (props.ruleQuery) setQuery(props.ruleQuery);
  }, [props.ruleQuery]);
  var [typeFilter, setTypeFilter] = useState('');
  var [flags, setFlags] = useState({});
  var resource = useResource(useCallback(function () {
    return apiGet('/rules');
  }, [props.refreshToken]), [props.refreshToken]);
  var rules = normalizeRules(resource.data, props.status).rules || [];
  var matches = filterMatcher(query, flags);
  var types = [];
  rules.forEach(function (rule) { if (rule.type && types.indexOf(rule.type) < 0) types.push(rule.type); });
  types.sort();
  var activeType = effectiveFilter(types, typeFilter);
  var filtered = rules.filter(function (rule) { return (!activeType || rule.type === activeType) && (matches(rule.type) || matches(rule.payload) || matches(rule.proxy)); });
  var colors = ['var(--clash-primary)', 'var(--clash-secondary)', '#0288d1', '#ff9500', '#06943d'];

  return [
    createElement(RuleProvidersCard, { key: 'providers', t: t, lang: props.lang, refreshToken: props.refreshToken }),
    createElement(Card, { key: 'rules', flush: true, className: 'clash-proxy-rules-card' },
    createElement('div', { className: 'clash-proxy-list-filter' },
      createElement(SearchFilter, { t: t, value: query, onChange: setQuery, flags: flags, onFlags: setFlags }),
      createElement(Select, { value: typeFilter, ariaLabel: t('ruleTypeFilter'),
        options: [{ value: '', label: t('ruleTypeAll') }].concat(types.map(function (type) { return { value: type, label: plainLabel(type) }; })),
        onChange: function (event) { setTypeFilter(event.target.value); } }),
      createElement('span', { className: 'clash-proxy-rule-count', 'data-clash-rule-count': String(filtered.length) },
        filtered.length + ' / ' + rules.length)
    ),
    filtered.map(function (rule, index) {
      var proxy = rule.proxy || '';
      var checksum = proxy.split('').reduce(function (sum, character) { return sum + character.charCodeAt(0); }, 0);
      var color = proxy === 'DIRECT' ? 'inherit' : /^REJECT/.test(proxy) ? '#f44336' : colors[checksum % colors.length];
      return createElement('div', {
        key: 'rule-' + rule.index, 'data-clash-rule': String(rule.index),
        className: cx('clash-proxy-rule-row', rule.disabled ? 'is-disabled' : null)
      },
        createElement('span', { className: 'clash-proxy-rule-number' }, index + 1),
        createElement('div', null,
          createElement('div', { className: 'clash-proxy-rule-value' }, plainLabel(rule.payload || t('noneDash'))),
          createElement('span', { className: 'clash-proxy-rule-kind' }, plainLabel(rule.type)),
          createElement('span', { style: { color: color } }, plainLabel(proxy))
        )
      );
    }),
    !filtered.length
      ? createElement(InboxState, { text: resource.error ? resource.error.message : resource.loading ? t('loading') : query ? t('ruleNoMatch') + ': ' + query : t('emptyInbox') })
      : null
  )];
}

// ------------------------------------------------------------- logs page
