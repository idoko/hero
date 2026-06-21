#!/usr/bin/env node
// hero — Claude Code SessionStart activation hook
//
// Runs on every session start:
//   1. Seeds bundled starter profiles into the user config dir on first run
//   2. Writes flag file at ~/.claude/.hero-active (statusline reads this)
//   3. Emits the active profile's guidance as hidden SessionStart context
//   4. Detects missing statusline config and emits a setup nudge

const fs = require('fs');
const path = require('path');
const { getDefaultProfile, getClaudeDir, seedProfilesIfEmpty, OFF } = require('./hero-config');
const { getGuidanceInstructions } = require('./hero-instructions');
const {
  clearProfile,
  isCodex,
  setProfile,
  writeHookOutput,
} = require('./hero-runtime');

const claudeDir = getClaudeDir();
const settingsPath = path.join(claudeDir, 'settings.json');

// Make sure the user owns a copy of the starter profiles they can edit.
try { seedProfilesIfEmpty(); } catch (e) { /* best-effort */ }

const profile = getDefaultProfile();

// "off" — skip activation entirely, don't write flag or emit guidance
if (profile === OFF) {
  clearProfile();
  writeHookOutput('SessionStart', OFF, isCodex ? '' : 'OK');
  process.exit(0);
}

// 1. Write flag file (statusline + this session's active profile)
try {
  setProfile(profile);
} catch (e) {
  // Silent fail -- flag is best-effort, don't block the hook
}

// 2. Emit the active profile's guidance.
let output = getGuidanceInstructions(profile);

// 3. Detect missing statusline config — nudge Claude to help set it up
if (!isCodex) try {
  let hasStatusline = false;
  if (fs.existsSync(settingsPath)) {
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    if (settings.statusLine) {
      hasStatusline = true;
    }
  }

  if (!hasStatusline) {
    const isWindows = process.platform === 'win32';
    const scriptName = isWindows ? 'hero-statusline.ps1' : 'hero-statusline.sh';
    const scriptPath = path.join(__dirname, scriptName);
    const command = isWindows
      ? `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`
      : `bash "${scriptPath}"`;
    const statusLineSnippet =
      '"statusLine": { "type": "command", "command": ' + JSON.stringify(command) + ' }';
    output += "\n\n" +
      "STATUSLINE SETUP NEEDED: The hero plugin includes a statusline badge showing the active " +
      "profile (e.g. [HERO:CONCISE]). It is not configured yet. " +
      "To enable, add this to ~/.claude/settings.json: " +
      statusLineSnippet + " " +
      "Proactively offer to set this up for the user on first interaction.";
  }
} catch (e) {
  // Silent fail — don't block session start over statusline detection
}

writeHookOutput('SessionStart', profile, output);
