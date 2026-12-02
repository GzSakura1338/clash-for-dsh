// Browser side download helper: the panel runs in the DSH web shell, so it can
// hand a JSON payload to the user as a file without a backend round trip.

export function stamp(date) {
  var value = date || new Date();
  var month = String(value.getMonth() + 1).padStart(2, '0');
  var day = String(value.getDate()).padStart(2, '0');
  return value.getFullYear() + '-' + month + '-' + day;
}

export function exportJson(data, prefix) {
  if (typeof document === 'undefined' || !data) return false;
  var name = (prefix || 'clash-for-dsh') + '-' + stamp() + '.json';
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  return true;
}

export function exportText(text, prefix, extension) {
  if (typeof document === 'undefined' || text == null) return false;
  var ext = extension || 'txt';
  var name = (prefix || 'clash-for-dsh') + '-' + stamp() + '.' + ext;
  var blob = new Blob([String(text)], { type: 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  return true;
}

export function exportCsv(header, rows, prefix) {
  if (typeof document === 'undefined' || !rows) return false;
  function cell(value) {
    var text = value == null ? '' : String(value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  var lines = [header.map(cell).join(',')];
  for (var i = 0; i < rows.length; i += 1) lines.push(rows[i].map(cell).join(','));
  return exportText(lines.join('\n') + '\n', prefix, 'csv');
}
