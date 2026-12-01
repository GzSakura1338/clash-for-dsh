/**
 * DSH plugin entry: Host-side Clash proxy.
 *
 * Hosts the ClashProxyService lifecycle (mihomo kernel + process-wide proxy
 * policy), registers the agent tool `clash_proxy`, and mounts the same-origin
 * HTTP API under /dsh-clash-proxy/api for the sidebar/main panel client.
 *
 * Entry contract (see lib/INTERFACES.md):
 * - export name / apply(ctx, config)
 * - export Config re-exported from lib/config.js (row config validation)
 * - export inject: required services only; webServer/connection are optional
 *   and therefore requested via ctx.inject inside apply (web profile only).
 */
import { normalizeConfig } from './lib/config.js';
import { ClashProxyService } from './lib/service.js';
import { registerClashTool } from './lib/tool.js';
import { registerRoutes } from './server/routes.js';

export { Config } from './lib/config.js';

export const name = 'dsh-clash-proxy';

/** Required services: logging goes through ctx.logger, not an injected service. */
export const inject = ['subprocess', 'credentials', 'tools'];

function logLine(ctx, level, message) {
  const text = `[dsh-clash-proxy] ${message}`;
  try {
    const logger = ctx?.logger;
    if (logger && typeof logger[level] === 'function') {
      logger[level](text);
      return;
    }
  } catch {
    /* fall through to console */
  }
  // eslint-disable-next-line no-console
  console.error(text);
}

/**
 * @param {import('cordis').Context} ctx plugin context
 * @param {object} config raw row config (validated by Config)
 */
export function apply(ctx, config) {
  const normalized = normalizeConfig(config ?? {});

  const service = new ClashProxyService(ctx, normalized);

  // Own the service lifetime: start after activation, dispose on unload.
  ctx.effect(() => {
    service.init().catch((error) => {
      logLine(ctx, 'warn', `service init failed: ${error?.message ?? error}`);
    });
    return () => service.dispose();
  }, 'dsh-clash-proxy service');

  // Agent tool (registered through ctx.tools; disposed with the plugin).
  ctx.effect(() => registerClashTool(ctx, service), 'dsh-clash-proxy tool');

  // HTTP API: only available where the host web server / connection services
  // exist (web profile). Never add optional services to `export inject`, so
  // headless profiles do not fail activation.
  ctx.inject(['webServer', 'connection'], (uiCtx) => {
    uiCtx.effect(() => registerRoutes(uiCtx, { service, config: normalized }), 'dsh-clash-proxy routes');
    logLine(ctx, 'debug', 'HTTP API mounted at /dsh-clash-proxy/api');
  });

  logLine(ctx, 'info', `activated (mode=${normalized.mode}, autoStart=${normalized.autoStart})`);
}
