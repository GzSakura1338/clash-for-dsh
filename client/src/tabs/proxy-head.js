import { createElement, useMemo, useState } from '../react.js';
import { Card, Chip, DelayPill, EmptyState, Segmented, Button } from '../primitives.js';
import { clampDelay } from '../lib/ordering.js';

export const HEAD_STYLE_ID = 'clash-proxy-head-styles';
export const HEAD_CSS = `
.clash-proxy-head-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.clash-proxy-head-row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.clash-proxy-head-name { font-weight: 600; }
.clash-proxy-head-muted { color: var(--text-secondary); }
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

export function ProxyHead(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  ensureHeadStyles();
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
      ? createElement('div', { className: 'clash-proxy-head-grid' }, chosen.slice(0, 6).map((group) => {
        const nodes = props.map && props.map[group.name];
        const current = group.now || '';
        const node = nodes && nodes.get ? nodes.get(current) : (nodes || {})[current];
        const delay = node && typeof node.delay === 'number' ? clampDelay(node.delay) : 0;
        return createElement('div', { className: 'clash-proxy-head-row', 'data-clash-head': group.name },
          createElement('span', { className: 'clash-proxy-head-muted' }, group.type === 'url-test' ? say('自动', 'Auto') : ''),
          createElement('span', { className: 'clash-proxy-head-name' }, group.name),
          createElement('span', { className: 'clash-proxy-head-muted' }, '→'),
          createElement('span', { className: 'clash-proxy-head-name' }, current || say('未选择', 'none')),
          createElement(DelayPill, { delay, t: props.t })
        );
      }))
      : createElement(EmptyState, { t: props.t, text: say('没有可展示的代理组', 'no groups to show') }),
  );
}
