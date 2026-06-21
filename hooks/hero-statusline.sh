#!/usr/bin/env bash
flag="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/.hero-active"
[ -f "$flag" ] || exit 0

profile=$(head -n1 "$flag" | tr -d '[:space:]')
[ -z "$profile" ] && exit 0

printf '\033[38;5;108m[HERO:%s]\033[0m' "$(printf '%s' "$profile" | tr '[:lower:]' '[:upper:]')"
