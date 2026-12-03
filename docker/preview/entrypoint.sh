#!/bin/sh
# AMORIS client preview (Render). Refuses to start outside the preview, prepares nginx and Laravel
# for this instance, resets the demo data (every deploy and restart: Render's filesystem is new
# then, so files and rows always match), then runs the container's command (supervisord).
# Never prints a secret.
set -eu

truthy() { case "${1:-}" in true|1|on|yes) return 0 ;; *) return 1 ;; esac; }

if ! truthy "${AMORIS_PREVIEW:-}"; then
    echo "amoris-preview: refused — this image is the client preview only (AMORIS_PREVIEW=true)" >&2
    exit 1
fi
if [ "${APP_ENV:-production}" = production ]; then
    echo "amoris-preview: refused — APP_ENV=production. The preview never runs as production." >&2
    exit 1
fi
if [ -z "${STAGING_USER:-}" ] || [ -z "${STAGING_PASSWORD:-}" ]; then
    echo "amoris-preview: refused — the preview is private: set STAGING_USER and STAGING_PASSWORD" >&2
    exit 1
fi

# Render's generateValue is plain base64 of 32 bytes; Laravel reads it with the base64: prefix
case "${APP_KEY:-}" in
    '') echo "amoris-preview: APP_KEY is not set" >&2; exit 1 ;;
    base64:*) ;;
    *) APP_KEY="base64:${APP_KEY}"; export APP_KEY ;;
esac
# AES-256 needs exactly 32 bytes: a wrong key passes /up but answers 500 on every page
if [ "$(printf '%s' "${APP_KEY#base64:}" | base64 -d 2>/dev/null | wc -c)" -ne 32 ]; then
    echo "amoris-preview: APP_KEY must be 32 random bytes, base64-encoded (Render: generateValue)" >&2
    exit 1
fi

# the site's own address (TrustHosts answers only APP_URL's host)
if [ -z "${APP_URL:-}" ]; then
    if [ -z "${RENDER_EXTERNAL_URL:-}" ]; then
        echo "amoris-preview: set APP_URL (or run on Render, which sets RENDER_EXTERNAL_URL)" >&2
        exit 1
    fi
    APP_URL="$RENDER_EXTERNAL_URL"; export APP_URL
fi
export APP_STAGING=true

# ── nginx: basic auth on everything but /up, static-file headers, the server on $PORT ──
out=/etc/nginx/amoris
printf '%s:%s\n' "$STAGING_USER" "$(printf '%s' "$STAGING_PASSWORD" | openssl passwd -apr1 -stdin)" > "$out/htpasswd"
chmod 600 "$out/htpasswd"
printf 'auth_basic "AMORIS preview";\nauth_basic_user_file %s/htpasswd;\n' "$out" > "$out/auth.conf"
cat > "$out/headers.conf" <<CONF
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header X-Frame-Options "DENY" always;
add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE:-31536000}" always;
add_header X-Robots-Tag "noindex, nofollow" always;
CONF
cat > /etc/nginx/conf.d/amoris.conf <<CONF
server {
    listen ${PORT:-10000} default_server;
    server_name _;
    include /etc/nginx/amoris-src/app.conf;
}
CONF

# ── Laravel: wait for the database and Key Value, cache config/routes/views, reset the data ──
cd /var/www/html
tries=0
until php -r 'require "vendor/autoload.php"; $app = require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); Illuminate\Support\Facades\DB::connection()->getPdo(); Illuminate\Support\Facades\Redis::connection()->ping();' > /dev/null 2>&1; do
    tries=$((tries + 1))
    if [ "$tries" -ge 30 ]; then
        echo "amoris-preview: the database (DB_URL) or Key Value (REDIS_URL) is not reachable" >&2
        exit 1
    fi
    sleep 2
done

mkdir -p "${VIEW_COMPILED_PATH:-/tmp/amoris-views}"
php artisan optimize --no-interaction > /dev/null
php artisan filament:optimize --no-interaction > /dev/null
php artisan amoris:preview-reset --force --no-interaction
echo "amoris-preview: ready on port ${PORT:-10000}"

exec "$@"
