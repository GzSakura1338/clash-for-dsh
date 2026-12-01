import { normalizeConfig } from '../infra/normalize.js';
import { dataPaths } from '../infra/paths.js';
import { Logger } from '../infra/log.js';
import { createContext, prepareDirs, setControllerSecret } from '../app/context.js';
import { ClashProxyService } from '../app/service.js';
import { registerRoutes } from './routes/register.js';
import { registerClashTool } from './tool.js';

export const name = 'dsh-clash-proxy';
export const inject = ['subprocess', 'credentials', 'tools'];
export { Config } from '../infra/config.js';

function logLine(ctx, level, message) {
  const text = `[dsh-clash-proxy] ${message}`;
  try {
    const logger = ctx?.logger;
    if (logger && typeof logger[level] === 'function') {
      logger[level](text);
      return;
    }
  } catch {
    // fall through to console
  }
  console.error(text);
}

export function apply(ctx, config) {
  const settings = normalizeConfig(config ?? {});
  const paths = dataPaths();
  const log = new Logger({ path: paths.logPath, level: settings.logLevel });
  const deps = createContext({ ctx, settings, log, paths });
  const service = new ClashProxyService(deps);

  ctx.effect(() => {
    prepareDirs(deps)
      .then(async () => {
        const secret = await deps.controllerSecret();
        setControllerSecret(secret);
        if (secret) log.setSecrets([secret]);
        await service.init();
      })
      .catch((error) => logLine(ctx, 'warn', `service init failed: ${error?.message ?? error}`));
    return () => service.dispose().finally(() => log.flush());
  }, 'dsh-clash-proxy service');

  ctx.effect(() => registerClashTool(ctx, service), 'dsh-clash-proxy tool');

  ctx.inject(['webServer', 'connection'], (uiCtx) => {
    uiCtx.effect(() => registerRoutes(uiCtx, { service }), 'dsh-clash-proxy routes');
    logLine(ctx, 'debug', 'HTTP API mounted at /dsh-clash-proxy/api');
  });

  logLine(ctx, 'info', `activated (mode=${settings.mode}, autoStart=${settings.autoStart})`);
}
