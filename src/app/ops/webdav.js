import { ClashProxyError } from '../../infra/errors.js';
import { getWebdavAuth } from '../../infra/webdav-credentials.js';
import { exportBundle, restoreBundle } from './backup.js';

const MAX_BYTES = 32 * 1024 * 1024;

function endpoint(settings, name) {
  const base = String(settings.webdavUrl || '').replace(/\/+$/, '');
  if (!base) throw new ClashProxyError('E_WEBDAV_URL', 'webdav server is not configured');
  const dir = String(settings.webdavDir || '').replace(/^\/+|\/+$/g, '');
  return name ? `${base}/${dir}/${encodeURIComponent(name)}` : `${base}/${dir}`;
}

function authHeader(auth) {
  if (!auth?.username) return {};
  const raw = `${auth.username}:${auth.password || ''}`;
  return { authorization: `Basic ${Buffer.from(raw).toString('base64')}` };
}

function fileName(date = new Date()) {
  return `clash-for-dsh-backup-${date.toISOString().slice(0, 10)}T${date.toISOString().slice(11, 19).replace(/:/g, '')}.json`;
}

async function send(fetchImpl, url, options) {
  let response;
  try {
    response = await fetchImpl(url, options);
  } catch (err) {
    throw new ClashProxyError('E_WEBDAV_UNREACHABLE', 'webdav server is unreachable', err);
  }
  if (!response.ok) throw new ClashProxyError('E_WEBDAV_HTTP', `webdav responded ${response.status}`);
  return response;
}

export async function webdavUpload(deps, { fetchImpl = fetch, name } = {}) {
  const auth = await getWebdavAuth(deps.ctx);
  const bundle = exportBundle(deps);
  const target = name || fileName();
  await send(fetchImpl, endpoint(deps.settings, target), {
    method: 'PUT',
    headers: { ...authHeader(auth), 'content-type': 'application/json' },
    body: JSON.stringify(bundle),
  });
  return { name: target, bytes: JSON.stringify(bundle).length };
}

function decodeName(href) {
  const raw = String(href || '').split('?')[0].replace(/\/+$/, '');
  const piece = raw.split('/').pop() || '';
  try {
    return decodeURIComponent(piece);
  } catch {
    return piece;
  }
}

function parseListing(xml) {
  const names = [];
  const pattern = /<[^>]*displayname[^>]*>([^<]+)</gi;
  let match = pattern.exec(xml);
  while (match) {
    const name = match[1].trim();
    if (name.endsWith('.json')) names.push(name);
    match = pattern.exec(xml);
  }
  if (!names.length) {
    const hrefs = /<[^>]*href[^>]*>([^<]+)</gi;
    let next = hrefs.exec(xml);
    while (next) {
      const name = decodeName(next[1]);
      if (name.endsWith('.json')) names.push(name);
      next = hrefs.exec(xml);
    }
  }
  return names.filter((name, index) => names.indexOf(name) === index).sort().reverse();
}

export async function webdavList(deps, { fetchImpl = fetch } = {}) {
  const auth = await getWebdavAuth(deps.ctx);
  const response = await send(fetchImpl, endpoint(deps.settings), {
    method: 'PROPFIND',
    headers: { ...authHeader(auth), depth: '1', 'content-type': 'application/xml' },
  });
  const xml = await response.text();
  const names = parseListing(xml);
  return { dir: deps.settings.webdavDir || '', names, count: names.length };
}

export async function webdavDownload(deps, { fetchImpl = fetch, name } = {}) {
  if (!name) throw new ClashProxyError('E_BAD_REQUEST', 'a webdav backup name is required');
  const auth = await getWebdavAuth(deps.ctx);
  const response = await send(fetchImpl, endpoint(deps.settings, name), {
    method: 'GET',
    headers: { ...authHeader(auth) },
  });
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new ClashProxyError('E_BODY_TOO_LARGE', 'webdav backup is too large');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ClashProxyError('E_BACKUP_FORMAT', 'webdav backup is not valid json');
  }
  await restoreBundle(deps, body);
  return { name };
}
