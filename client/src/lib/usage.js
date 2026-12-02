import { formatBytes, formatTime } from '../text.js';

export function sayExpire(t, expire, zh) {
  const at = Number(expire) * (expire > 1e12 ? 1 : 1000);
  if (!isFinite(at) || at <= 0) return '';
  const now = Date.now();
  if (at <= now) return zh ? 'expired ' + formatTime(at) : 'expired ' + formatTime(at);
  const soon = at - now < 7 * 24 * 3600 * 1000;
  const days = Math.max(1, Math.ceil((at - now) / (24 * 3600 * 1000)));
  const label = zh ? (soon ? '即将到期' : '到期') : (soon ? 'expires soon' : 'expires');
  const rest = zh ? `剩 ${days} 天` : `${days} days left`;
  return label + ' ' + formatTime(at) + ' · ' + rest;
}

export function usageText(t, extra, zh) {
  if (!extra) return '';
  const used = Number(extra.upload || 0) + Number(extra.download || 0);
  const total = Number(extra.total || 0);
  const parts = [];
  if (total > 0) parts.push(formatBytes(used) + ' / ' + formatBytes(total));
  else if (used > 0) parts.push(formatBytes(used));
  if (extra.expire) parts.push(sayExpire(t, extra.expire, zh));
  return parts.join(' · ');
}
