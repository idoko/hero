#!/usr/bin/env node

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');

function run(script, env, input = '') {
  return spawnSync(process.execPath, [path.join(root, 'hooks', script)], {
    env: { ...process.env, ...env },
    input,
    encoding: 'utf8',
  });
}

// Keep the base env clean so the default-dir checks are deterministic; each case
// sets HOME / XDG_CONFIG_HOME / CLAUDE_CONFIG_DIR explicitly.
delete process.env.CLAUDE_CONFIG_DIR;
delete process.env.XDG_CONFIG_HOME;
delete process.env.HERO_DEFAULT_PROFILE;

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hero-hooks-'));
const home = path.join(temp, 'home');
const pluginData = path.join(temp, 'plugin-data');
const xdg = path.join(temp, 'xdg');
fs.mkdirSync(home, { recursive: true });

// --- Codex-style SessionStart: seeds profiles, emits JSON with the guidance ---
// USERPROFILE alongside HOME: os.homedir() reads USERPROFILE on Windows, HOME on POSIX.
const codexEnv = {
  HOME: home,
  USERPROFILE: home,
  XDG_CONFIG_HOME: xdg,
  PLUGIN_DATA: pluginData,
  HERO_DEFAULT_PROFILE: 'thorough',
};
const codexState = path.join(pluginData, '.hero-active');

let result = run('hero-activate.js', codexEnv);
assert.equal(result.status, 0, result.stderr);
assert.equal(fs.readFileSync(codexState, 'utf8'), 'thorough');
let output = JSON.parse(result.stdout);
assert.equal(output.systemMessage, 'HERO:THOROUGH');
assert.match(output.hookSpecificOutput.additionalContext, /HERO — profile: thorough/);

// First run seeds the bundled starter profiles into the user config dir.
assert.ok(fs.existsSync(path.join(xdg, 'hero', 'profiles', 'concise.md')));
assert.ok(fs.existsSync(path.join(xdg, 'hero', 'profiles', 'thorough.md')));

// Switch profile via the tracker hook.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '@hero concise' }));
assert.equal(result.status, 0, result.stderr);
assert.equal(fs.readFileSync(codexState, 'utf8'), 'concise');
output = JSON.parse(result.stdout);
assert.equal(output.systemMessage, 'HERO:CONCISE');

// `/hero show <name>` surfaces the exact guidance text that profile injects.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero show concise' }));
assert.equal(result.status, 0, result.stderr);
output = JSON.parse(result.stdout);
assert.match(output.hookSpecificOutput.additionalContext, /HERO — profile: concise/);
assert.match(output.hookSpecificOutput.additionalContext, /short, clear explanation/);

// `/hero show` with no name shows the active profile (currently concise).
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero show' }));
assert.equal(result.status, 0, result.stderr);
output = JSON.parse(result.stdout);
assert.match(output.hookSpecificOutput.additionalContext, /HERO — profile: concise/);

// --- every-prompt reinforcement ---
// Off by default: a normal prompt produces no output.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: 'how do I reverse a list?' }));
assert.equal(result.status, 0, result.stderr);
assert.equal(result.stdout, '', 'normal prompt must be silent when every-prompt is off');

// Turn it on, persist it.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero every on' }));
assert.equal(result.status, 0, result.stderr);
assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /every-prompt reinforcement ON/);
assert.equal(JSON.parse(fs.readFileSync(path.join(xdg, 'hero', 'config.json'), 'utf8')).everyPrompt, true);

// Now a normal prompt re-injects the active profile's guidance.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: 'how do I reverse a list?' }));
assert.equal(result.status, 0, result.stderr);
assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /HERO — profile: concise/);

// Toggling the default profile must not wipe the everyPrompt flag (merge, not clobber).
run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero default thorough' }));
let cfg = JSON.parse(fs.readFileSync(path.join(xdg, 'hero', 'config.json'), 'utf8'));
assert.equal(cfg.everyPrompt, true);
assert.equal(cfg.defaultProfile, 'thorough');

// Reset default + turn every off so they don't bleed into later assertions.
run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero default concise' }));
run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: '/hero every off' }));
cfg = JSON.parse(fs.readFileSync(path.join(xdg, 'hero', 'config.json'), 'utf8'));
assert.equal(cfg.defaultProfile, 'concise', 'reset default preserved across the every toggle');
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: 'a plain question' }));
assert.equal(result.stdout, '', 'normal prompt silent again after every off');

// Deactivation phrase turns hero off and clears the flag.
result = run('hero-tracker.js', codexEnv, JSON.stringify({ prompt: 'normal mode' }));
assert.equal(result.status, 0, result.stderr);
assert.equal(fs.existsSync(codexState), false);
output = JSON.parse(result.stdout);
assert.equal(output.systemMessage, 'HERO:OFF');

// --- Claude-style SessionStart writes the flag at the default profile ---
const claudeEnv = { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: xdg };
result = run('hero-activate.js', claudeEnv);
assert.equal(result.status, 0, result.stderr);
assert.equal(
  fs.readFileSync(path.join(home, '.claude', '.hero-active'), 'utf8'),
  'concise',
);

// --- Seeding never overwrites a profile the user has edited ---
const conciseUserPath = path.join(xdg, 'hero', 'profiles', 'concise.md');
fs.writeFileSync(conciseUserPath, 'EDITED BY USER');
run('hero-activate.js', claudeEnv);
assert.equal(
  fs.readFileSync(conciseUserPath, 'utf8'),
  'EDITED BY USER',
  'seeding must not overwrite a user-edited profile',
);

// --- CLAUDE_CONFIG_DIR overrides ~/.claude for the flag file (issue #34) ---
const home2 = path.join(temp, 'home2');
fs.mkdirSync(home2, { recursive: true });
const customConfigDir = path.join(temp, 'custom-claude');
result = run('hero-activate.js', {
  HOME: home2,
  USERPROFILE: home2,
  XDG_CONFIG_HOME: path.join(temp, 'xdg2'),
  CLAUDE_CONFIG_DIR: customConfigDir,
  HERO_DEFAULT_PROFILE: 'thorough',
});
assert.equal(result.status, 0, result.stderr);
assert.equal(
  fs.readFileSync(path.join(customConfigDir, '.hero-active'), 'utf8'),
  'thorough',
);
assert.equal(
  fs.existsSync(path.join(home2, '.claude', '.hero-active')),
  false,
  'flag must not land in ~/.claude when CLAUDE_CONFIG_DIR is set',
);

fs.rmSync(temp, { recursive: true, force: true });
console.log('hook compatibility checks passed');
