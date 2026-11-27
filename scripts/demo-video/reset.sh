#!/usr/bin/env bash
# Back to the post-prep snapshot before a take: same order numbers, stock and accounts every time.
set -euo pipefail
cd "$(dirname "$0")/../.."
docker compose exec -T postgres pg_restore -U amoris -d amoris --clean --if-exists --no-owner < storage/app/demo-video/db/post-prep.dump
docker compose exec -T redis redis-cli FLUSHALL >/dev/null
echo "reset to post-prep"
