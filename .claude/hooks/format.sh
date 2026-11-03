#!/usr/bin/env bash
# Best-effort formatter after each edit. Never blocks Claude (always exit 0).
# Requires: jq, docker. Tooling runs inside the running `app` container
# (host PHP/Node are not used): Pint for PHP, Vite+ (Oxfmt, plus Oxlint --fix
# for TS) for front-end files. Paths are quoted throughout: the repo path
# contains a space.
input="$(cat)"
file="$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty' 2>/dev/null)"
{ [ -z "$file" ] || [ ! -f "$file" ]; } && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

case "$file" in
  "$PWD"/*) rel="${file#"$PWD"/}" ;;
  /*) exit 0 ;;                       # outside the project
  *) rel="$file" ;;
esac

# Hand-written docs, agent config and generated/vendor files are never reformatted.
case "$rel" in
  docs/*|prompts/*|.claude/*|.ai/*|*.md|boost.json|.mcp.json|composer.json|composer.lock|package-lock.json|vendor/*|node_modules/*|public/*|bootstrap/ssr/*)
    exit 0 ;;
esac

[ -n "$(docker compose ps -q --status running app 2>/dev/null)" ] || exit 0

case "$rel" in
  *.php)
    docker compose exec -T app ./vendor/bin/pint -- "$rel" >/dev/null 2>&1 ;;
  *.ts|*.tsx|*.js|*.jsx)
    docker compose exec -T app node_modules/.bin/vp fmt -- "$rel" >/dev/null 2>&1
    docker compose exec -T app node_modules/.bin/vp lint --fix -- "$rel" >/dev/null 2>&1 ;;
  *.css|*.json|*.yaml|*.yml)
    docker compose exec -T app node_modules/.bin/vp fmt -- "$rel" >/dev/null 2>&1 ;;
esac
exit 0
