import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import fs from 'node:fs/promises';
import { name, inject, Config, apply } from '../src/host/plugin.js';
import { registerClashTool } from '../src/host/tool.js';
import { tmpPaths } from './helpers.mjs';

async function setHome() {
  const paths = await tmpPaths();
  process.env.DSH_HOME = paths.home;
  return paths;
}

function fakeContext(extra = {}) {
  const disposers = [];
  const tools = { registered: [], register(definition) { this.registered.push(definition); return () => {}; } };
  const credentials = {
    readRecord: async () => undefined,
    modifyRecord: async (key, mutate) => mutate(undefined),
    deleteRecord: async () => true,
  };
  const ctx = {
    disposers,
    tools,
    effects: [],
    injections: [],
    logger: { info() {}, warn() {}, debug() {}, error() {} },
    effect(fn) {
      const disposer = fn();
      if (typeof disposer === 'function') disposers.push(disposer);
      this.effects.push(fn);
      return () => {};
    },
    inject(deps, callback) {
      this.injections.push({ deps, callback });
      return () => {};
    },
    get(service) {
      if (service === 'tools') return tools;
      if (service === 'credentials') return credentials;
      return undefined;
    },
    ...extra,
  };
  return ctx;
}

test('plugin exports the cordis contract', () => {
  assert.equal(name, 'dsh-clash-proxy');
  assert.deepEqual(inject, ['subprocess', 'credentials', 'tools']);
  assert.equal(typeof Config, 'function');
  assert.equal(typeof apply, 'function');
});

test('apply wires effects, tool and routes without spawning the kernel', async () => {
  const paths = await setHome();
  const ctx = fakeContext();
  apply(ctx, { autoStart: false, mode: 'external' });

  assert.equal(ctx.effects.length, 2);
  assert.equal(ctx.tools.registered.length, 1);
  assert.equal(ctx.tools.registered[0].name, 'clash_proxy');
  assert.equal(ctx.injections.length, 1);
  assert.deepEqual(ctx.injections[0].deps, ['webServer', 'connection']);

  const registered = [];
  const uiCtx = fakeContext({
    get(service) {
      if (service === 'webServer') return { register(options) { registered.push(options); return () => {}; } };
      if (service === 'connection') return undefined;
      return undefined;
    },
  });
  ctx.injections[0].callback(uiCtx);

  assert.equal(registered.length, 1);
  assert.equal(registered[0].kind, 'prefix');
  assert.equal(registered[0].path, '/dsh-clash-proxy/api');
  assert.equal(typeof registered[0].handler, 'function');

  for (const disposer of ctx.disposers) await disposer();
  await new Promise((resolve) => setTimeout(resolve, 50));
  const files = await fs.readdir(paths.dataDir).catch(() => []);
  assert.ok(files.includes('profiles.yaml'), 'profile index is seeded on activation');
  delete process.env.DSH_HOME;
});

test('tool definition exposes the action surface and code-prefixed errors', async () => {
  const registered = [];
  const disposer = registerClashTool({ get: () => ({ register(definition) { registered.push(definition); return () => {}; } }) }, {
    status: async () => ({ running: true }),
  });
  assert.equal(typeof disposer, 'function');
  const definition = registered[0];
  assert.equal(definition.name, 'clash_proxy');
  assert.deepEqual(
    definition.parameters.properties.action.enum,
    ['status', 'start', 'stop', 'restart', 'reload_profile', 'refresh_subscription', 'list_profiles', 'select_profile', 'set_subscription', 'set_profile', 'test', 'diagnose'],
  );

  const value = await definition.execute({ action: 'status' });
  assert.deepEqual(value, { ok: true, data: { running: true } });
  await assert.rejects(definition.execute({ action: 'select_profile' }), (err) => err.code === 'E_CONFIG_VALUE' && err.message.startsWith('E_CONFIG_VALUE:'));
  await assert.rejects(definition.execute({ action: 'nope' }), (err) => err.name === 'ToolArgsError');

  const noTools = registerClashTool({ get: () => undefined }, {});
  assert.equal(noTools(), undefined);
});

test('bundle metadata keeps the client and patch entries aligned', async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(process.cwd(), 'package.json'), 'utf8'));
  assert.equal(pkg.exports['.'], './index.js');
  assert.equal(pkg.exports['./client'], './client/client.js');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.ok(pkg.files.includes('src'));
  const patch = await fs.readFile(path.join(process.cwd(), 'cordis.patch.yml'), 'utf8');
  assert.match(patch, /@local\/dsh-clash-proxy/);
});
