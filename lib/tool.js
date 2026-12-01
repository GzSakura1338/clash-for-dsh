/**
 * Agent tool `clash_proxy`.
 *
 * Thin wrapper around ClashProxyService so the model can inspect and control
 * this container's Clash egress. The tool NEVER exposes subscription URLs,
 * controller secrets or proxy credentials: the service returns sanitized data.
 *
 * Uses the real DSH tool API (static import of @deepseek-ai/dsh-tools, exactly
 * like dsh-tool-web): DSH profile bundles resolve @deepseek-ai/* packages
 * through the loader's runtime resolution, so no fallback re-implementation of
 * the argument compiler is attempted here.
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import { errorCode } from './errors.js';

const ACTIONS = [
  'status',
  'start',
  'stop',
  'restart',
  'reload_profile',
  'set_subscription',
  'set_profile',
  'test',
  'diagnose',
];

const DESCRIPTION = [
  'Inspect or control the per-container Clash proxy of this DeepSeek Harness instance.',
  'The proxy policy only affects this DSH process tree (web_fetch, bash children, MCP); model calls and loopback traffic stay direct.',
  'Actions: status (current state/ports/version), start, stop, restart, reload_profile (reload subscription/local profile without a full restart),',
  'set_subscription (store a subscription URL, then reload_profile to apply), set_profile (store a local YAML profile path),',
  'test (fetch the configured test URL through the proxy and report status/latency), diagnose (checks + redacted logs).',
  'Never interpolate or print subscription URLs/tokens: they are secrets.',
].join(' ');

const PARAMETERS = {
  action: {
    type: 'string',
    required: true,
    enum: ACTIONS,
    description: 'Operation to perform.',
  },
  url: { type: 'string', description: 'Subscription URL (http/https); only for set_subscription.' },
  path: { type: 'string', description: 'Absolute path to a local Clash/mihomo YAML profile; only for set_profile.' },
  group: { type: 'string', description: 'Proxy group name (for test: optional group to select before testing).' },
  node: { type: 'string', description: 'Proxy node name (for test: optional node to select before testing).' },
  lines: { type: 'integer', description: 'Number of log lines for diagnose (1-400, default 200).' },
  force: { type: 'boolean', description: 'For reload_profile: force re-downloading the subscription.' },
};

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ok: { type: 'boolean', required: true, description: 'Whether the action succeeded.' },
    data: { type: 'object', additionalProperties: true, required: true, description: 'Action-specific result payload.' },
  },
};


function requireServiceMethod(service, name) {
  if (!service || typeof service[name] !== 'function') {
    const error = new Error(`E_INTERNAL: service method ${name} is unavailable`);
    error.code = 'E_INTERNAL';
    throw error;
  }
  return service[name].bind(service);
}

function asServiceError(error) {
  const code = errorCode(error);
  const message = typeof error?.message === 'string' && error.message !== '' ? error.message : String(error);
  const wrapped = new Error(`${code}: ${message}`);
  wrapped.code = code;
  wrapped.cause = error;
  return wrapped;
}

async function dispatchAction({ service, args }) {
  const action = args?.action;
  switch (action) {
    case 'status':
      return requireServiceMethod(service, 'status')();
    case 'start':
      return requireServiceMethod(service, 'start')();
    case 'stop':
      return requireServiceMethod(service, 'stop')();
    case 'restart':
      return requireServiceMethod(service, 'restart')();
    case 'reload_profile':
      return requireServiceMethod(service, 'reloadProfile')({ force: args?.force === true });
    case 'set_subscription': {
      if (typeof args?.url !== 'string' || args.url.trim() === '') {
        const error = new Error('E_CONFIG_VALUE: url is required for action set_subscription');
        error.code = 'E_CONFIG_VALUE';
        throw error;
      }
      const summary = await requireServiceMethod(service, 'setSubscription')(args.url.trim());
      return { ...summary, hint: 'URL 已保存；调用 reload_profile 立即下载并应用，或等待下次启动。' };
    }
    case 'set_profile': {
      if (typeof args?.path !== 'string' || args.path.trim() === '') {
        const error = new Error('E_CONFIG_VALUE: path is required for action set_profile');
        error.code = 'E_CONFIG_VALUE';
        throw error;
      }
      const updated = await requireServiceMethod(service, 'updateConfig')({ profilePath: args.path.trim() });
      let reloaded = false;
      if (service.state === 'running' && service.config?.mode === 'mihomo') {
        try {
          await requireServiceMethod(service, 'reloadProfile')({ force: true });
          reloaded = true;
        } catch (error) {
          const wrapped = new Error(`配置已保存，但重载配置失败: ${errorCode(error)} ${error?.message ?? error}`);
          wrapped.code = errorCode(error);
          throw wrapped;
        }
      }
      return { ...updated, reloaded, hint: reloaded ? '本地配置已应用。' : '路径已保存，将在下次启动时应用。' };
    }
    case 'test': {
      if (typeof args?.group === 'string' && args.group.trim() !== '' && typeof args?.node === 'string' && args.node.trim() !== '') {
        await requireServiceMethod(service, 'selectNode')(args.group.trim(), args.node.trim());
      }
      return requireServiceMethod(service, 'testProxy')();
    }
    case 'diagnose':
      return requireServiceMethod(service, 'diagnose')(args?.lines ?? 200);
    default: {
      const error = new Error(`E_CONFIG_VALUE: unknown action ${String(action)}`);
      error.code = 'E_CONFIG_VALUE';
      throw error;
    }
  }
}

function createDefinition(service) {
  return defineTool({
    name: 'clash_proxy',
    description: DESCRIPTION,
    parameters: PARAMETERS,
    timeoutMs: 180000,
    isConcurrencySafe: () => false,
    output: {
      schema: OUTPUT_SCHEMA,
      render: (args, value) => {
        const action = args?.action ?? 'unknown';
        let text = `clash_proxy ${action}: ok`;
        try {
          const payload = JSON.stringify(value?.data ?? null);
          text += `\n${payload.length > 12000 ? `${payload.slice(0, 12000)}…` : payload}`;
        } catch {
          text += '\n{"note":"result is not JSON serializable"}';
        }
        return [{ type: 'text', text }];
      },
    },
    execute: async (args) => {
      try {
        const data = await dispatchAction({ service, args });
        return { ok: true, data: data && typeof data === 'object' ? data : { value: data } };
      } catch (error) {
        throw asServiceError(error);
      }
    },
  });
}

/**
 * Register the agent tool. Returns the exact disposer produced by
 * ToolsService.register so it can be held by ctx.effect.
 */
export function registerClashTool(ctx, service) {
  // Resolve the seam the same way the credential helpers do: the service is
  // reachable as ctx.tools once cordis exposes it, but tests and degraded hosts
  // only provide ctx.get(). Throwing here would abort activation of the whole
  // bundle, so an absent seam yields a no-op disposer instead.
  const tools = ctx?.tools ?? (typeof ctx?.get === 'function' ? ctx.get('tools') : undefined);
  if (!tools || typeof tools.register !== 'function') {
    return () => {};
  }
  const definition = createDefinition(service);
  const disposer = tools.register(definition);
  return typeof disposer === 'function' ? disposer : () => {};
}
