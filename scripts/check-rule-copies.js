#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8').replace(/\r\n/g, '\n').trim();
}

function stripFrontmatter(text) {
  return text.replace(/^---\n[\s\S]*?\n---\n*/, '').trim();
}

const agents = read('AGENTS.md');
const canonical = agents.replace(/\n\n\(Yes, this file also applies[\s\S]*?\)$/, '').trim();

// Compact copies: same body as AGENTS.md, host-specific frontmatter stripped.
const copies = [
  ['.cursor/rules/hero.mdc', stripFrontmatter],
  ['.windsurf/rules/hero.md', text => text.trim()],
  ['.clinerules/hero.md', text => text.trim()],
  ['.github/copilot-instructions.md', text => text.trim()],
  ['.kiro/steering/hero.md', stripFrontmatter],
];

let failed = false;

for (const [relPath, normalize] of copies) {
  const actual = normalize(read(relPath));
  if (actual !== canonical) {
    console.error(`${relPath} drifted from AGENTS.md`);
    failed = true;
  }
}

// profiles/concise.md is the runtime source of truth for the default profile and
// carries frontmatter, so it cannot be byte-compared. hero: canary, not full
// equality. Assert the load-bearing rules survive verbatim in both the default
// profile and AGENTS.md. Changing one trips this, the reminder to propagate it.
// Upgrade path: generate the copies from concise.md if this ever misses a drift.
const INVARIANTS = [
  'short, clear explanation',                                   // the headline behavior
  'Expand only when asked',                                     // the "unless asked for more" escape hatch
  'A requested explanation is not padding',                     // requested detail is never trimmed
  'Brevity governs how much you say',                           // the boundary clause
];

const concise = read('profiles/concise.md');
const sources = [['profiles/concise.md', concise], ['AGENTS.md', agents]];
for (const phrase of INVARIANTS) {
  for (const [label, text] of sources) {
    if (!text.includes(phrase)) {
      console.error(`${label} is missing rule invariant: "${phrase}"`);
      failed = true;
    }
  }
}

if (failed) {
  console.error('Update the copied rule text, AGENTS.md, or profiles/concise.md so the shared rules match.');
  process.exit(1);
}

console.log(`Rule copies match AGENTS.md; ${INVARIANTS.length} rule invariants present in profiles/concise.md and AGENTS.md.`);
