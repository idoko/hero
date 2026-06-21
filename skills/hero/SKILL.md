---
name: hero
description: >
  Manage hero guidance profiles — the named rule sets that steer how the agent
  responds, injected into every session. Use when the user runs /hero, or says
  "add/edit/remove a profile", "manage my guidance", "change how you respond",
  "create a guidance profile", "switch profile", or "set my default profile".
license: MIT
---

# Hero

Hero injects a named **guidance profile** into the system prompt every session.
A profile is a Markdown file of rules that govern *how* you respond (length,
tone, depth) — not what the user is building. The default profile is `concise`.

This skill manages those profiles. The fast switches (`/hero <profile>`,
`/hero on`, `/hero off`, `/hero list`, `/hero show [name]`, `/hero every on|off`,
`/hero default <name>`) are applied by a hook before you run — for those, just
confirm what is now active (or, for `show`, present the guidance text the hook
surfaced). This skill is for the operations that need you: **add**, **edit**, and
**remove**.

`/hero every on` makes the active profile re-inject on every prompt (stronger
adherence on long sessions) instead of only at session start.

## Where profiles live

- User profiles: `~/.config/hero/profiles/<name>.md` (Windows: `%APPDATA%\hero\profiles\`,
  or `$XDG_CONFIG_HOME/hero/profiles/` when set). These are the source of truth and
  override bundled starters. Edit these.
- Bundled starters: the plugin's `profiles/` dir (`concise`, `thorough`), seeded
  into the user dir on first run. Don't edit these; edit the user copy.
- Default profile + active state: `~/.config/hero/config.json` →
  `{ "defaultProfile": "<name>" }`. The current session's active profile is in
  the `.hero-active` flag file.

The injected text is the file body (any YAML frontmatter is stripped). Lead with
a short imperative; keep rules tight — every profile is read on every prompt.

## Add a profile

1. Get a name (kebab-case) and the rules. If the user didn't give rules, ask one
   short question: "What should this profile make me do differently?"
2. Write `~/.config/hero/profiles/<name>.md` — a short title, then the rules as
   imperative bullets. Match the shape of `concise.md`.
3. Offer to switch: tell the user to run `/hero <name>`, or set it as the default
   with `/hero default <name>`.

## Edit a profile

Read the user copy at `~/.config/hero/profiles/<name>.md` (if it only exists as a
bundled starter, copy it into the user dir first, then edit there). Apply the
change, keep it tight.

## Remove a profile

Delete `~/.config/hero/profiles/<name>.md`. The bundled starter (if any) remains
as a fallback. Don't remove the profile that is currently the default without
flagging it.

## Notes

- Names are case-insensitive; `off` is reserved (it disables injection, not a profile).
- Hero governs how you respond. "stop hero" / "normal mode" disables it for the session.
- A profile persists until changed or session end; the default reactivates next session.
