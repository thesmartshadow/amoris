#!/bin/sh
# Production containers (app, queue, scheduler): cache config, routes, events, views and Filament
# components for this environment, then run the container's command. Each container caches into
# its own bootstrap/cache and VIEW_COMPILED_PATH (never the shared storage volume).
set -e

if [ "${AMORIS_OPTIMIZE:-1}" = "1" ]; then
    mkdir -p "${VIEW_COMPILED_PATH:-/tmp/amoris-views}"
    php artisan optimize --no-interaction > /dev/null
    php artisan filament:optimize --no-interaction > /dev/null
fi

exec "$@"
