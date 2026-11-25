#!/usr/bin/env bash
# Build the release images on this (bigger) machine and load them on the server, so the 2 vCPU /
# 4 GB VPS does not compile the front-end itself (P10a, docs/RUNBOOK.md §Deploy).
#
#   scripts/deploy/ship-images.sh <ssh host> [git ref]
#   then on the server: scripts/deploy/deploy.sh --ref <same ref> --skip-build
set -euo pipefail
cd "$(dirname "$0")/../.."
HOST="${1:?ssh host, e.g. deploy@amoris-vps}"; REF="${2:-HEAD}"
TAG="$(git rev-parse --short=12 "$REF")"
WORK="$(mktemp -d)"; trap 'git worktree remove --force "$WORK" >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT
git worktree add --detach "$WORK" "$REF" >/dev/null
for target in app web ssr; do
    docker build --pull -f "$WORK/docker/prod/Dockerfile" --target "$target" -t "amoris-$target:$TAG" "$WORK"
done
docker save "amoris-app:$TAG" "amoris-web:$TAG" "amoris-ssr:$TAG" | gzip -1 | ssh "$HOST" 'gunzip | docker load'
echo "Loaded amoris-{app,web,ssr}:$TAG on $HOST — now: scripts/deploy/deploy.sh --ref $TAG --skip-build"
