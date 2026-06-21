// hero — OpenCode plugin.
//
// Injects the active guidance profile into every chat's system prompt, and
// persists /hero switches. Reuses the shared guidance builder so Claude Code,
// Codex, pi, and OpenCode all read one source of truth.
//
// OpenCode loads this as a server plugin — add it to your opencode.json:
//   { "plugin": ["./.opencode/plugins/hero.mjs"] }

import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';

// The shared builder is CommonJS; bridge to it from this ES module.
const require = createRequire(import.meta.url);
const { getGuidanceInstructions } = require('../../hooks/hero-instructions');
const { getDefaultProfile, normalizeProfile, parseHeroCommand, writeDefaultProfile, OFF } = require('../../hooks/hero-config');

// OpenCode has no flag-file convention of its own; keep state beside its config.
const statePath = path.join(
  process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'),
  'opencode',
  '.hero-active',
);

function readProfile() {
  try {
    const raw = fs.readFileSync(statePath, 'utf8').trim();
    if (raw === OFF) return OFF;
    return normalizeProfile(raw) || getDefaultProfile();
  } catch (e) {
    return getDefaultProfile();
  }
}

function writeProfile(profile) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, profile);
}

export default async ({ client } = {}) => {
  const log = (level, message) => {
    try { client && client.app && client.app.log({ body: { service: 'hero', level, message } }); } catch (e) {}
  };

  return {
    // Append the active profile's guidance to the system prompt every turn.
    'experimental.chat.system.transform': async (_input, output) => {
      const profile = readProfile();
      if (profile === OFF) return;
      const guidance = getGuidanceInstructions(profile);
      if (guidance) output.system.push(guidance);
    },

    // Persist `/hero <profile>` so the next turn's injection follows it.
    // hero: applies from the next message, not the current one — the transform
    // reads the flag the command writes. Good enough; switch to a synchronous
    // store if same-turn switching ever matters.
    'command.execute.before': async (input) => {
      if (!input || input.command !== 'hero') return;
      const parsed = parseHeroCommand(input.arguments || '', getDefaultProfile());
      if (parsed.type === 'set') {
        writeProfile(parsed.profile);
        log('info', 'hero ' + parsed.profile);
      } else if (parsed.type === 'set-default') {
        writeDefaultProfile(parsed.profile);
        writeProfile(parsed.profile);
        log('info', 'hero default ' + parsed.profile);
      }
    },
  };
};
