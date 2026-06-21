---
description: Manage hero guidance profiles (switch, list, add, edit, on/off)
---

Hero argument: $ARGUMENTS

Hero injects a named guidance profile into the system prompt each turn. The plugin already applied simple switches (`/hero <profile>`, `/hero on`, `/hero off`). For `show [name]`, display the contents of `~/.config/hero/profiles/<name>.md` (no name = the active profile) — that is the exact text hero injects. For `add`/`edit`/`remove`, manage the profile files under `~/.config/hero/profiles/` (each `<name>.md` is the guidance injected for that profile): gather the rules, write the file, then offer to switch to it. With no argument, report the active profile and list the available ones.
