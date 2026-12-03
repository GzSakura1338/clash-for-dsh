export const MAX_CLOSED_CONNECTIONS = 500;

export function trackClosed(previousActive, nextActive, closed, limit) {
  const keep = Number.isInteger(limit) && limit > 0 ? limit : MAX_CLOSED_CONNECTIONS;
  const prev = Array.isArray(previousActive) ? previousActive : [];
  const next = Array.isArray(nextActive) ? nextActive : [];
  const kept = Array.isArray(closed) ? closed.slice() : [];
  const alive = new Map();
  for (const entry of next) {
    if (entry && entry.id !== undefined) alive.set(String(entry.id), true);
  }
  const removed = prev.filter((entry) => entry && !alive.has(String(entry.id)));
  if (!removed.length) {
    const trimmed = kept.length > keep ? kept.slice(kept.length - keep) : kept;
    return { closed: trimmed, added: 0 };
  }
  const merged = kept.concat(removed);
  const trimmed = merged.length > keep ? merged.slice(merged.length - keep) : merged;
  return { closed: trimmed, added: removed.length };
}

export function closedSummary(closed) {
  const list = Array.isArray(closed) ? closed : [];
  let upload = 0;
  let download = 0;
  for (const entry of list) {
    upload += Number(entry && entry.upload) || 0;
    download += Number(entry && entry.download) || 0;
  }
  return { count: list.length, upload, download };
}
