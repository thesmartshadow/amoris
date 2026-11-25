#!/usr/bin/env bash
# AMORIS deploy (P10a) — run on the server, in the checkout (e.g. /srv/amoris). docs/RUNBOOK.md §Deploy
#
#   scripts/deploy/deploy.sh [--ref <git ref>] [--skip-build] [--no-backup]
#
#   --ref         release to deploy (tag or branch; default: origin/main)
#   --skip-build  images amoris-{app,web,ssr}:<sha> are already here (scripts/deploy/ship-images.sh)
#   --no-backup   skip the pre-deploy database dump (only on the very first deploy)
#
# Steps: fetch + check out the release → build images tagged with its commit → dump the database
# (.deploy/predeploy-<sha>.dump, for rollback.sh --restore-db) → maintenance mode → migrations with
# the NEW image → settings cache cleared → containers switched → maintenance off → smoke test.
# On a failed smoke test nothing is rolled back automatically: run scripts/deploy/rollback.sh.
# the checkout below may replace this very file: run from a copy
if [ -z "${AMORIS_DEPLOY_COPY:-}" ]; then
    copy="$(mktemp -d)"
    cp "$(dirname "$0")/deploy.sh" "$(dirname "$0")/lib.sh" "$copy/"
    AMORIS_DEPLOY_COPY=1 AMORIS_ROOT="$(cd "$(dirname "$0")/../.." && pwd)" exec bash "$copy/deploy.sh" "$@"
fi
source "$(dirname "$0")/lib.sh"

REF="origin/main"; BUILD=1; BACKUP=1
while [ $# -gt 0 ]; do
    case "$1" in
        --ref) REF="$2"; shift 2 ;;
        --skip-build) BUILD=0; shift ;;
        --no-backup) BACKUP=0; shift ;;
        *) die "unknown option $1" ;;
    esac
done

preflight
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "the checkout has local changes"

say "Fetching $REF"
git fetch --tags --prune origin
git -c advice.detachedHead=false checkout --quiet "$REF"
TAG="$(git rev-parse --short=12 HEAD)"
export AMORIS_TAG="$TAG"
PREVIOUS="$(cat "$STATE_DIR/current" 2>/dev/null || true)"
say "Release $TAG (previous: ${PREVIOUS:-none})"

if [ "$BUILD" = 1 ]; then
    say "Building images amoris-{app,web,ssr}:$TAG"
    dc build --pull app nginx ssr
else
    for image in app web ssr; do
        docker image inspect "amoris-$image:$TAG" >/dev/null 2>&1 || die "image amoris-$image:$TAG is missing"
    done
fi

say "Database and Redis up"
dc up -d --wait postgres redis

RUNNING=0
stack_running && RUNNING=1

if [ "$BACKUP" = 1 ] && [ "$RUNNING" = 1 ]; then
    say "Pre-deploy database dump"
    dump="$STATE_DIR/predeploy-$TAG.dump"
    dc exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' > "$dump"
    chmod 600 "$dump"
    ok "$(du -h "$dump" | cut -f1) → $dump"
    # keep the three newest dumps
    ls -1t "$STATE_DIR"/predeploy-*.dump 2>/dev/null | tail -n +4 | xargs -r rm -f
fi

if [ "$RUNNING" = 1 ]; then
    say "Maintenance mode on"
    dc exec -T app php artisan down --retry=15 --refresh=15 || true
fi

say "Migrations (new image)"
dc run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan migrate --force
dc run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan settings:clear-cache

say "Switching containers to $TAG"
dc up -d --wait --remove-orphans app queue scheduler ssr nginx
dc exec -T app php artisan up || true

smoke

[ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$TAG" ] && echo "$PREVIOUS" > "$STATE_DIR/previous"
echo "$TAG" > "$STATE_DIR/current"
echo "$(date -u +%FT%TZ) deploy $TAG $(git describe --tags --always)" >> "$STATE_DIR/history"

# images: keep the newest three release builds, and always the current one and the rollback
# target. Only release tags (a commit) are pruned — never :latest, :dev or :local on a shared host.
ROLLBACK_TARGET="$(cat "$STATE_DIR/previous" 2>/dev/null || true)"
for image in app web ssr; do
    docker images "amoris-$image" --format '{{.Tag}} {{.CreatedAt}}' | sort -k2 -r \
        | awk 'length($1) >= 12 && $1 ~ /^[0-9a-f]+$/ {n++; if (n > 3) print $1}' \
        | while read -r old; do
            [ "$old" = "$TAG" ] || [ "$old" = "$ROLLBACK_TARGET" ] || docker rmi "amoris-$image:$old" >/dev/null 2>&1 || true
        done
done

ok "Deployed $TAG"
