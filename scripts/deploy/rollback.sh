#!/usr/bin/env bash
# AMORIS rollback (P10a) — back to the previous release's images. docs/RUNBOOK.md §Rollback
#
#   scripts/deploy/rollback.sh [--to <sha>] [--restore-db]
#
#   --to          release to go back to (default: .deploy/previous)
#   --restore-db  also put back the database dump taken just before the failed release was
#                 deployed (.deploy/predeploy-<failed sha>.dump). Orders and changes made since
#                 that deploy are LOST — only when the new release's migrations broke the data.
#
# Without --restore-db only the code goes back; migrations of the newer release stay applied
# (they are additive by convention, so the older code keeps working).
source "$(dirname "$0")/lib.sh"

TARGET=""; RESTORE=0
while [ $# -gt 0 ]; do
    case "$1" in
        --to) TARGET="$2"; shift 2 ;;
        --restore-db) RESTORE=1; shift ;;
        *) die "unknown option $1" ;;
    esac
done

preflight
CURRENT="$(cat "$STATE_DIR/current" 2>/dev/null || true)"
TARGET="${TARGET:-$(cat "$STATE_DIR/previous" 2>/dev/null || true)}"
[ -n "$TARGET" ] || die "no previous release recorded; pass --to <sha>"
[ "$TARGET" != "$CURRENT" ] || die "$TARGET is already the current release"
for image in app web ssr; do
    docker image inspect "amoris-$image:$TARGET" >/dev/null 2>&1 || die "image amoris-$image:$TARGET is missing (deploy.sh --ref $TARGET rebuilds it)"
done
export AMORIS_TAG="$TARGET"

say "Rolling back ${CURRENT:-?} → $TARGET"
dc exec -T app php artisan down --retry=15 --refresh=15 || true

if [ "$RESTORE" = 1 ]; then
    dump="$STATE_DIR/predeploy-$CURRENT.dump"
    [ -f "$dump" ] || die "no pre-deploy dump for $CURRENT ($dump)"
    printf 'Type RESTORE to replace the database with %s: ' "$dump"
    read -r answer
    [ "$answer" = "RESTORE" ] || die "cancelled"
    say "Restoring the database from $dump"
    dc stop app queue scheduler
    dc exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges --single-transaction' < "$dump"
fi

dc up -d --wait --remove-orphans app queue scheduler ssr nginx
dc run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan settings:clear-cache
dc exec -T app php artisan up || true

smoke

echo "$TARGET" > "$STATE_DIR/current"
[ -n "$CURRENT" ] && echo "$CURRENT" > "$STATE_DIR/previous"
echo "$(date -u +%FT%TZ) rollback $CURRENT → $TARGET restore-db=$RESTORE" >> "$STATE_DIR/history"
ok "Now running $TARGET"
