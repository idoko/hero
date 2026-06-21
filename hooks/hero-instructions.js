#!/usr/bin/env node
// Shared hero guidance builder for Claude/Codex hooks, the OpenCode plugin, and
// the pi extension. Loads a named profile and returns the text to inject.

const fs = require('fs');
const { OFF, DEFAULT_PROFILE, resolveProfilePath } = require('./hero-config');

function stripFrontmatter(text) {
  return String(text || '').replace(/^---[\s\S]*?---\s*/, '');
}

function getFallbackInstructions() {
  return 'HERO — profile: ' + DEFAULT_PROFILE + '\n\n' +
    'Answer with a short, clear explanation. Lead with the answer, then stop. ' +
    'Default to a sentence or two; skip preamble and recaps. Expand only when asked ' +
    '("more", "explain", "why", "in detail"). Prefer code the user can run over prose. ' +
    'Go long without being asked only when brevity would be wrong (destructive actions, ' +
    'security or money trade-offs, or a requested write-up). Brevity governs how much you ' +
    'say, not whether you are correct or complete.';
}

function getGuidanceInstructions(profileName) {
  const name = String(profileName || '').trim().toLowerCase();
  if (!name || name === OFF) return '';

  const profilePath = resolveProfilePath(name);
  if (!profilePath) {
    // Unknown profile name — fall back to the built-in concise guidance.
    return getFallbackInstructions();
  }

  try {
    return 'HERO — profile: ' + name + '\n\n' + stripFrontmatter(fs.readFileSync(profilePath, 'utf8')).trim();
  } catch (e) {
    return getFallbackInstructions();
  }
}

module.exports = {
  stripFrontmatter,
  getFallbackInstructions,
  getGuidanceInstructions,
};
