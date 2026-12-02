export function copyText(text) {
  const value = String(text);
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(value).then(
      () => true,
      () => legacyCopy(value)
    );
  }
  return Promise.resolve(legacyCopy(value));
}

function legacyCopy(value) {
  if (typeof document === 'undefined' || !document.body) return false;
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let okay = false;
  try {
    okay = document.execCommand('copy');
  } catch (error) {
    okay = false;
  }
  document.body.removeChild(area);
  return okay;
}
