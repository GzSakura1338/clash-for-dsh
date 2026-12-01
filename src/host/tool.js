import { defineTool } from '@deepseek-ai/dsh-tools';
import { ClashProxyError, errorCode } from '../infra/errors.js';

const ACTIONS = [
  'status',
  'start',
  'stop',
  'restart',
  'reload_profile',
  'refresh_subscription',
  'list_profiles',
  'select_profile',
  'set_subscription',
  'set_profile',
  'test',
  'diagnose',
];

const DESCRIPTION = [
  'Inspect or control the per-container Clash proxy of this DeepSeek Harness instance.',
  'The proxy policy only affects this DSH process tree (web_fetch, bash children, MCP); model calls and loopback traffic stay direct.',
  'Actions: status, start, stop, restart, reload_profile (re-apply the current profile through enhance, restarting the kernel),',
  'refresh_subscription (download the stored subscription and apply), list_profiles, select_profile (switch the current profile by uid),',
  'set_subscription (store a subscription URL), set_profile (store a local YAML profile path), test (probe latency), diagnose (checks + logs).',
  'Never interpolate or print subscription URLs/tokens: they are secrets.',
].join(' ');

const PARAMETERS = {
  action: { type: 'string', required: true, enum: ACTIONS, description: 'Operation to perform.' },
  url: { type: 'string', description: 'Subscription URL (http/https); only for set_subscription.' },
  path: { type: 'string', description: 'Absolute path to a local Clash/mihomo YAML profile; only for set_profile.' },
  uid: { type: 'string', description: 'Profile uid; only for select_profile.' },
  group: { type: 'string', description: 'Proxy group name (for test: optional group to select before testing).' },
  node: { type: 'string', description: 'Proxy node name (for test: optional node to select before testing).' },
  name: { type: 'string', description: 'Proxy node to probe; only for test.' },
  lines: { type: 'integer', description: 'Log lines for diagnose (1-400, default 200).' },
};

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ok: { type: 'boolean', required: true, description: 'Whether the action succeeded.' },
    data: { type: 'object', additionalProperties: true, required: true, description: 'Action-specific result payload.' },
  },
};

function need(args, field) {
  if (typeof args?.[field] !== 'string' || args[field].trim() === '') {
    throw new ClashProxyError('E_CONFIG_VALUE', `${field} is required for action ${args?.action}`);
  }
  return args[field].trim();
}

async function dispatch(service, args) {
  switch (args?.action) {
    case 'status':
      return service.status();
    case 'start':
      return service.start();
    case 'stop':
      return service.stop();
    case 'restart':
      return service.restart();
    case 'reload_profile':
      return service.restart();
    case 'refresh_subscription':
      return service.refreshSubscription();
    case 'list_profiles':
      return service.listProfiles();
    case 'select_profile':
      return service.selectProfile(need(args, 'uid'));
    case 'set_subscription':
      return service.setSubscription(need(args, 'url'));
    case 'set_profile':
      return service.updateConfig({ profilePath: need(args, 'path') });
    case 'test': {
      if (typeof args?.group === 'string' && args.group.trim() && typeof args?.node === 'string' && args.node.trim()) {
        await service.selectProxy(args.group.trim(), args.node.trim());
      }
      return service.testProxy({ name: args?.name, timeout: 5000 });
    }
    case 'diagnose':
      return service.diagnose();
    default:
      throw new ClashProxyError('E_CONFIG_VALUE', `unknown action ${String(args?.action)}`);
  }
}

function definition(service) {
  return defineTool({
    name: 'clash_proxy',
    description: DESCRIPTION,
    parameters: PARAMETERS,
    timeoutMs: 180000,
    isConcurrencySafe: () => false,
    output: {
      schema: OUTPUT_SCHEMA,
      render: (args, value) => {
        const payload = JSON.stringify(value?.data ?? null);
        const text = `clash_proxy ${args?.action ?? 'unknown'}: ok\n${payload.length > 12000 ? `${payload.slice(0, 12000)}…` : payload}`;
        return [{ type: 'text', text }];
      },
    },
    execute: async (args) => {
      try {
        const data = await dispatch(service, args);
        return { ok: true, data: data && typeof data === 'object' ? data : { value: data } };
      } catch (error) {
        const code = errorCode(error);
        const wrapped = new Error(`${code}: ${error?.message ?? error}`);
        wrapped.code = code;
        wrapped.cause = error;
        throw wrapped;
      }
    },
  });
}

export function registerClashTool(ctx, service) {
  const tools = ctx?.tools ?? (typeof ctx?.get === 'function' ? ctx.get('tools') : undefined);
  if (!tools || typeof tools.register !== 'function') return () => {};
  const disposer = tools.register(definition(service));
  return typeof disposer === 'function' ? disposer : () => {};
}
