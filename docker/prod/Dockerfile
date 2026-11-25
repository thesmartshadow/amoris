# syntax=docker/dockerfile:1
# AMORIS production images (P10a). One build, three runtime targets:
#   app  — PHP-FPM (also the queue worker and the scheduler), php.ini-production, opcache,
#          PostgreSQL 18 client for backups/restores; non-root user `app` (uid 1000)
#   web  — nginx (non-root) with the built public/ assets; TLS-ready, STAGING gate
#   ssr  — Node, the Inertia SSR bundle and its runtime packages; non-root user `node`
# Build: docker compose -f docker-compose.prod.yml build   (context = repo root, .dockerignore)

FROM node:24.22.2-trixie-slim AS node

# ── PHP with the app's extensions (build + runtime) ─────────────────────────────────────────
FROM php:8.5.12-fpm-trixie AS php-base

COPY --from=mlocati/php-extension-installer:2.13.2 /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_pgsql pgsql redis intl gd imagick bcmath pcntl exif zip opcache

# pg_dump/psql must match the PostgreSQL 18 server: the PGDG repository (Debian's is 17)
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl gnupg unzip \
    && install -d /usr/share/postgresql-common/pgdg \
    && curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc \
    && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt trixie-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends postgresql-client-18 \
    && apt-get purge -y --auto-remove gnupg \
    && rm -rf /var/lib/apt/lists/*

# ── build: Composer (no dev), npm, Wayfinder, Vite client + SSR bundles, Filament assets ────
FROM php-base AS build

COPY --from=composer:2.10.3 /usr/bin/composer /usr/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

WORKDIR /app
# artisan runs at build time (package discovery, Wayfinder, Filament assets) without a database
ENV APP_ENV=production \
    APP_KEY=base64:YnVpbGQtdGltZS1vbmx5LWtleS1ub3QtYS1zZWNyZXQ= \
    DB_CONNECTION=pgsql \
    CACHE_STORE=array \
    SESSION_DRIVER=array \
    QUEUE_CONNECTION=sync \
    LOG_CHANNEL=stderr \
    COMPOSER_ALLOW_SUPERUSER=1

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --no-progress

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY . .
RUN composer dump-autoload --optimize --no-dev \
    && php artisan package:discover --ansi \
    && php artisan filament:assets \
    && php artisan wayfinder:generate --with-form \
    && NODE_OPTIONS=--max-old-space-size=3072 npm run build:ssr \
    && ln -sfn ../storage/app/public public/storage

# runtime packages of the SSR bundle only
RUN mkdir /ssr && cp package.json package-lock.json /ssr/ \
    && cd /ssr && npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# ── app: PHP-FPM / queue / scheduler ─────────────────────────────────────────────────────────
FROM php-base AS app

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/prod/php/app.ini "$PHP_INI_DIR/conf.d/zz-amoris.ini"
COPY docker/prod/php/www.conf /usr/local/etc/php-fpm.d/zz-amoris.conf
COPY docker/prod/entrypoint.sh /usr/local/bin/amoris-entrypoint

RUN groupadd -g 1000 app && useradd -m -u 1000 -g 1000 -s /bin/sh app

WORKDIR /var/www/html
# code is root-owned and read-only for the app user; only storage/ and bootstrap/cache/ are writable
COPY --from=build /app/app ./app
COPY --from=build /app/bootstrap ./bootstrap
COPY --from=build /app/config ./config
COPY --from=build /app/database ./database
COPY --from=build /app/lang ./lang
COPY --from=build /app/public ./public
COPY --from=build /app/resources/views ./resources/views
COPY --from=build /app/routes ./routes
COPY --from=build /app/vendor ./vendor
COPY --from=build /app/artisan /app/composer.json ./
RUN rm -rf bootstrap/ssr \
    && mkdir -p storage/app/public storage/app/media storage/app/private storage/app/backup-temp \
       storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && chown -R app:app storage bootstrap/cache

ENV VIEW_COMPILED_PATH=/tmp/amoris-views
USER app
ENTRYPOINT ["amoris-entrypoint"]
CMD ["php-fpm"]

# ── web: nginx with the public assets ────────────────────────────────────────────────────────
# 1.30.7: fixes CVE-2026-123007 (HTTP/2 send window; 1.30.6 affected). The unprivileged variant
# has no 1.30.7 yet, so the official image runs as its `nginx` user (101) here: ports 8080/8443,
# pid and temp files in /tmp (nginx.conf). HTTP/2 stays off.
FROM nginx:1.30.7-alpine AS web

RUN apk add --no-cache openssl \
    && rm -f /etc/nginx/conf.d/default.conf \
    && mkdir -p /etc/nginx/amoris /var/www/certbot \
    && chown -R nginx:nginx /etc/nginx/amoris /etc/nginx/conf.d /var/cache/nginx /var/www/certbot
COPY docker/prod/nginx/nginx.conf /etc/nginx/nginx.conf
COPY docker/prod/nginx/app.conf /etc/nginx/amoris-src/app.conf
COPY --chmod=755 docker/prod/nginx/40-amoris.sh /docker-entrypoint.d/40-amoris.sh
COPY --from=build /app/public /var/www/html/public
USER nginx
EXPOSE 8080 8443

# ── ssr: Inertia server-side rendering ───────────────────────────────────────────────────────
FROM node:24.22.2-trixie-slim AS ssr

WORKDIR /srv/ssr
COPY --from=build /ssr/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/bootstrap/ssr ./bootstrap/ssr
ENV NODE_ENV=production
USER node
EXPOSE 13714
CMD ["node", "bootstrap/ssr/app.js"]
