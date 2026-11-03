#!/usr/bin/env bash
# Best-effort formatter after each edit. Never blocks Claude (always exit 0).
# Requires: jq. PHP formatting runs inside the `app` container if it is up.
input="$(cat)"
file="$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty' 2>/dev/null)"
[ -z "$file" ] || [ ! -f "$file" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
rel="${file#"$PWD"/}"

case "$file" in
  *.php)
    if docker compose ps --status running app >/dev/null 2>&1; then
      docker compose exec -T app ./vendor/bin/pint "$rel" >/dev/null 2>&1
    elif [ -x ./vendor/bin/pint ]; then
      ./vendor/bin/pint "$rel" >/dev/null 2>&1
    fi ;;
  *.ts|*.tsx|*.js|*.jsx|*.css|*.json)
    [ -x ./node_modules/.bin/prettier ] && ./node_modules/.bin/prettier --write "$rel" >/dev/null 2>&1
    case "$file" in *.ts|*.tsx) [ -x ./node_modules/.bin/eslint ] && ./node_modules/.bin/eslint --fix "$rel" >/dev/null 2>&1 ;; esac ;;
esac
exit 0
