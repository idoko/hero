<h1 align="center">Hero</h1>

<p align="center">
  <em>Guidance profiles for your AI agent. Short, clear answers by default — your rules, your way.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/works%20with-many%20agents-111111?style=flat-square" alt="Works with many agents">
  <img src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" alt="MIT license">
</p>

---

Hero injects a named **guidance profile** into your agent every session — a small
set of rules that steer *how* it responds (length, tone, depth). The default
profile, `concise`, makes the agent answer with a short, clear explanation and
expand only when you ask. Switch profiles, set a default, or write your own.

Hero is a rebrand and generalization of the [ponytail](https://github.com/DietrichGebert/ponytail)
plugin: it keeps ponytail's session-injection engine and makes the content yours.

## How it works

1. On session start, a hook reads your default profile and injects its rules as hidden context.
2. `/hero <profile>` switches the active profile for the session; a statusline badge shows it (`[HERO:CONCISE]`).
3. Profiles are plain Markdown files you own. Edit them, or use `/hero add` / `/hero edit`.

Profiles live in `~/.config/hero/profiles/*.md` (Windows: `%APPDATA%\hero\profiles\`).
Three starters ship and are seeded there on first run:

| Profile | What it does |
|---------|--------------|
| **concise** | Short, clear answers; lead with the answer; expand only when asked. Default. |
| **thorough** | Explain the reasoning, alternatives, and trade-offs. |
| **ponytail** | The original [ponytail](https://github.com/DietrichGebert/ponytail) persona — the laziest senior dev in the room: YAGNI, stdlib over dependencies, the best code is the code you never wrote. |

## Commands

| Command | What it does |
|---------|--------------|
| `/hero` | Report the active profile and list available ones. |
| `/hero <profile>` | Switch the active profile for this session. |
| `/hero list` | List available profiles. |
| `/hero show [name]` | Show the exact guidance text a profile injects (no name = the active one). |
| `/hero on` / `/hero off` | Enable / disable injection for this session. |
| `/hero every on` / `/hero every off` | Re-inject the active profile on every prompt vs. session start only. |
| `/hero default <profile>` | Set the profile that activates every session. |
| `/hero add [name]` / `/hero edit <name>` / `/hero remove <name>` | Manage profiles (via the `hero` skill). |

Say "stop hero" or "normal mode" to turn it off. Codex uses `@hero`.

## Install

### Claude Code

```
/plugin marketplace add idoko/hero
/plugin install hero@hero
```

### Codex

```bash
codex plugin marketplace add idoko/hero
codex
```

Open `/plugins`, install Hero, then open `/hooks` and trust its two lifecycle hooks.

### OpenCode

Run OpenCode from a checkout of this repo and add to `opencode.json`:

```json
{ "plugin": ["./.opencode/plugins/hero.mjs"] }
```

### Gemini CLI / pi

```bash
gemini extensions install https://github.com/idoko/hero
pi install git:github.com/idoko/hero
```

### Instruction-only hosts

Cursor, Windsurf, Cline, Copilot, Kiro, Antigravity can't run hooks, so they get
the default `concise` guidance as a static rule file. Copy the matching file:
[`.cursor/rules/`](.cursor/rules/), [`.windsurf/rules/`](.windsurf/rules/),
[`.clinerules/`](.clinerules/), [`.github/copilot-instructions.md`](.github/copilot-instructions.md),
[`AGENTS.md`](AGENTS.md), [`.kiro/steering/`](.kiro/steering/). Profile switching
needs a hook-capable host (Claude Code, Codex, OpenCode, pi).

Which files map to which agent: [Agent portability](docs/agent-portability.md).

## Configure the default

Resolution order: `HERO_DEFAULT_PROFILE` env var > `~/.config/hero/config.json` > `concise`.

```bash
export HERO_DEFAULT_PROFILE=thorough
```

```json
{ "defaultProfile": "thorough" }
```

Set `"off"` to disable auto-activation; turn it on with `/hero`.

By default the profile is injected once at session start (and on compaction).
For stronger adherence on long sessions, turn on every-prompt reinforcement with
`/hero every on` (persisted as `{ "everyPrompt": true }`, or `HERO_EVERY_PROMPT=1`).

## Development

When changing the default guidance, keep the instruction-only copies aligned with `AGENTS.md`:

```bash
npm test   # alignment check + hook/adapter test suites
```

## License

[MIT](LICENSE).
