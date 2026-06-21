#!/usr/bin/env node
// hero — UserPromptSubmit hook.
// Two jobs, in priority order:
//   1. Apply /hero commands inline (switch / on / off / list / show / default / every).
//   2. On a normal prompt, if every-prompt reinforcement is on, re-inject the
//      active profile's guidance so it can't drift over a long session.
// add/edit/remove are left to the /hero skill (they need conversational input).

const {
  getDefaultProfile,
  writeDefaultProfile,
  getEveryPrompt,
  writeEveryPrompt,
  listProfiles,
  parseHeroCommand,
  OFF,
} = require('./hero-config');
const { getGuidanceInstructions } = require('./hero-instructions');
const { clearProfile, setProfile, readActiveProfile, writeHookOutput } = require('./hero-runtime');

function emit(profile, context) {
  writeHookOutput('UserPromptSubmit', profile, context);
}

function handleCommand(args) {
  const parsed = parseHeroCommand(args, getDefaultProfile());

  switch (parsed.type) {
    case 'set':
      if (parsed.profile === OFF) {
        clearProfile();
        return emit(OFF, 'HERO OFF');
      }
      setProfile(parsed.profile);
      return emit(parsed.profile, 'HERO — profile: ' + parsed.profile);

    case 'set-default': {
      const written = writeDefaultProfile(parsed.profile);
      setProfile(written);
      return emit(written, 'HERO default profile set to ' + written);
    }

    case 'set-every': {
      const on = writeEveryPrompt(parsed.value);
      return emit(readActiveProfile() || getDefaultProfile(),
        'HERO every-prompt reinforcement ' + (on ? 'ON — the active profile is now re-sent on every prompt' : 'OFF — profile injected at session start only'));
    }

    case 'every-status':
      return emit(readActiveProfile() || getDefaultProfile(),
        'HERO every-prompt reinforcement is ' + (getEveryPrompt() ? 'ON' : 'OFF'));

    case 'list':
    case 'status': {
      const active = readActiveProfile() || getDefaultProfile();
      return emit(active,
        'HERO — active: ' + active + ' | default: ' + getDefaultProfile() +
        ' | every-prompt: ' + (getEveryPrompt() ? 'on' : 'off') +
        ' | available: ' + (listProfiles().join(', ') || '(none)'));
    }

    case 'show': {
      const name = parsed.name || readActiveProfile() || getDefaultProfile();
      const guidance = getGuidanceInstructions(name);
      if (guidance) {
        return emit(name,
          'HERO — showing the guidance injected by profile "' + name + '":\n\n' + guidance +
          '\n\n(Display this profile text to the user.)');
      }
      return emit(getDefaultProfile(),
        "HERO — unknown profile '" + name + "'. Available: " + (listProfiles().join(', ') || '(none)'));
    }

    case 'invalid':
      return emit(getDefaultProfile(),
        "HERO — unknown profile '" + parsed.name + "'. Available: " + (listProfiles().join(', ') || '(none)'));

    // 'manage' (add/edit/remove/help): left to the /hero skill — emit nothing.
  }
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  try {
    // Strip UTF-8 BOM some shells prepend when piping (breaks JSON.parse)
    const data = JSON.parse(input.replace(/^﻿/, ''));
    const prompt = (data.prompt || '').trim();
    const lower = prompt.toLowerCase();

    // 1. Deactivation phrases win outright.
    if (/\b(stop hero|normal mode)\b/i.test(lower)) {
      clearProfile();
      return emit(OFF, 'HERO OFF');
    }

    // 2. /hero, @hero, $hero, and the namespaced /hero:hero form.
    const match = lower.match(/^[/@$]hero(?::hero)?\b\s*(.*)$/);
    if (match) {
      return handleCommand(match[1]);
    }

    // 3. Normal prompt: reinforce the active profile if every-prompt is enabled.
    const active = readActiveProfile();
    if (active && active !== OFF && getEveryPrompt()) {
      const guidance = getGuidanceInstructions(active);
      if (guidance) emit(active, guidance);
    }
  } catch (e) {
    // Silent fail
  }
});
