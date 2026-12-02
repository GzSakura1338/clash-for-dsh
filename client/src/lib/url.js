// URL validation shared by the proxy head and the settings form.
//
// The reference implementation checks the custom latency URL before probing
// (`proxy-head.tsx`: `if (testUrl?.trim() && !isValidUrl(testUrl)) { showNotice.warning(...); return }`),
// so an invalid entry has to be caught here rather than turned into a request the
// controller will reject with an opaque 400.

export const HTTP_PROTOCOLS = ['http:', 'https:'];

export function isHttpUrl(value) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) return false;
  try {
    const parsed = new URL(text);
    return HTTP_PROTOCOLS.includes(parsed.protocol) && parsed.hostname.length > 0;
  } catch (error) {
    return false;
  }
}

export function delayUrlOf(testUrl, fallback) {
  const own = String(testUrl === undefined || testUrl === null ? '' : testUrl).trim();
  if (isHttpUrl(own)) return own;
  return String(fallback || '').trim();
}
