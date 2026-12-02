import { createElement, useMemo, useState } from '../react.js';
import { Card, Chip, DelayPill, EmptyState, Segmented, Button } from '../primitives.js';
import { clampDelay } from '../lib/ordering.js';
import { headStateHint } from '../lib/head-state.js';

export const HEAD_STYLE_ID = 'clash-proxy-head-styles';
export const HEAD_CSS = `
.clash-proxy-head-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; max-height: 268px; overflow-y: auto; }
.clash-proxy-head-row { display: flex; align-items: center; gap: 8px; font-size: 12px; width: 100%; padding: 4px 6px; border: 0; border-radius: 6px; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.clash-proxy-head-row:hover { background: var(--bg-hover); }
.clash-proxy-head-row.is-focused { background: var(--clash-primary-fill); }
.clash-proxy-head-name { font-weight: 600; }
.clash-proxy-head-muted { color: var(--text-secondary); }
.clash-proxy-head-state { margin-left: auto; font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
`;

export function ensureHeadStyles(doc) {
  const target = doc || (typeof document === 'undefined' ? null : document);
  if (!target || !target.head) return;
  if (target.getElementById(HEAD_STYLE_ID)) return;
  const style = target.createElement('style');
  style.id = HEAD_STYLE_ID;
  style.textContent = HEAD_CSS;
  target.head.appendChild(style);
}

const stateHint = headStateHint;

export function ProxyHead(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  ensureHeadStyles();
  const headOf = typeof props.headOf === 'function' ? props.headOf : () => ({});
  const onFocus = typeof props.onFocus === 'function' ? props.onFocus : null;
  const groups = Array.isArray(props.groups) ? props.groups : [];
  const [scope, setScope] = useState('select');
  const chosen = useMemo(() => {
    const pick = (type) => groups.filter((group) => group.type === type);
    if (scope === 'all') return groups;
    return pick(scope);
  }, [groups, scope]);

  const options = [
    { value: 'select', label: say('选择器', 'Selectors') },
    { value: 'url-test', label: say('自动', 'Auto') },
    { value: 'all', label: say('全部', 'All') },
  ];

  return createElement(Card, {
    title: say('当前代理', 'Current proxy'),
    icon: 'nav-proxies',
    actions: createElement(Segmented, {
      small: true,
      value: scope,
      options,
      ariaLabel: say('分组类型', 'Group filter'),
      onChange: setScope,
    }),
  },
    chosen.length
      ? createElement('div', { className: 'clash-proxy-head-grid', 'data-clash-head-grid': String(chosen.length) }, chosen.map((group) => {
        const nodes = props.map && props.map[group.name];
        const current = group.now || '';
        const node = nodes && nodes.get ? nodes.get(current) : (nodes || {})[current];
        const delay = node && typeof node.delay === 'number' ? clampDelay(node.delay) : 0;
        const head = headOf(group.name) || {};
        const hint = stateHint(head, say);
        return createElement('button', {
          type: 'button',
          className: 'clash-proxy-head-row' + (props.focusedName === group.name ? ' is-focused' : ''),
          'data-clash-head': group.name,
          title: say('定位到该分组', 'Jump to this group'),
          onClick: onFocus ? () => onFocus(group.name) : undefined,
        },
          createElement('span', { className: 'clash-proxy-head-muted' }, group.type === 'url-test' ? say('自动', 'Auto') : ''),
          createElement('span', { className: 'clash-proxy-head-name' }, group.name),
          createElement('span', { className: 'clash-proxy-head-muted' }, '→'),
          createElement('span', { className: 'clash-proxy-head-name' }, current || say('未选择', 'none')),
          hint ? createElement('span', { className: 'clash-proxy-head-state' }, hint) : null,
          createElement(DelayPill, { delay, t: props.t })
        );
      }))
      : createElement(EmptyState, { t: props.t, text: say('没有可展示的代理组', 'no groups to show') }),
  );
}
