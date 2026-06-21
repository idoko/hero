#!/usr/bin/env node
// Smoke test for the OpenCode adapter: the plugin's hooks behave against the
// real (structural) OpenCode hook shapes. No live OpenCode needed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

// Point the plugin's state flag at a temp config home BEFORE it loads — the
// plugin resolves its state path once at load (as under a real OpenCode process,
// where XDG_CONFIG_HOME is already set). The dynamic import below runs after
// this assignment, so the ordering holds.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hero-opencode-'));
process.env.XDG_CONFIG_HOME = tmp;
delete process.env.HERO_DEFAULT_PROFILE;
const statePath = path.join(tmp, 'opencode', '.hero-active');

let loadPlugin;
test.before(async () => {
  const url = pathToFileURL(path.join(__dirname, '..', '.opencode', 'plugins', 'hero.mjs'));
  loadPlugin = (await import(url)).default;
});

function transform(hooks) {
  const output = { system: [] };
  return hooks['experimental.chat.system.transform']({ model: {} }, output).then(() => output.system);
}

test('system.transform injects the default profile (concise)', async () => {
  try { fs.unlinkSync(statePath); } catch (e) {}
  const hooks = await loadPlugin({});
  const system = await transform(hooks);
  assert.equal(system.length, 1);
  assert.match(system[0], /HERO — profile: concise/);
  assert.match(system[0], /short, clear explanation/);
});

test('command.execute.before persists /hero thorough, transform follows it', async () => {
  const hooks = await loadPlugin({});
  await hooks['command.execute.before']({ command: 'hero', arguments: 'thorough', sessionID: 's' });
  assert.equal(fs.readFileSync(statePath, 'utf8'), 'thorough');
  const system = await transform(hooks);
  assert.match(system[0], /HERO — profile: thorough/);
});

test('/hero off persists off and transform injects nothing', async () => {
  const hooks = await loadPlugin({});
  await hooks['command.execute.before']({ command: 'hero', arguments: 'off', sessionID: 's' });
  assert.equal(fs.readFileSync(statePath, 'utf8'), 'off');
  const system = await transform(hooks);
  assert.deepEqual(system, []);
});

test('unrelated commands do not touch the flag', async () => {
  try { fs.unlinkSync(statePath); } catch (e) {}
  const hooks = await loadPlugin({});
  await hooks['command.execute.before']({ command: 'commit', arguments: 'x', sessionID: 's' });
  assert.equal(fs.existsSync(statePath), false);
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
