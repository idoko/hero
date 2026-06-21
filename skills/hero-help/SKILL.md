---
name: hero-help
description: >
  Quick-reference card for hero commands, profiles, and configuration.
  One-shot display, not a persistent mode. Trigger: /hero-help,
  "hero help", "what hero commands", "how do I use hero".
---

# Hero Help

Display this reference card when invoked. One-shot — do NOT change the profile,
write flag files, or persist anything.

## What hero does

Injects a named **guidance profile** (a small rule set for *how* you respond)
into every session. Default profile: `concise`. Switch any time.

## Commands

| Command | What it does |
|---------|--------------|
| `/hero` | Report the active profile and list the available ones. |
| `/hero <profile>` | Switch the active profile for this session (e.g. `/hero thorough`). |
| `/hero list` | List available profiles. |
| `/hero show [name]` | Show the exact guidance text a profile injects (no name = the active one). |
| `/hero on` / `/hero off` | Enable / disable injection for this session. |
| `/hero every on` / `/hero every off` | Re-inject the active profile on every prompt (stronger), vs. session start only. |
| `/hero default <profile>` | Set the profile that activates every session. |
| `/hero add [name]` | Create a new profile (uses the `hero` skill). |
| `/hero edit <name>` | Change an existing profile's rules. |
| `/hero remove <name>` | Delete a profile. |

Codex uses `@hero`; Claude Code, OpenCode, and Gemini use the slash form.

## Bundled profiles

| Profile | What it does |
|---------|--------------|
| **concise** | Short, clear answers; expand only when asked. Default. |
| **thorough** | Explain the reasoning, alternatives, and trade-offs. |

Add your own with `/hero add` or by dropping a `<name>.md` file in the profiles dir.

## Deactivate

Say "stop hero" or "normal mode". Resume with `/hero` or `/hero on`.

## Configure the default

**Environment variable** (highest priority):
```bash
export HERO_DEFAULT_PROFILE=thorough
```

**Config file** (`~/.config/hero/config.json`, Windows: `%APPDATA%\hero\config.json`):
```json
{ "defaultProfile": "thorough" }
```

Set `"off"` to disable auto-activation; turn it on manually with `/hero`.
Resolution: env var > config file > `concise`.

Every-prompt reinforcement persists too: `{ "everyPrompt": true }` in the same
config file, or `HERO_EVERY_PROMPT=1`. By default the profile is injected once
at session start (and on compaction); turning this on re-sends it every prompt.

Profiles live in `~/.config/hero/profiles/*.md` — edit them directly or via `/hero edit`.
