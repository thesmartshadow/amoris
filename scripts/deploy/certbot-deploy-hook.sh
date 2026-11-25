#!/usr/bin/env bash
# certbot --deploy-hook (P10a, docs/RUNBOOK.md §TLS): copies the renewed certificate into the folder
# nginx reads (TLS_CERT_DIR, readable by the non-root nginx user) and reloads nginx.
#   certbot renew --deploy-hook /srv/amoris/scripts/deploy/certbot-deploy-hook.sh
source "$(dirname "$0")/lib.sh"
DOMAIN="$(env_value APP_DOMAIN)"
LIVE="$(env_value TLS_LETSENCRYPT_DIR)"; LIVE="${LIVE:-./docker/prod/letsencrypt}/live/$DOMAIN"
DEST="$(env_value TLS_CERT_DIR)"; DEST="${DEST:-./docker/prod/certs}"
mkdir -p "$DEST"
install -m 0644 "$LIVE/fullchain.pem" "$DEST/fullchain.pem"
install -m 0640 -g 101 "$LIVE/privkey.pem" "$DEST/privkey.pem"
dc exec -T nginx nginx -s reload
ok "certificate for $DOMAIN installed, nginx reloaded"
