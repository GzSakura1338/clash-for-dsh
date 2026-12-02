import assert from 'node:assert/strict';
import test from 'node:test';

import { registerClashTool } from '../src/host/tool.js';

const DOCUMENTED = [
  'diagnose',
  'list_profiles',
  'refresh_subscription',
  'reload_profile',
  'restart',
  'select_profile',
  'set_profile',
  'set_subscription',
  'start',
  'status',
  'stop',
  'test',
];

function captureTool() {
  const tools = { registered: [], register(definition) { this.registered.push(definition); return { dispose() {} }; } };
  registerClashTool({ tools });
  assert.equal(tools.registered.length, 1, 'exactly one tool is registered');
  return tools.registered[0];
}

test('the tool enum matches the documented action list', () => {
  const tool = captureTool();
  const actions = tool.parameters.properties.action.enum.slice().sort();
  assert.deepEqual(actions, DOCUMENTED);
});

test('the tool declares its output schema and renderer', () => {
  const tool = captureTool();
  assert.equal(typeof tool.output.render, 'function');
  assert.equal(tool.output.schema.type, 'object');
  assert.deepEqual(Object.keys(tool.parameters.properties).sort(), ['action', 'group', 'lines', 'name', 'node', 'path', 'uid', 'url']);
  assert.equal(tool.parameters.required.includes('action'), true);
});

test('an unknown action is rejected before the service is touched', async () => {
  const tool = captureTool();
  const calls = [];
  await assert.rejects(
    tool.execute({ action: 'explode' }, { service: { status: () => calls.push('status') } }),
    (err) => err.name === 'ToolArgsError',
  );
  assert.deepEqual(calls, []);
});
