// Media unlock page — the Clash Verge "unlock" view: one row per streaming or
// AI service, the status it reported through the current egress, and the
// country it answered from. Hand-written: tools/port-client.mjs never touches
// this file.

import { createElement, useEffect, useMemo, useState } from '../react.js';
import { apiPost } from '../transport.js';
import { Button, Card, Chip, EmptyState, Loading, StatusDot } from '../primitives.js';
import { normalizeError } from '../normalize.js';
import { formatAge } from '../text.js';

export const UNLOCK_STYLE_ID = 'clash-proxy-unlock-styles';

export const UNLOCK_CSS = [
  '.clash-proxy-unlock-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }',
  '.clash-proxy-unlock-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: calc(var(--border-radius) - 2px); background: var(--surface-color); }',
  '.clash-proxy-unlock-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }',
  '.clash-proxy-unlock-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '.clash-proxy-unlock-sub { font-size: 11px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
].join('\n');

export function ensureUnlockStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(UNLOCK_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = UNLOCK_STYLE_ID;
  style.textContent = UNLOCK_CSS;
  document.head.appendChild(style);
}

const STATUS_LABELS = {
  Yes: { zh: '解锁', en: 'Unlocked', tone: 'success' },
  'Originals Only': { zh: '仅自制剧', en: 'Originals only', tone: 'warning' },
  Limited: { zh: '受限', en: 'Limited', tone: 'warning' },
  No: { zh: '不可用', en: 'Blocked', tone: 'error' },
  Failed: { zh: '检测失败', en: 'Failed', tone: '' },
  Pending: { zh: '待检测', en: 'Pending', tone: '' },
};

export function UnlockPage(props) {
  const t = props.t;
  const notice = props.notice || function () {};
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [checkedAt, setCheckedAt] = useState(0);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await apiPost('/media/unlock', {});
      setItems((result && result.items) || []);
      setCheckedAt(Date.now());
    } catch (err) {
      setError(normalizeError(err));
      notice(say('解锁检测失败', 'unlock check failed'));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    ensureUnlockStyles();
    run();
  }, [props.refreshToken]);

  const rows = useMemo(() => items.map((item, index) => {
    const meta = STATUS_LABELS[item.status] || { zh: item.status, en: item.status, tone: '' };
    const tone = item.status === 'Yes' ? 'success' : item.status === 'No' ? 'error' : '';
    return createElement('div', {
      key: item.name || index,
      className: 'clash-proxy-unlock-row',
      'data-clash-unlock': item.name,
    },
      createElement(StatusDot, { tone }),
      createElement('div', { className: 'clash-proxy-unlock-main' },
        createElement('span', { className: 'clash-proxy-unlock-name' }, item.name),
        createElement('span', { className: 'clash-proxy-unlock-sub' }, item.region ? item.region : say('无地区信息', 'no region'))
      ),
      createElement(Chip, { label: meta[zh ? 'zh' : 'en'], tone: meta.tone || undefined })
    );
  }), [items, zh]);

  const body = busy && !items.length
    ? createElement(Loading, { label: say('正在通过当前节点检测…', 'probing through the active node…') })
    : rows.length
      ? createElement('div', { className: 'clash-proxy-unlock-grid' }, rows)
      : createElement(EmptyState, {
        title: say('尚未检测', 'nothing checked yet'),
        hint: say('点击重新检测，会用当前节点逐个平台探测', 'run the check to probe each service through the active node'),
      });

  return createElement(Card, {
    title: say('媒体解锁', 'Media unlock'),
    icon: 'shield',
    subtitle: checkedAt
      ? say('检测于 ', 'checked ') + formatAge(t, checkedAt)
      : say('检测流媒体与 AI 服务在当前节点下的可用地区', 'checks where streaming and AI services are available'),
    actions: createElement(Button, {
      small: true,
      icon: 'refresh',
      label: say('重新检测', 'Check again'),
      busy,
      onClick: run,
    }),
  },
    error ? createElement('div', { className: 'clash-proxy-unlock-error' }, error) : null,
    body
  );
}
