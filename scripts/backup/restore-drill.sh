#!/usr/bin/env bash
# P10a restore drill — proves a backup can be restored, end to end, with the production images.
#
#   scripts/backup/restore-drill.sh [image tag, default: local]
#
#   1. MinIO (S3-compatible) on the Docker bridge, bucket amoris-backups
#   2. SOURCE: a fresh production stack (project amoris-drill-src): migrations, production seed
#      (owner), the template's example catalog imported with photos (amoris:import-products),
#      the owner given an authenticator app, a customer who places an order; queue drained
#   3. fingerprint of SOURCE (tables: rows + MD5, storage/app: SHA-256 of every file)
#   4. php artisan backup:run → encrypted archive in MinIO (listed)
#   5. RESTORE: a second fresh stack (amoris-drill-dst, empty volumes, same APP_KEY and archive
#      password) → php artisan amoris:backup-restore --force (newest archive from the bucket)
#   6. fingerprint of RESTORE must equal SOURCE; the restored stack answers /up, the home page,
#      the product page and a product photo
#   7. everything removed (containers, volumes, MinIO) unless KEEP=1
#
# Output: the drill log (also saved to $DRILL_DIR/drill.log). docs/RUNBOOK.md §Restore drill.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
TAG="${1:-local}"
DRILL_DIR="${DRILL_DIR:-$(mktemp -d)}"
MINIO_IMAGE="bitnamilegacy/minio:2025.7.23" # MinIO's own images are no longer published (2025)
MINIO_PORT=9100
BRIDGE_IP="$(docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}')"
LOG="$DRILL_DIR/drill.log"
mkdir -p "$DRILL_DIR/empty-certs"
exec > >(tee -a "$LOG") 2>&1

step() { printf '\n\033[1;33m== %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31mDRILL FAILED: %s\033[0m\n' "$*"; exit 1; }

APP_KEY="base64:$(openssl rand -base64 32)"
ARCHIVE_PASSWORD="$(openssl rand -hex 24)"
MINIO_USER="drill$(openssl rand -hex 4)"
MINIO_PASSWORD="$(openssl rand -hex 16)"

write_env() { # write_env <file> <project> <http port>
    cat > "$1" <<EOF
COMPOSE_PROJECT_NAME=$2
AMORIS_TAG=$TAG
HTTP_PORT=$3
HTTPS_PORT=$(( $3 + 400 ))
APP_STAGING=false
APP_NAME="AMORIS FRAGRANCE"
APP_ENV=production
APP_DEBUG=false
APP_KEY=$APP_KEY
APP_URL=http://localhost:$3
APP_DOMAIN=localhost
APP_LOCALE=ar
APP_FALLBACK_LOCALE=en
LOG_CHANNEL=stderr
LOG_LEVEL=warning
DB_CONNECTION=pgsql
DB_HOST=postgres
DB_PORT=5432
DB_DATABASE=amoris
DB_USERNAME=amoris
DB_PASSWORD=drill-db-$(openssl rand -hex 6)
REDIS_CLIENT=phpredis
REDIS_HOST=redis
REDIS_PASSWORD=drill-redis-$(openssl rand -hex 6)
SESSION_DRIVER=redis
SESSION_SECURE_COOKIE=false
CACHE_STORE=redis
QUEUE_CONNECTION=redis
MAIL_MAILER=log
MAIL_FROM_ADDRESS=orders@amoris.test
MAIL_FROM_NAME="AMORIS FRAGRANCE"
SEO_INDEXABLE=false
OWNER_NAME="Drill Owner"
OWNER_EMAIL=owner@drill.amoris.test
OWNER_PASSWORD=Drill-Owner-Pass-2026
BACKUP_NAME=amoris
BACKUP_DISKS=backups
BACKUP_ARCHIVE_PASSWORD=$ARCHIVE_PASSWORD
BACKUP_S3_KEY=$MINIO_USER
BACKUP_S3_SECRET=$MINIO_PASSWORD
BACKUP_S3_REGION=us-east-1
BACKUP_S3_BUCKET=amoris-backups
BACKUP_S3_ENDPOINT=http://host.docker.internal:$MINIO_PORT
BACKUP_S3_PATH_STYLE=true
HEALTH_REQUIRE_WORKERS=false
OPS_ALERT_EMAILS=ops@amoris.test
TLS_CERT_DIR=$DRILL_DIR/empty-certs
EOF
    chmod 600 "$1"
}

