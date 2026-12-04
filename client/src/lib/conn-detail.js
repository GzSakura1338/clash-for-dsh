import { chainText, rateText, totalText } from './conn-view.js';
import { formatDuration, plainLabel } from '../text.js';

export function liveEntry(entry, items) {
  if (!entry) return null;
  if (!Array.isArray(items) || !items.length) return entry;
  const found = items.find((item) => item && item.id === entry.id);
  return found || entry;
}

export function detailRows(entry, t, nowMs) {
  if (!entry) return [];
  const host = entry.host || entry.destinationIP || '';
  const source = [entry.sourceIP, entry.sourcePort].filter(Boolean).join(':');
  const destination = [entry.destinationIP, entry.destinationPort].filter(Boolean).join(':');
  const rule = entry.rule
    ? entry.rulePayload ? entry.rule + '(' + entry.rulePayload + ')' : entry.rule
    : '';
  const type = entry.type && entry.network ? entry.type + '(' + entry.network + ')' : entry.type || '';
  const rows = [
    ['connHost', host],
    ['connDownload', totalText(entry.download)],
    ['connUpload', totalText(entry.upload)],
    ['downloadSpeed', rateText(entry.downSpeed)],
    ['uploadSpeed', rateText(entry.upSpeed)],
    ['connChains', chainText(entry, ' / ', plainLabel)],
    ['connRule', rule],
    ['connProcess', entry.processPath || ''],
    ['connDuration', formatDuration(entry.startMs || entry.start, nowMs)],
    ['connSource', source],
    ['connDestination', destination],
    ['connType', type],
  ];
  return rows
    .filter((row) => row[1])
    .map((row) => ({ key: row[0], label: t(row[0]), value: String(row[1]) }));
}
