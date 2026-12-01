/**
 * DSH plugin entry. The implementation lives under src/:
 * - src/host/plugin.js owns activation, effects and host wiring.
 * - src/app/service.js is the lifecycle facade.
 * - src/infra/* holds config, errors, logging, paths and credentials.
 */
export { name, inject, Config, apply } from './src/host/plugin.js';
