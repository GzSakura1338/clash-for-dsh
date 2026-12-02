export function dirOfFile(file) {
  const value = String(file || '');
  const cut = Math.max(value.lastIndexOf('/'), value.lastIndexOf('\\'));
  return cut > 0 ? value.slice(0, cut) : '';
}
