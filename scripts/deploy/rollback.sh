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

# Ask before anything changes. Docker calls below never read this script's stdin (</dev/null):
# `docker compose exec` forwards stdin, and once swallowed the RESTORE typed for this prompt.
if [ "$RESTORE" = 1 ]; then
    dump="$STATE_DIR/predeploy-$CURRENT.dump"
    [ -f "$dump" ] || die "no pre-deploy dump for $CURRENT ($dump)"
    printf 'Type RESTORE to replace the database with %s: ' "$dump"
    answer=""
    read -r answer || true
    [ "$answer" = "RESTORE" ] || die "cancelled — nothing was changed"
fi

say "Rolling back ${CURRENT:-?} → $TARGET"
dc exec -T app php artisan down --retry=15 --refresh=15 </dev/null || true

if [ "$RESTORE" = 1 ]; then
    # Into a fresh database, then swap names: `pg_restore --clean` drops only what the dump holds,
    # so a table the failed release created stayed behind and its migration failed on the next
    # deploy ("relation already exists"). The database as it was is kept, not dropped.
    db="$(env_value DB_DATABASE)"; db="${db:-amoris}"
    kept="${db}_pre_rollback_$(date -u +%Y%m%d%H%M%S)"
    say "Restoring $dump into a fresh database"
    dc stop app queue scheduler
    dc exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" --if-exists amoris_restore && createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" amoris_restore' </dev/null
    dc exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d amoris_restore --no-owner --no-privileges --single-transaction --exit-on-error' < "$dump"
    dc exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -q' >/dev/null <<SQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$db' AND pid <> pg_backend_pid();
ALTER DATABASE "$db" RENAME TO "$kept";
ALTER DATABASE amoris_restore RENAME TO "$db";
SQL
    ok "Database restored; the one it replaced is kept as $kept (RUNBOOK §3: drop it when no longer needed)"
fi

dc up -d --wait --remove-orphans app queue scheduler ssr nginx </dev/null
dc run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan settings:clear-cache </dev/null
dc exec -T app php artisan up </dev/null || true

smoke

echo "$TARGET" > "$STATE_DIR/current"
[ -n "$CURRENT" ] && echo "$CURRENT" > "$STATE_DIR/previous"
echo "$(date -u +%FT%TZ) rollback $CURRENT → $TARGET restore-db=$RESTORE" >> "$STATE_DIR/history"
ok "Now running $TARGET"
