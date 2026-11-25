#!/usr/bin/env bash
# Shared helpers for the AMORIS deploy scripts (P10a). Sourced, not run.
set -euo pipefail

ROOT="${AMORIS_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
cd "$ROOT"

ENV_FILE="${AMORIS_ENV_FILE:-.env.production}"
COMPOSE_FILE="docker-compose.prod.yml"
STATE_DIR="$ROOT/.deploy"
# a setting whose value still holds a <…> placeholder from .env.production.example (comments are
# ignored; tests/Feature/Ops/DeployScriptsTest.php checks it catches every placeholder there)
PLACEHOLDER_RE='^[A-Za-z_][A-Za-z0-9_]*=.*<[^<>]+>'

say()  { printf '\033[1;33m▸ %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

dc() { AMORIS_ENV_FILE="$ENV_FILE" docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"; }

env_value() { # env_value KEY → value from the env file (last one wins, quotes stripped)
    local line
    line="$(grep -E "^$1=" "$ENV_FILE" | tail -n1 || true)"
    line="${line#*=}"
    line="${line%\"}"; line="${line#\"}"
    printf '%s' "$line"
}

preflight() {
    command -v docker >/dev/null || die "docker is not installed"
    docker compose version >/dev/null || die "docker compose v2 is missing"
    [ -f "$ENV_FILE" ] || die "$ENV_FILE is missing (copy .env.production.example)"
    local mode
    mode="$(stat -c '%a' "$ENV_FILE")"
    [ "$mode" = "600" ] || die "$ENV_FILE must be chmod 600 (is $mode)"
    if grep -qE "$PLACEHOLDER_RE" "$ENV_FILE"; then
        die "$ENV_FILE still has <placeholders>: $(grep -E "$PLACEHOLDER_RE" "$ENV_FILE" | cut -d= -f1 | paste -sd' ')"
    fi
    mkdir -p "$STATE_DIR" && chmod 700 "$STATE_DIR"
}

stack_running() { [ -n "$(dc ps --status running -q app 2>/dev/null)" ]; }

# GET a path through nginx on this host; prints the HTTP status
http_status() {
    local path="$1" host port scheme certdir
    host="$(env_value APP_DOMAIN)"; host="${host:-localhost}"
    certdir="$(env_value TLS_CERT_DIR)"; certdir="${certdir:-./docker/prod/certs}"
    if [ -r "$certdir/fullchain.pem" ] && [ -r "$certdir/privkey.pem" ]; then
        scheme=https; port="$(env_value HTTPS_PORT)"; port="${port:-443}"
    else
        scheme=http; port="$(env_value HTTP_PORT)"; port="${port:-80}"
    fi
    curl -sk -o /dev/null -w '%{http_code}' --max-time 20 \
        --resolve "$host:$port:127.0.0.1" "$scheme://$host:$port$path" || true
}

smoke() {
    say "Smoke test through nginx"
    local up home i
    for i in $(seq 1 60); do
        up="$(http_status /up)"
        [ "$up" = "200" ] && break
        sleep 2
    done
    [ "$up" = "200" ] || { dc ps; dc logs --tail 40 app nginx; die "/up answered $up"; }
    home="$(http_status /ar)"
    case "$home" in
        200|401) ok "/up 200, /ar $home" ;;
        *) dc logs --tail 40 app nginx ssr; die "/ar answered $home" ;;
    esac
}