SRC_ENV="$DRILL_DIR/src.env"; DST_ENV="$DRILL_DIR/dst.env"
write_env "$SRC_ENV" amoris-drill-src 8091
write_env "$DST_ENV" amoris-drill-dst 8092
src() { AMORIS_ENV_FILE="$SRC_ENV" docker compose -p amoris-drill-src -f docker-compose.prod.yml -f docker/prod/drill/compose.drill.yml --env-file "$SRC_ENV" "$@"; }
dst() { AMORIS_ENV_FILE="$DST_ENV" docker compose -p amoris-drill-dst -f docker-compose.prod.yml -f docker/prod/drill/compose.drill.yml --env-file "$DST_ENV" "$@"; }

cleanup() {
    if [ "${KEEP:-0}" = 1 ]; then echo "KEEP=1: stacks left running (amoris-drill-src, amoris-drill-dst, amoris-drill-minio)"; return; fi
    src down -v --remove-orphans >/dev/null 2>&1 || true
    dst down -v --remove-orphans >/dev/null 2>&1 || true
    docker rm -f amoris-drill-minio >/dev/null 2>&1 || true
}
trap cleanup EXIT

step "0. Drill $(date -u +%FT%TZ) — images amoris-*:$TAG ($(docker image inspect -f '{{.Id}}' "amoris-app:$TAG" | cut -c8-19)), work dir $DRILL_DIR"

step "1. MinIO ($MINIO_IMAGE) on $BRIDGE_IP:$MINIO_PORT, bucket amoris-backups"
docker rm -f amoris-drill-minio >/dev/null 2>&1 || true
docker run -d --name amoris-drill-minio -p "$BRIDGE_IP:$MINIO_PORT:9000" \
    -e MINIO_ROOT_USER="$MINIO_USER" -e MINIO_ROOT_PASSWORD="$MINIO_PASSWORD" -e MINIO_DEFAULT_BUCKETS=amoris-backups \
    "$MINIO_IMAGE" >/dev/null
for _ in $(seq 1 60); do curl -sf "http://$BRIDGE_IP:$MINIO_PORT/minio/health/ready" >/dev/null && break; sleep 2; done
curl -sf "http://$BRIDGE_IP:$MINIO_PORT/minio/health/ready" >/dev/null || fail "MinIO did not start"
echo "MinIO ready"

