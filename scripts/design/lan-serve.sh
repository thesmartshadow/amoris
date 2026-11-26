#!/usr/bin/env bash
# P01d round 4: serve the PRODUCTION build (prod assets + Inertia SSR) to a phone on the
# same Wi-Fi. No USB, no adb — the phone opens the printed URL / QR code.
#
#   scripts/design/lan-serve.sh            build + serve the storefront, print the URL and QR
#   scripts/design/lan-serve.sh --lab      the same with the design lab built in (P04: the lab
#                                          is left out of production builds unless VITE_DESIGN_LAB=1)
#   scripts/design/lan-serve.sh --no-build restart SSR and print (assets already built)
#
# The app container runs with the LAN-preview profile (compose.lan.yaml, P10a-fixes): the phone's
# http://<LAN IP> page is not a secure context, so signed-in pages skip history encryption there.
#
# nginx already publishes 0.0.0.0:${APP_PORT:-8080}. The Vite dev server must be stopped and
# public/hot removed, or pages would point their assets at localhost:5173.
set -euo pipefail
cd "$(dirname "$0")/../.."

port="${APP_PORT:-8080}"
# the address the default route leaves from (a UDP connect sends no packet)
lan_ip="$(python3 -c 'import socket;s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM);s.connect(("10.255.255.255",1));print(s.getsockname()[0])')"

docker compose stop vite >/dev/null 2>&1 || true
rm -f public/hot
# P10a-fixes: the LAN-preview profile (compose.lan.yaml) — plain http on a LAN address is not a
# secure context, so signed-in pages are served without history encryption. `docker compose up -d
# app` (without the override) returns to the normal stack.
docker compose -f compose.yaml -f compose.lan.yaml up -d --wait app nginx postgres redis >/dev/null
if [[ "$(docker compose exec -T app php artisan config:show amoris.security.lan_preview 2>/dev/null)" != *true* ]]; then
    echo "FAIL: the LAN-preview profile is not active (amoris.security.lan_preview is off;" >&2
    echo "      APP_ENV=production ignores it, or bootstrap/cache/config.php is stale)" >&2
    exit 1
fi

lab=0
[[ "${1:-}" == "--lab" ]] && lab=1
if [[ "${1:-}" != "--no-build" ]]; then
    docker compose exec -T -e VITE_DESIGN_LAB="$lab" app npm run build:ssr
fi

docker compose exec -T app php artisan inertia:stop-ssr >/dev/null 2>&1 || true
docker compose exec -d app php artisan inertia:start-ssr
sleep 2

if [[ "$lab" == 1 ]]; then
    url="http://${lan_ip}:${port}/ar/design-lab/night?debug=1"
else
    url="http://${lan_ip}:${port}/ar"
fi
html="$(curl -fsS "$url")"
if grep -q '5173\|localhost' <<<"$html"; then
    echo "FAIL: the page still references localhost / :5173" >&2
    grep -o '[^"]*\(5173\|localhost\)[^"]*' <<<"$html" | sort -u >&2
    exit 1
fi
grep -q 'data-page\|"component"' <<<"$html" || { echo "FAIL: no Inertia page" >&2; exit 1; }
grep -q '<main' <<<"$html" && echo "SSR: ok (server-rendered markup present)" || echo "SSR: WARNING no <main> in the HTML"

echo
echo "Profile: LAN preview (compose.lan.yaml: history encryption off; everything else as local)"
echo "Phone URL (same Wi-Fi): $url"
echo "e2e over this address: PLAYWRIGHT_LAN_URL=http://${lan_ip}:${port} docker compose run --rm playwright npx playwright test --project=lan"
qrencode -t ansiutf8 "$url"
