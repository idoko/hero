# Agent Portability

Hero is an agent-portable plugin. The skills in `skills/` and the profiles in
`profiles/` hold the behavior; host-specific files are adapters that load it in a
given agent. Hook-capable hosts switch profiles dynamically; instruction-only
hosts get the default `concise` guidance as a static rule file.

## Supported Adapters

| Host | Files | Notes |
|------|-------|-------|
| Claude Code | `.claude-plugin/`, `commands/`, `hooks/` | Full plugin: session activation, profile tracking, `/hero` command, statusline. |
| Codex | `.codex-plugin/plugin.json`, `hooks/hooks.json`, `hooks/`, `skills/` | Plugin with the same skills plus lifecycle hooks for activation and profile tracking. |
| OpenCode | `.opencode/plugins/hero.mjs`, `.opencode/command/`, `hooks/`, `skills/` | Server plugin injects the active profile each turn via `experimental.chat.system.transform` and persists `/hero` switches; reuses the shared guidance builder. |
| pi | `pi-extension/`, `skills/`, `hooks/` | Package extension: injects the active profile each turn and registers the `/hero` command. |
| Gemini CLI | `gemini-extension.json`, `AGENTS.md`, `commands/`, `skills/` | Manifest points `contextFileName` at `AGENTS.md` for always-on rules, and reuses `commands/*.toml` and `skills/`. |
| Cursor | `.cursor/rules/hero.mdc` | Always-on project rule. Instruction-tier. |
| Windsurf | `.windsurf/rules/hero.md` | Project rule. Instruction-tier. |
| Cline | `.clinerules/hero.md` | Project rule. Instruction-tier. |
| GitHub Copilot | `.github/copilot-instructions.md` | Repository instruction file. Instruction-tier. |
| GitHub Copilot CLI | `AGENTS.md`, `.github/copilot-instructions.md`, `~/.copilot/copilot-instructions.md` | Reads custom instructions per-project or globally. Instruction-tier (no `/hero` switching or hooks). |
| Antigravity | `AGENTS.md` | Reads `AGENTS.md` at the repo root as always-on rules; `.agents/rules/` also works. Instruction-tier. |
| VS Code + Codex extension | `AGENTS.md` | Reads `AGENTS.md` (repo root, or `~/.codex/AGENTS.md` globally). Instruction-tier; the full Codex plugin row above adds `/hero` and hooks. |
| Kiro | `.kiro/steering/hero.md` | Steering rule; copy globally or into a project. |
| Generic agents | `AGENTS.md` or `skills/*/SKILL.md` | Copy the compact rule file or load the skill files directly. |

## Adapter Rule

Keep adapters thin. When a host supports skills or hooks, point it at the
existing `skills/`, `hooks/`, and `profiles/` files. When a host only supports
project instructions, keep its copied rule text aligned with `AGENTS.md`
(`node scripts/check-rule-copies.js`).

## Portable Behavior

- `profiles/concise.md`: default guidance — short, clear answers, expand on request
- `profiles/thorough.md`: depth-first guidance — reasoning, alternatives, trade-offs
- `skills/hero/SKILL.md`: manage profiles (add / edit / remove / switch)
- `skills/hero-help/SKILL.md`: quick reference
- `AGENTS.md`: compact always-on instruction set for hosts without hook support (mirrors the default profile)
