const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function loopbackAuthority(value) {
  const parsed = parseAuthority(value);
  if (!parsed) return false;
  return LOOPBACK_HOSTS.has(parsed.hostname) || LOOPBACK_HOSTS.has(parsed.host);
}

export function parseAuthority(value) {
  const text = String(value ?? '').trim();
  if (!text || /\s/.test(text)) return undefined;
  let url;
  try {
    url = new URL(`http://${text}/`);
  } catch {
    return undefined;
  }
  if (url.username !== '' || url.password !== '' || url.pathname !== '/' || url.search !== '') return undefined;
  const hostname = url.hostname.toLowerCase();
  const canonical = url.port === '' ? hostname : `${hostname}:${url.port}`;
  if (canonical !== text.toLowerCase()) return undefined;
  return { hostname, port: url.port, host: canonical };
}

export function normalizeAuthority(value) {
  const text = String(value ?? '').toLowerCase();
  if (text === '' || text.startsWith('[')) return text;
  if (text.includes(':') && text.split(':').length > 2) return `[${text}]`;
  return text;
}

export function authorityMatches(host, entry) {
  const parsed = parseAuthority(host);
  const known = parseAuthority(entry);
  if (!parsed || !known) return false;
  if (known.port === '') return parsed.hostname === known.hostname;
  return parsed.host === known.host;
}

export function allowedAuthorities(webServer, connection) {
  const list = [];
  const trustedHosts = connection?.trustedHosts;
  if (Array.isArray(trustedHosts)) {
    for (const entry of trustedHosts) {
      if (typeof entry === 'string' && entry !== '') list.push(normalizeAuthority(entry));
    }
  }
  const bindHost = typeof webServer?.host === 'string' ? normalizeAuthority(webServer.host) : '';
  if (bindHost !== '' && !['0.0.0.0', '::', '[::]', '*'].includes(bindHost)) list.push(bindHost);
  return list;
}