step "2. SOURCE stack: migrate, production seed, import the example catalog with photos, an order"
src up -d --wait postgres redis
src run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan migrate --force
src run --rm --no-deps -e AMORIS_OPTIMIZE=0 app php artisan db:seed --force
src up -d --wait app queue
APP_SRC="$(src ps -q app)"
python3 - "$DRILL_DIR/catalog.csv" <<'PY'
import csv, sys
from openpyxl import load_workbook
wb = load_workbook("docs/client/amoris-catalog-template.xlsx")
ws = wb["أمثلة"]
rows = list(ws.iter_rows(values_only=True))
width = len([c for c in rows[0] if c])
with open(sys.argv[1], "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    for row in rows[:4]:
        w.writerow(["" if v is None else v for v in row[:width]])
PY
docker cp "$DRILL_DIR/catalog.csv" "$APP_SRC:/tmp/catalog.csv"
docker cp docker/prod/drill/seed.php "$APP_SRC:/tmp/seed.php"
docker cp docker/prod/drill/fingerprint.php "$APP_SRC:/tmp/fingerprint.php"
src exec -T app php -r '
    @mkdir("/tmp/photos");
    foreach (["amoris-noir-1.jpg" => [40, 42, 70], "amoris-noir-2.jpg" => [90, 30, 50], "velvet-rose-1.jpg" => [200, 170, 160]] as $name => [$r, $g, $b]) {
        $im = imagecreatetruecolor(1800, 1800);
        imagefill($im, 0, 0, imagecolorallocate($im, $r, $g, $b));
        imagefilledellipse($im, 900, 900, 700, 1200, imagecolorallocate($im, 230, 210, 160));
        imagejpeg($im, "/tmp/photos/$name", 90);
    }'
src exec -T app php artisan amoris:import-products /tmp/catalog.csv --images=/tmp/photos --lang=en --dry-run | tail -12
src exec -T app php artisan amoris:import-products /tmp/catalog.csv --images=/tmp/photos --lang=en | tail -3
src exec -T app php /tmp/seed.php | tee "$DRILL_DIR/seed.out"
grep -q '^order ' "$DRILL_DIR/seed.out" || fail "the drill order was not placed"
echo "waiting for the queue (photo conversions)…"
for _ in $(seq 1 90); do
    left="$(src exec -T app php artisan tinker --execute 'echo Illuminate\Support\Facades\Queue::size();' | tail -n1 | tr -dc '0-9')"
    [ "${left:-1}" = 0 ] && break
    sleep 2
done
sleep 3
src stop queue
src exec -T app php /tmp/fingerprint.php > "$DRILL_DIR/source.json"
python3 -c "import json,sys; d=json.load(open(sys.argv[1])); print('source:', {t: v['rows'] for t, v in d['db'].items() if v['rows']}, '| files', d['files']['count'], '| mfa decrypts', d['mfa_secret_decrypts']); sys.exit(0 if d['db']['orders']['rows'] > 0 and d['db']['media']['rows'] > 0 and d['mfa_secret_decrypts'] else 1)" "$DRILL_DIR/source.json" || fail "the source has no order, no photos or no authenticator secret"

step "3. backup:run → MinIO"
src exec -T app php artisan backup:run 2>&1 | grep -E "Backup completed|Successfully|Copying zip|failed|Failed" || true
src exec -T app php artisan tinker --execute 'foreach (Storage::disk("backups")->files("amoris") as $f) { echo $f, "  ", round(Storage::disk("backups")->size($f) / 1024), " KB\n"; }'
# the archive is encrypted: its entries cannot be read without BACKUP_ARCHIVE_PASSWORD
src exec -T app php artisan tinker --execute '$f = collect(Storage::disk("backups")->files("amoris"))->last(); file_put_contents("/tmp/a.zip", Storage::disk("backups")->get($f)); $z = new ZipArchive; $z->open("/tmp/a.zip"); $s = $z->statIndex(0); echo "entries: ", $z->numFiles, ", encryption method of the first: ", $s["encryption_method"], " (", ZipArchive::EM_AES_256, " = AES-256), readable without the password: ", var_export($z->getFromIndex(0) !== false, true), "\n";'

step "4. RESTORE stack: empty volumes, amoris:backup-restore from the bucket"
dst up -d --wait postgres redis app
dst exec -T app php artisan amoris:backup-restore --force
APP_DST="$(dst ps -q app)"
docker cp docker/prod/drill/fingerprint.php "$APP_DST:/tmp/fingerprint.php"
dst exec -T app php /tmp/fingerprint.php > "$DRILL_DIR/restored.json"

step "5. Compare"
if diff <(python3 -m json.tool --sort-keys "$DRILL_DIR/source.json") <(python3 -m json.tool --sort-keys "$DRILL_DIR/restored.json"); then
    echo "IDENTICAL: every table (rows + MD5) and every file under storage/app (SHA-256); authenticator secret decrypts"
else
    fail "restored data differs from the source"
fi

step "6. The restored store answers"
dst exec -T app php artisan amoris:search-reindex | tail -1
dst up -d --wait
for path in /up /ar /ar/products/amoris-noir-edp /en/products/velvet-rose-edt; do
    printf '%-34s %s\n' "$path" "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:8092$path")"
done
photo="$(curl -s http://localhost:8092/ar/products/amoris-noir-edp | grep -o '/storage/[^"]*\.\(webp\|avif\|jpg\)' | head -n1)"
printf '%-34s %s\n' "${photo:-(no photo url found)}" "$( [ -n "$photo" ] && curl -s -o /dev/null -w '%{http_code}' "http://localhost:8092$photo")"

step "DRILL PASSED $(date -u +%FT%TZ)"
