import { lifecycleRoutes } from './handlers/lifecycle.js';
import { profileRoutes } from './handlers/profiles.js';
import { proxyRoutes } from './handlers/proxies.js';
import { combineRoutes } from './handlers/shared.js';

export const ROUTES = combineRoutes([lifecycleRoutes, profileRoutes, proxyRoutes]);
