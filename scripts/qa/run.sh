#!/usr/bin/env bash
# P10a-QA: runs the UAT checklist by machine against the local production build.
#   scripts/qa/run.sh [extra playwright args for every phase, e.g. -g "CO-"]
# Before: the stack is up in production mode (vite stopped, build:ssr, inertia:start-ssr).
# Clears the local rate-limiter cache (Redis cache DB; sessions are in DB 0 and stay) instead of
# ever raising a limit, prepares the QA customers and settings, empties Mailpit, runs
# playwright.qa.config.ts in the playwright container, puts Baghdad's fee back and writes
# docs/QA-RUN-1.md.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ -f public/hot ]; then
    echo "Vite dev server is on (public/hot): switch to the production build first." >&2
    exit 1
fi

docker compose exec -T app php artisan cache:clear >/dev/null
docker compose exec -T app php artisan tinker scripts/qa/prepare.php </dev/null | grep "qa customers"
curl -fsS -X DELETE http://localhost:8025/api/v1/messages >/dev/null
# the ops alerts (amoris:monitor) go to OPS_ALERT_EMAILS, empty locally: the same notification
# is sent once per kind to a local address so the e-mails spec can check how it renders
docker compose exec -T app php artisan tinker --execute '
foreach ([["failed_jobs", ["count" => 1, "jobs" => "QA check"]], ["disk", ["free" => 2, "percent" => 9]], ["backlog", ["count" => 250]]] as [$kind, $values]) {
    Illuminate\Support\Facades\Notification::route("mail", "ops@amoris.test")->notifyNow((new App\Notifications\OpsAlert($kind, $values))->locale("ar"));
}' >/dev/null
rm -rf storage/playwright/qa/shots storage/playwright/qa/records.jsonl storage/playwright/qa/results storage/playwright/qa/.register-*

status=0
# phase 1: every device, the admin and the staff; phase 2: the store-wide settings, then the
# e-mails the run produced — always, whatever phase 1 found (Playwright would skip a dependent
# project after a failure in its dependencies)
docker compose run --rm playwright npx playwright test -c playwright.qa.config.ts \
    --project=setup --project=android --project=iphone --project=chrome --project=safari \
    --project=firefox --project=admin-chrome --project=admin-android "$@" || status=$?
docker compose run --rm playwright npx playwright test -c playwright.qa.config.ts --no-deps \
    --project=storewide "$@" || status=$?
docker compose run --rm playwright npx playwright test -c playwright.qa.config.ts --no-deps \
    --project=emails "$@" || status=$?

docker compose exec -T app php artisan tinker --execute \
    'App\Models\Governorate::query()->where("slug", "baghdad")->update(["delivery_fee" => null]);' >/dev/null
docker compose exec -T -e QA_COMMIT="$(git rev-parse --short HEAD)$(git diff --quiet || echo '+dirty')" app node scripts/qa/report.mjs
exit $status
