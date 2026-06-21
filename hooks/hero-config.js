#!/usr/bin/env node
// hero — shared configuration resolver
//
// Profiles are named guidance files the user owns. Bundled starters live in
// the repo's profiles/ dir and are seeded into the user config dir on first run.
//
// Resolution order for the default profile:
//   1. HERO_DEFAULT_PROFILE environment variable
//   2. Config file defaultProfile field:
//      - $XDG_CONFIG_HOME/hero/config.json (any platform, if set)
//      - ~/.config/hero/config.json (macOS / Linux fallback)
//      - %APPDATA%\hero\config.json (Windows fallback)
//   3. 'concise'
//
// "off" is a sentinel value (not a profile): it disables injection.

const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_PROFILE = 'concise';
const OFF = 'off';
// Subcommands the tracker/manager handle specially — never treated as profile names.
const RESERVED = new Set(['on', 'off', 'list', 'status', 'default', 'show', 'every', 'add', 'edit', 'remove', 'help']);

function truthy(value) {
  return /^(1|true|on|yes)$/i.test(String(value || '').trim());
}

const BUNDLED_PROFILES_DIR = path.join(__dirname, '..', 'profiles');

function getConfigDir() {
  if (process.env.XDG_CONFIG_HOME) {
    return path.join(process.env.XDG_CONFIG_HOME, 'hero');
  }
  if (process.platform === 'win32') {
    return path.join(
      process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
      'hero'
    );
  }
  return path.join(os.homedir(), '.config', 'hero');
}

function getConfigPath() {
  return path.join(getConfigDir(), 'config.json');
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(getConfigPath(), 'utf8')) || {};
  } catch (e) {
    return {};
  }
}

// Merge a patch into config.json so independent settings don't clobber each other.
function writeConfig(patch) {
  const configPath = getConfigPath();
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  const merged = { ...readConfig(), ...patch };
  fs.writeFileSync(configPath, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function getProfilesDir() {
  return path.join(getConfigDir(), 'profiles');
}

function getClaudeDir() {
  // hero: CLAUDE_CONFIG_DIR overrides ~/.claude, matching Claude Code.
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

function profileNamesIn(dir) {
  try {
    return fs.readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => f.slice(0, -3).toLowerCase());
  } catch (e) {
    return [];
  }
}

// Available profiles = user config dir ∪ bundled starters.
function listProfiles() {
  const names = new Set([...profileNamesIn(BUNDLED_PROFILES_DIR), ...profileNamesIn(getProfilesDir())]);
  return [...names].sort();
}

function normalizeProfile(name) {
  if (typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === OFF) return OFF;
  return listProfiles().includes(normalized) ? normalized : null;
}

// User config dir wins over bundled, so hand-edits and /hero edit take effect.
function resolveProfilePath(name) {
  const normalized = String(name || '').trim().toLowerCase();
  if (!normalized || normalized === OFF) return null;
  const userPath = path.join(getProfilesDir(), normalized + '.md');
  if (fs.existsSync(userPath)) return userPath;
  const bundledPath = path.join(BUNDLED_PROFILES_DIR, normalized + '.md');
  if (fs.existsSync(bundledPath)) return bundledPath;
  return null;
}

function getDefaultProfile() {
  // 1. Environment variable (highest priority)
  const envProfile = normalizeProfile(process.env.HERO_DEFAULT_PROFILE);
  if (envProfile) return envProfile;

  // 2. Config file
  const configured = normalizeProfile(readConfig().defaultProfile);
  if (configured) return configured;

  // 3. Default
  return DEFAULT_PROFILE;
}

function writeDefaultProfile(name) {
  const normalized = normalizeProfile(name);
  if (!normalized) return null;
  writeConfig({ defaultProfile: normalized });
  return normalized;
}

// "Every-prompt" reinforcement: re-inject the active profile on every prompt,
// not just at session start. Env HERO_EVERY_PROMPT overrides the config file.
function getEveryPrompt() {
  if (process.env.HERO_EVERY_PROMPT !== undefined) return truthy(process.env.HERO_EVERY_PROMPT);
  return readConfig().everyPrompt === true;
}

function writeEveryPrompt(value) {
  const on = Boolean(value);
  writeConfig({ everyPrompt: on });
  return on;
}

// Copy bundled starter profiles into the user config dir, but only on a fresh
// install (empty/missing dir). Never overwrites a profile the user has edited.
function seedProfilesIfEmpty() {
  const dir = getProfilesDir();
  if (profileNamesIn(dir).length > 0) return false;
  let starters = [];
  try {
    starters = fs.readdirSync(BUNDLED_PROFILES_DIR).filter((f) => f.endsWith('.md'));
  } catch (e) {
    return false;
  }
  if (starters.length === 0) return false;
  fs.mkdirSync(dir, { recursive: true });
  for (const file of starters) {
    const dest = path.join(dir, file);
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(path.join(BUNDLED_PROFILES_DIR, file), dest);
    }
  }
  return true;
}

// Parse a `/hero <args>` invocation into an action. Shared by the tracker hook,
// the OpenCode plugin, and the pi extension so they stay consistent.
function parseHeroCommand(text, defaultProfile = DEFAULT_PROFILE) {
  const fallback = normalizeProfile(defaultProfile) || DEFAULT_PROFILE;
  const tokens = String(text || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (tokens.length === 0) return { type: 'status' };

  const [primary, secondary] = tokens;

  if (primary === 'status' || primary === 'list') return { type: primary };
  if (primary === 'show') return { type: 'show', name: secondary || '' };
  if (primary === 'every') {
    if (secondary === 'on') return { type: 'set-every', value: true };
    if (secondary === 'off') return { type: 'set-every', value: false };
    return { type: 'every-status' };
  }
  if (primary === 'off') return { type: 'set', profile: OFF };
  if (primary === 'on') return { type: 'set', profile: fallback === OFF ? DEFAULT_PROFILE : fallback };
  if (primary === 'default') {
    const profile = normalizeProfile(secondary);
    return profile && profile !== OFF
      ? { type: 'set-default', profile }
      : { type: 'invalid', reason: 'unknown-profile', name: secondary || '' };
  }
  if (primary === 'add' || primary === 'edit' || primary === 'remove' || primary === 'help') {
    return { type: 'manage', action: primary, name: secondary || '' };
  }

  const profile = normalizeProfile(primary);
  return profile ? { type: 'set', profile } : { type: 'invalid', reason: 'unknown-profile', name: primary };
}

module.exports = {
  DEFAULT_PROFILE,
  OFF,
  RESERVED,
  BUNDLED_PROFILES_DIR,
  getConfigDir,
  getConfigPath,
  getProfilesDir,
  getClaudeDir,
  listProfiles,
  normalizeProfile,
  resolveProfilePath,
  getDefaultProfile,
  writeDefaultProfile,
  getEveryPrompt,
  writeEveryPrompt,
  seedProfilesIfEmpty,
  parseHeroCommand,
};
