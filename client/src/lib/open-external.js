export const PROJECT_REPO = 'https://github.com/GzSakura1338/clash-for-dsh';
export const CLASH_DOCS = 'https://clash-verge-rev.github.io/index.html';
export const TELEGRAM_CHANNEL = 'https://t.me/clash_verge_re';

export function openExternal(url, options) {
  const target = options && options.target ? options.target : window;
  if (!target || typeof target.open !== 'function') return false;
  try {
    const handle = target.open(url, '_blank', 'noopener,noreferrer');
    if (handle && typeof handle.focus === 'function') handle.focus();
    return true;
  } catch (err) {
    return false;
  }
}
