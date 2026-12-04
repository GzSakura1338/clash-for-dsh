// Column sorting for the connection table. The reference toggles a single
// sorting state per click: first ascending, then descending, then off
// (`connection-table.tsx` `toggleSorting` / `compareConnectionCellValue`).

export function cellValue(field, entry) {
  const row = entry || {};
  switch (field) {
    case 'host':
      return row.host || row.destinationIP || '';
    case 'rule':
      return (row.rule || '') + (row.rulePayload ? '(' + row.rulePayload + ')' : '');
    case 'chains':
      return Array.isArray(row.chains) ? row.chains.join(' / ') : '';
    case 'upload':
      return Number(row.upload) || 0;
    case 'download':
      return Number(row.download) || 0;
    case 'duration':
      return Number(row.startMs) || 0;
    case 'process':
      return row.processPath || '';
    case 'source':
      return [row.sourceIP, row.sourcePort].filter(Boolean).join(':');
    case 'destination':
      return [row.destinationIP, row.destinationPort].filter(Boolean).join(':');
    case 'network':
      return row.network || '';
    case 'type':
      return row.type || '';
    default:
      return '';
  }
}

export function compareCells(field, left, right) {
  const a = cellValue(field, left);
  const b = cellValue(field, right);
  if (typeof a === 'number' || typeof b === 'number') {
    return (Number(a) || 0) - (Number(b) || 0);
  }
  return String(a || '').localeCompare(String(b || ''));
}

export function toggleSorting(sorting, field) {
  if (!sorting || sorting.field !== field) return { field: field, desc: false };
  if (!sorting.desc) return { field: field, desc: true };
  return null;
}

export function sortBy(list, sorting) {
  const items = Array.isArray(list) ? list.slice() : [];
  if (!sorting || !sorting.field) return items;
  const direction = sorting.desc ? -1 : 1;
  return items.sort((left, right) => compareCells(sorting.field, left, right) * direction);
}

export function sortIndicator(sorting, field) {
  if (!sorting || sorting.field !== field) return '';
  return sorting.desc ? '\u25BC' : '\u25B2';
}
