import { redact } from './log.js';

export const ERROR_CODES = Object.freeze([
  'E_INTERNAL',
  'E_TIMEOUT',
  'E_STATE',
  'E_DISPOSED',
  'E_AUTH',
  'E_BACKUP_EMPTY',
  'E_BACKUP_FORMAT',
  'E_BACKUP_VERSION',
  'E_UNTRUSTED',
  'E_WEBDAV_HTTP',
  'E_WEBDAV_UNREACHABLE',
  'E_WEBDAV_URL',
  'E_SERVICE_UNAVAILABLE',
  'E_NOT_RUNNING',
  'E_SAME_ORIGIN',
  'E_NOT_FOUND',
  'E_METHOD',
  'E_BAD_JSON',
  'E_BAD_REQUEST',
  'E_BODY_TOO_LARGE',
  'E_CREDENTIALS_UNAVAILABLE',
  'E_CREDENTIAL_INVALID',
  'E_CONFIG_FIELD',
  'E_CONFIG_VALUE',
  'E_CONFIG_CONFLICT',
  'E_CONFIG_WRITE',
  'E_CONFIG_EDITOR',
  'E_PROFILE_UID',
  'E_PROFILE_TYPE',
  'E_PROFILE_NOT_FOUND',
  'E_PROFILE_CURRENT',
  'E_PROFILE_READONLY',
  'E_PROFILE_INDEX',
  'E_PROFILE_YAML',
  'E_PROFILE_REORDER',
  'E_PROFILE_ENHANCE',
  'E_PROFILE_LOCKED',
  'E_SUBSCRIPTION_URL',
  'E_SUBSCRIPTION_FETCH',
  'E_SUBSCRIPTION_EMPTY',
  'E_YAML_UNAVAILABLE',
  'E_BINARY_RESOLVE',
  'E_BINARY_DOWNLOAD',
  'E_BINARY_VERIFY',
  'E_KERNEL_START',
  'E_KERNEL_SPAWN',
  'E_KERNEL_EXITED',
  'E_KERNEL_STOP',
  'E_KERNEL_TIMEOUT',
  'E_CONTROLLER_UNREACHABLE',
  'E_CONTROLLER_HTTP',
  'E_CONTROLLER_TIMEOUT',
  'E_CONTROLLER_PORT',
  'E_MODE',
  'E_PROXY_GROUP',
  'E_PROXY_NODE',
  'E_CONNECTION_NOT_FOUND',
  'E_LINES_RANGE',
  'E_RUNTIME_WRITE',
  'E_POLICY_INSTALL',
  'E_POLICY_RESTORE',
  'E_EGRESS_EXPECTATION',
  'E_TEST_FAILED',
  'E_RATE_LIMITED',
]);

const KNOWN = new Set(ERROR_CODES);

export class ClashProxyError extends Error {
  constructor(code, message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ClashProxyError';
    this.code = KNOWN.has(code) ? code : 'E_INTERNAL';
    if (cause !== undefined) this.cause = cause;
  }
}

export function errorCode(err) {
  return err instanceof ClashProxyError ? err.code : 'E_INTERNAL';
}

export function errorMessage(err) {
  if (err instanceof Error) return err.message || String(err);
  if (typeof err === 'string') return err;
  try {
    return String(err);
  } catch {
    return 'unknown error';
  }
}

export function errorDetail(err) {
  const parts = [errorMessage(err)];
  let cursor = err;
  for (let depth = 0; depth < 3; depth += 1) {
    const cause = cursor instanceof Error ? cursor.cause : undefined;
    if (cause === undefined || cause === null || cause === cursor) break;
    const code = cause instanceof Error && typeof cause.code === 'string' ? cause.code : '';
    const message = errorMessage(cause);
    const label = code && !message.includes(code) ? `${code}: ${message}` : message;
    if (label) parts.push(label);
    cursor = cause;
  }
  return redact(parts.join(' -> '));
}

export function toErrorPayload(err) {
  return { code: errorCode(err), message: redact(errorMessage(err)) };
}
