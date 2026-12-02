import os from 'node:os';

function cpuModel() {
  const cpus = os.cpus();
  if (!Array.isArray(cpus) || !cpus.length) return '';
  return String(cpus[0].model || '').trim();
}

export function systemInfo() {
  return {
    platform: os.platform(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    cpuModel: cpuModel(),
    cpuCount: os.cpus().length,
    memoryBytes: os.totalmem(),
    uptimeSeconds: Math.round(os.uptime()),
    nodeVersion: process.version,
  };
}
