# syntax=docker/dockerfile:1
# Dev image: PHP-FPM + Composer + Node in one image, because the Wayfinder
# Vite plugin shells out to `php artisan` from inside the Vite process.
FROM node:24.22.2-trixie-slim AS node

FROM php:8.5.12-fpm-trixie

ARG UID=1000
ARG GID=1000

COPY --from=mlocati/php-extension-installer:2.13.2 /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_pgsql pgsql redis intl gd imagick bcmath pcntl exif zip opcache

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip postgresql-client \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2.10.3 /usr/bin/composer /usr/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

RUN cp "$PHP_INI_DIR/php.ini-development" "$PHP_INI_DIR/php.ini"
COPY php.ini "$PHP_INI_DIR/conf.d/zz-amoris.ini"

RUN groupadd -g "$GID" app && useradd -m -u "$UID" -g "$GID" -s /bin/bash app \
    && sed -i 's/^user = www-data/user = app/; s/^group = www-data/group = app/' /usr/local/etc/php-fpm.d/www.conf

WORKDIR /var/www/html
USER app
