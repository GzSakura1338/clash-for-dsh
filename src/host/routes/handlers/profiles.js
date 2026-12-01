import { ClashProxyError } from '../../../infra/errors.js';
import { requireString } from '../body.js';

function uidOf(params) {
  return requireString(params.uid, 'uid', 'E_PROFILE_UID');
}

export const profileRoutes = [
  { method: 'GET', path: 'profiles', timeoutMs: 15000, handler: ({ service }) => service.listProfiles() },
  {
    method: 'POST',
    path: 'profiles',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => {
      if (!body.type) throw new ClashProxyError('E_PROFILE_TYPE', 'profile type is required');
      return service.createProfile(body);
    },
  },
  {
    method: 'PATCH',
    path: 'profiles/:uid',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, params, body }) => service.patchProfile(uidOf(params), body),
  },
  {
    method: 'DELETE',
    path: 'profiles/:uid',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, params }) => service.deleteProfile(uidOf(params)),
  },
  {
    method: 'POST',
    path: 'profiles/:uid/select',
    write: true,
    timeoutMs: 180000,
    handler: ({ service, params }) => service.selectProfile(uidOf(params)),
  },
  { method: 'GET', path: 'profiles/:uid/file', timeoutMs: 15000, handler: ({ service, params }) => service.readProfileFile(uidOf(params)) },
  {
    method: 'PUT',
    path: 'profiles/:uid/file',
    write: true,
    timeoutMs: 30000,
    handler: ({ service, params, body }) => service.writeProfileFile(uidOf(params), requireString(body.text, 'text', 'E_BAD_REQUEST', { trim: false })),
  },
  {
    method: 'POST',
    path: 'profiles/reorder',
    write: true,
    timeoutMs: 20000,
    handler: ({ service, body }) => {
      if (!Array.isArray(body.uids)) throw new ClashProxyError('E_PROFILE_REORDER', '"uids" must be an array');
      return service.reorderProfiles(body.uids);
    },
  },
  {
    method: 'POST',
    path: 'profiles/:uid/refresh',
    write: true,
    timeoutMs: 120000,
    handler: ({ service, params }) => service.refreshProfile(uidOf(params)),
  },
];
