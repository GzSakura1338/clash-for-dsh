export function formatBytes(value) {
  var bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  var units = ['B', 'KB', 'MB', 'GB', 'TB'];
  var index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  var scaled = bytes / Math.pow(1024, index);
  return (scaled >= 100 || index === 0 ? Math.round(scaled) : scaled.toFixed(1)) + ' ' + units[index];
}

export function formatUptime(ms) {
  var total = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  var hours = Math.floor(total / 3600);
  var minutes = Math.floor((total % 3600) / 60);
  var seconds = total % 60;
  if (hours > 0) return hours + 'h ' + minutes + 'm';
  if (minutes > 0) return minutes + 'm ' + seconds + 's';
  return seconds + 's';
}

export function formatDelay(value) {
  var ms = Number(value);
  if (!Number.isFinite(ms) || ms <= 0) return '-';
  return ms + ' ms';
}
