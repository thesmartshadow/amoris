# syntax=docker/dockerfile:1
# AMORIS client preview on Render (phase/preview-render, docs/PREVIEW-RENDER.md). NOT production:
# production stays docker/prod/Dockerfile + docker-compose.prod.yml.
# One container for a Render web service (0.5 CPU / 512 MB): nginx on $PORT, PHP-FPM, the Inertia
# SSR server, the queue worker and the scheduler under supervisord, all as the non-root user `app`.
# PostgreSQL and Key Value (Redis) are Render's, reached over the private network (render.yaml).
# The entrypoint refuses to start unless AMORIS_PREVIEW=true and APP_ENV is not production, then
# resets the demo data (amoris:preview-reset) before anything serves.
# Local build: docker build -f docker/preview/Dockerfile -t amoris-preview .

FROM node:24.22.2-trixie-slim AS node

# ── PHP with the app's extensions (build + runtime) ─────────────────────────────────────────
FROM php:8.5.12-fpm-trixie AS php-base

COPY --from=mlocati/php-extension-installer:2.13.2 /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_pgsql pgsql redis intl gd imagick bcmath pcntl exif zip opcache

# ── build: Composer (no dev), npm, Wayfinder, Vite client + SSR bundles, Filament assets ────
FROM php-base AS build

RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/*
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

# ── preview: everything in one container ──────────────────────────────────────────────────────
FROM php-base AS preview

# nginx from nginx.org pinned to the production version (1.30.7, docker/prod/Dockerfile), supervisor,
# openssl for the basic-auth hash
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl gnupg openssl supervisor \
    && curl -fsSL https://nginx.org/keys/nginx_signing.key | gpg --dearmor -o /usr/share/keyrings/nginx-archive-keyring.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/nginx-archive-keyring.gpg] https://nginx.org/packages/debian trixie nginx" > /etc/apt/sources.list.d/nginx.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends nginx=1.30.7-1~trixie \
    && apt-get purge -y --auto-remove gnupg \
    && rm -rf /var/lib/apt/lists/* /etc/nginx/conf.d/default.conf

COPY --from=node /usr/local/bin/node /usr/local/bin/node

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && rm -f /usr/local/etc/php-fpm.d/zz-docker.conf /usr/local/etc/php-fpm.d/www.conf.default
COPY docker/preview/php.ini "$PHP_INI_DIR/conf.d/zz-amoris.ini"
COPY docker/preview/php-fpm.conf /usr/local/etc/php-fpm.d/www.conf
COPY docker/preview/nginx.conf /etc/nginx/nginx.conf
COPY docker/preview/app.conf /etc/nginx/amoris-src/app.conf
COPY docker/preview/supervisord.conf /etc/supervisor/amoris.conf
COPY --chmod=755 docker/preview/entrypoint.sh /usr/local/bin/amoris-preview

RUN groupadd -g 1000 app && useradd -m -u 1000 -g 1000 -s /bin/sh app

WORKDIR /var/www/html
# code is root-owned and read-only for the app user; only storage/, bootstrap/cache/ and the
# generated nginx files are writable
COPY --from=build /app/app ./app
COPY --from=build /app/bootstrap ./bootstrap
COPY --from=build /app/config ./config
COPY --from=build /app/database ./database
COPY --from=build /app/lang ./lang
COPY --from=build /app/public ./public
COPY --from=build /app/resources/views ./resources/views
COPY --from=build /app/routes ./routes
COPY --from=build /app/vendor ./vendor
COPY --from=build /app/artisan /app/composer.json /app/package.json ./
COPY --from=build /ssr/node_modules ./node_modules
RUN mkdir -p storage/app/public storage/app/media storage/app/private storage/app/backup-temp \
       storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
       /etc/nginx/amoris \
    && chown -R app:app storage bootstrap/cache /etc/nginx/amoris /etc/nginx/conf.d /var/cache/nginx

ENV APP_ENV=staging \
    AMORIS_PREVIEW=true \
    PORT=10000 \
    VIEW_COMPILED_PATH=/tmp/amoris-views \
    LOG_CHANNEL=stderr \
    MAIL_MAILER=log \
    INERTIA_SSR_URL=http://127.0.0.1:13714 \
    NODE_ENV=production \
    SSR_MAX_OLD_SPACE=160 \
    MALLOC_ARENA_MAX=2

USER app
EXPOSE 10000
ENTRYPOINT ["amoris-preview"]
CMD ["supervisord", "-c", "/etc/supervisor/amoris.conf"]
