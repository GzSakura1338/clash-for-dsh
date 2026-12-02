import { lifecycleRoutes } from './handlers/lifecycle.js';
import { profileRoutes } from './handlers/profiles.js';
import { geoRoutes, proxyRoutes, tunnelRoutes } from './handlers/proxies.js';
import { mediaRoutes } from './handlers/media.js';
import { backupRoutes } from './handlers/backup.js';
import { combineRoutes } from './handlers/shared.js';

export const ROUTES = combineRoutes([lifecycleRoutes, profileRoutes, proxyRoutes, geoRoutes, tunnelRoutes, mediaRoutes, backupRoutes]);
