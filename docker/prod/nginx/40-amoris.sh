#!/bin/sh
# AMORIS (P10a): writes the server block(s) and the generated includes at container start.
#   TLS:     on when $TLS_CERT and $TLS_KEY are readable (default /etc/nginx/certs/{fullchain,privkey}.pem);
#            then :8080 only redirects to https (and serves ACME challenges + health), :8443 serves the site.
#   STAGING: APP_STAGING=true → HTTP basic auth (STAGING_USER / STAGING_PASSWORD) on everything except
#            /up, /nginx-health and ACME, plus X-Robots-Tag: noindex on static files (Laravel adds it to
#            everything PHP answers and serves robots.txt "Disallow: /").
set -eu

out=/etc/nginx/amoris
cert="${TLS_CERT:-/etc/nginx/certs/fullchain.pem}"
key="${TLS_KEY:-/etc/nginx/certs/privkey.pem}"
tls=false
[ -r "$cert" ] && [ -r "$key" ] && tls=true

case "${APP_STAGING:-false}" in
    true|1|on|yes) staging=true ;;
    *) staging=false ;;
esac

if [ "$staging" = true ]; then
    if [ -z "${STAGING_USER:-}" ] || [ -z "${STAGING_PASSWORD:-}" ]; then
        echo "40-amoris: APP_STAGING=true needs STAGING_USER and STAGING_PASSWORD" >&2
        exit 1
    fi
    hash=$(printf '%s' "$STAGING_PASSWORD" | openssl passwd -apr1 -stdin)
    printf '%s:%s\n' "$STAGING_USER" "$hash" > "$out/htpasswd"
    chmod 600 "$out/htpasswd"
    printf 'auth_basic "AMORIS staging";\nauth_basic_user_file %s/htpasswd;\n' "$out" > "$out/auth.conf"
else
    printf 'auth_basic off;\n' > "$out/auth.conf"
fi

{
    echo 'add_header X-Content-Type-Options "nosniff" always;'
    echo 'add_header Referrer-Policy "strict-origin-when-cross-origin" always;'
    echo 'add_header X-Frame-Options "DENY" always;'
    [ "$tls" = true ] && echo "add_header Strict-Transport-Security \"max-age=${HSTS_MAX_AGE:-31536000}\" always;"
    [ "$staging" = true ] && echo 'add_header X-Robots-Tag "noindex, nofollow" always;'
    true
} > "$out/headers.conf"

redirect_host='$host'
[ -n "${APP_DOMAIN:-}" ] && redirect_host="$APP_DOMAIN"

if [ "$tls" = true ]; then
    cat > /etc/nginx/conf.d/amoris.conf <<CONF
server {
    listen 8080 default_server;
    server_name _;
    location ^~ /.well-known/acme-challenge/ { root /var/www/certbot; try_files \$uri =404; }
    location = /nginx-health { access_log off; default_type text/plain; return 200 "ok\n"; }
    location / { return 301 https://${redirect_host}\$request_uri; }
}

server {
    listen 8443 ssl default_server;
    server_name _;
    ssl_certificate ${cert};
    ssl_certificate_key ${key};
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:AMORIS:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;
    include /etc/nginx/amoris-src/app.conf;
}
CONF
else
    cat > /etc/nginx/conf.d/amoris.conf <<CONF
server {
    listen 8080 default_server;
    server_name _;
    include /etc/nginx/amoris-src/app.conf;
}
CONF
fi

echo "40-amoris: tls=$tls staging=$staging"
