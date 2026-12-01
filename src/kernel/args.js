export function buildArgs({ runtimePath, dataDir, controllerPort, logLevel = 'info', extra = [] } = {}) {
  const args = [];
  if (runtimePath) args.push('-f', String(runtimePath));
  if (dataDir) args.push('-d', String(dataDir));
  if (controllerPort) args.push('-ext-ctl', `127.0.0.1:${Number(controllerPort)}`);
  if (logLevel === 'debug') args.push('-l', 'debug');
  for (const entry of extra) args.push(String(entry));
  return args;
}
