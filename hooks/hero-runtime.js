const fs = require('fs');
const path = require('path');
const { getClaudeDir } = require('./hero-config');

const isCodex = Boolean(process.env.PLUGIN_DATA);
const statePath = isCodex
  ? path.join(process.env.PLUGIN_DATA, '.hero-active')
  : path.join(getClaudeDir(), '.hero-active');

function setProfile(profile) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, profile);
}

function clearProfile() {
  try { fs.unlinkSync(statePath); } catch (e) {}
}

// The profile active for this session (set by the activate/tracker hooks), or
// null if hero is off / never activated.
function readActiveProfile() {
  try {
    return fs.readFileSync(statePath, 'utf8').trim() || null;
  } catch (e) {
    return null;
  }
}

function writeHookOutput(event, profile, context = '') {
  if (!isCodex) {
    process.stdout.write(context);
    return;
  }
  const output = { systemMessage: `HERO:${String(profile).toUpperCase()}` };
  if (context) {
    output.hookSpecificOutput = {
      hookEventName: event,
      additionalContext: context,
    };
  }
  process.stdout.write(JSON.stringify(output));
}

module.exports = {
  statePath,
  isCodex,
  setProfile,
  clearProfile,
  readActiveProfile,
  writeHookOutput,
};
