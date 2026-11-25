# AMORIS — Operations runbook (P10a)

How the production (and staging) server runs, how to deploy, roll back, back up, restore and
watch it. Commands run on the server in the checkout (`/srv/amoris`) unless said otherwise.

```
            ┌──────────── VPS (2 vCPU / 4 GB) ─────────────────────────────────────┐
 internet → │ nginx :80/:443 ─fastcgi→ app (php-fpm) ──→ postgres (internal only)   │
            │   static /build, /storage        │   └────→ redis (internal only)      │
            │                                  └─http→ ssr (Node, Inertia SSR)      │
            │ queue (queue:work)   scheduler (schedule:work: backups, monitors)     │
            └───────────────────────────────────────────┬─────────────────────────┘
                                                        └→ S3-compatible bucket (encrypted backups)
```

Shorthand used below:

```bash
alias dc='docker compose -f docker-compose.prod.yml --env-file .env.production'
```

| Container | Image | Limit (CPU / RAM) | Notes |
|---|---|---|---|
| nginx | amoris-web:&lt;sha&gt; (nginx 1.30.7, non-root) | 0.5 / 128 MB | ports 80, 443; TLS when certificates exist; STAGING gate |
| app | amoris-app:&lt;sha&gt; (PHP 8.5 FPM, non-root) | 1.5 / 640 MB | 10 FPM workers, opcache, php.ini-production |
| queue | amoris-app | 0.5 / 320 MB | `queue:work`, restarts hourly |
| scheduler | amoris-app | 0.5 / 512 MB | `schedule:work`: backups 03:30, monitor every 5 min, heartbeats |
| ssr | amoris-ssr:&lt;sha&gt; (Node 24, non-root) | 1.0 / 384 MB | server-side rendering |
| postgres | postgres:18.6 | 1.0 / 1 GB | volume `pgdata`, no published port |
| redis | redis:8.10.3 | 0.5 / 320 MB | password, 256 MB `volatile-lru`, AOF, no published port |

Logs: every container logs to Docker's json-file driver, **10 MB × 5 files, rotated** (`dc logs -f nginx`).
nginx's access log has **no query strings and no tokens** (`/ar/reset-password/[token]`), no
Referer. Laravel writes `storage/logs/laravel-YYYY-MM-DD.log` (14 days, warnings and up, personal
data redacted — P09).

---

## 1. New server (once)

1. **VPS**: Ubuntu 24.04 LTS, 2 vCPU, 4 GB RAM, ≥ 40 GB SSD, in or near Iraq/Gulf (latency).
2. **Basics** (as root):
   ```bash
   apt update && apt -y upgrade && apt -y install unattended-upgrades ufw git curl
   fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
   ufw default deny incoming && ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
   ```
   SSH: keys only (`PasswordAuthentication no`), a `deploy` user in the `docker` group.
3. **Docker** Engine + compose plugin from Docker's apt repository (docs.docker.com/engine/install/ubuntu).
4. **Code**: `git clone <repo> /srv/amoris && cd /srv/amoris` (a read-only deploy key).
5. **Settings**: `cp .env.production.example .env.production && chmod 600 .env.production`, fill
   every `<…>`. Generate `APP_KEY` with `docker run --rm amoris-app:<sha> php artisan key:generate --show`
   after the first build, or `echo "base64:$(openssl rand -base64 32)"`.
   **Keep copies of `APP_KEY` and `BACKUP_ARCHIVE_PASSWORD` in the owner's password manager** —
   without them no backup can be restored (encrypted authenticator secrets need the same APP_KEY).
6. **DNS**: `A` record of the domain (and `www`) → the VPS address. Mail records: §5.
7. **First deploy** (STAGING on, P10b):
   ```bash
   scripts/deploy/deploy.sh --ref <release tag> --no-backup
   dc exec app php artisan db:seed --force          # owner (OWNER_*) + permissions, governorates, home layout
   ```
   Production seeding creates **only the owner account** and reference data — no demo catalog,
   no customers (the demo seeders refuse any environment but `local`).
8. **TLS**: §4. **Uptime monitor**: §9. **Test e-mail** before the owner signs in:
   `dc exec app php artisan tinker --execute 'Mail::raw("AMORIS test", fn ($m) => $m->to("<owner>")->subject("AMORIS test"));'`
9. **Owner's first sign-in** (together, on a call): `/admin` → password → the set-up page sends a
   code to the owner's e-mail → scan the QR code → save the recovery codes (`docs/owner/mfa-ar.md`).
   E-mail not working yet? `dc exec app php artisan amoris:admin-mfa-enrol-code <owner e-mail>` prints
   a one-time code on the server (shell access is the proof of identity). Then check the account
   log: the first «تفعيل تطبيق المصادقة» must be the owner's.

## 2. Deploy

Every release is a git tag (or `main`). Images are tagged with the commit (`amoris-app:<sha>`).

```bash
scripts/deploy/deploy.sh --ref v1.0.3
```

It: checks `.env.production` (600, no placeholders) → checks out the release → builds the three
images → dumps the database to `.deploy/predeploy-<sha>.dump` (the newest three are kept, mode 600)
→ maintenance mode → **migrations with the new image** → `settings:clear-cache` → switches the
containers → maintenance off → smoke test through nginx (`/up` 200, `/ar` 200 or 401 on staging).
`.deploy/current`, `.deploy/previous` and `.deploy/history` record releases.

Building on the 4 GB VPS takes a few minutes and most of its memory (the front-end build). To
build on a bigger machine instead:

```bash
# on the developer machine
scripts/deploy/ship-images.sh deploy@<server> v1.0.3
# on the server
scripts/deploy/deploy.sh --ref v1.0.3 --skip-build
```

Migrations are **additive** by convention (new columns nullable or defaulted, nothing renamed or
dropped in the same release that stops using it), so the previous release keeps working on the
new schema — this is what makes a code-only rollback safe.

## 3. Rollback

```bash
scripts/deploy/rollback.sh                    # back to .deploy/previous, code only
scripts/deploy/rollback.sh --to <sha>         # a specific earlier release (its images must exist)
scripts/deploy/rollback.sh --restore-db       # ALSO restore the database dump taken before the bad deploy
```

`--restore-db` asks you to type RESTORE before it changes anything. **Every order, customer and
change since that deploy is lost from the store** — use it only when the new release's migrations
damaged data. Otherwise roll the code back and fix forward. The dump is restored into a fresh
database that then takes the store's database name, so tables the bad release created do not stay
behind (they would make its fixed version's migrations fail). The database it replaced is **kept**
as `amoris_pre_rollback_<UTC time>` — orders placed since the deploy can still be read from it
(`dc exec postgres psql -U amoris -d amoris_pre_rollback_<…>`). Drop it once nothing more is
needed from it: `dc exec postgres dropdb -U amoris amoris_pre_rollback_<…>`. Old images are pruned to the newest three per service; an older release is
rebuilt with `deploy.sh --ref <tag>`.

## 4. TLS (Let's Encrypt)

nginx serves HTTPS as soon as `docker/prod/certs/` (or `TLS_CERT_DIR`) contains `fullchain.pem`
and `privkey.pem`; until then it serves plain HTTP. With certificates: port 80 only redirects to
`https://APP_DOMAIN` and answers ACME challenges and `/nginx-health`; HSTS is sent (nginx for
static files, Laravel for pages).

```bash
# issue (DNS must already point here; nginx running on port 80)
dc --profile tls run --rm certbot certonly --webroot -w /var/www/certbot -d <domain> -d www.<domain> \
   --email <developer e-mail> --agree-tos --no-eff-email
sudo scripts/deploy/certbot-deploy-hook.sh       # copies the certificate for nginx, reloads it
# renew: root crontab, twice a day
17 3,15 * * * cd /srv/amoris && docker compose -f docker-compose.prod.yml --env-file .env.production --profile tls run --rm certbot renew --deploy-hook "true" -q && scripts/deploy/certbot-deploy-hook.sh
```

Behind **Cloudflare** (optional): set `TRUSTED_PROXIES` to Cloudflare's published ranges and use
"Full (strict)" TLS; otherwise every customer shares Cloudflare's address in the rate limits.

## 5. Mail (orders, verification, admin set-up codes)

Use an SMTP service that signs for the domain (Google Workspace, Zoho, Brevo, Postmark, Amazon
SES…). DNS records (the provider gives the exact values):

| Record | Example |
|---|---|
| SPF `TXT @` | `v=spf1 include:<provider> -all` |
| DKIM `TXT <selector>._domainkey` | from the provider |
| DMARC `TXT _dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@<domain>; adkim=s; aspf=s` |

Check with a mail-tester service and real Gmail/Outlook inboxes (UAT checklist): **inbox, not spam**.
The admin set-up code and order e-mails depend on it — mail must work **before the owner's first
sign-in** (or use the console fallback in §1.9).

## 6. STAGING mode (P10b) and go-live (P10c)

`APP_STAGING=true` in `.env.production` → HTTP basic auth (`STAGING_USER` / `STAGING_PASSWORD`)
on everything except `/up`, `/nginx-health` and ACME (nginx for static files, Laravel's
`StagingGate` for everything else), `X-Robots-Tag: noindex, nofollow` on every response,
`/robots.txt` = `Disallow: /`. Change it with `dc up -d app queue scheduler nginx` (re-reads the file).

Go-live: `APP_STAGING=false`, `SEO_INDEXABLE=true`, `dc up -d …`, then check:
`curl -sI https://<domain>/ar | grep -i x-robots` (none), `/robots.txt` lists the sitemap,
Search Console domain property + sitemap `https://<domain>/sitemap.xml`.

## 7. Backups

| What | Where | When | Kept | Protection |
|---|---|---|---|---|
| PostgreSQL dump + `storage/app` (photos: originals + conversions, the owner's share image) | `BACKUP_DISKS=backups` — S3-compatible bucket (`BACKUP_S3_*`), folder `amoris/` | nightly 03:30 Baghdad (`backup:run`), cleanup 03:00 | **14 daily, 8 weekly, 6 monthly** (spatie DefaultStrategy) | AES-256 zip (`BACKUP_ARCHIVE_PASSWORD`), verified after writing; never contains `.env` |
| Pre-deploy dump | `.deploy/predeploy-<sha>.dump` on the server | every deploy | newest 3 | file mode 600 |

- **Alerts**: a failed backup, a failed cleanup, or `backup:monitor` (09:00) finding the newest
  backup missing / older than a day / the bucket over `BACKUP_MAX_STORAGE_MB` → e-mail to
  `BACKUP_NOTIFY_EMAILS` (else `OPS_ALERT_EMAILS`). Successes are silent.
- **Check**: `dc exec app php artisan backup:list`.
- **Run now**: `dc exec app php artisan backup:run` (only the database: `--only-db`).
- **Bucket**: private, its own access key limited to that bucket; lifecycle rules **off** (the app
  prunes). Backblaze B2 / Wasabi / Cloudflare R2 / Hetzner all work (`BACKUP_S3_ENDPOINT`,
  `BACKUP_S3_PATH_STYLE=true` where the provider needs it).

## 8. Restore

On a new or emptied server (same release, same `APP_KEY`, same `BACKUP_ARCHIVE_PASSWORD`):

```bash
dc up -d --wait postgres redis app
dc exec app php artisan amoris:backup-restore            # newest archive on BACKUP_DISKS; asks first
#   --file=amoris/amoris-2026-12-01-03-30-00.zip         a specific archive
#   --archive=/path/local.zip                            a downloaded archive
#   --wipe                                               the database is not empty: drop every table first
dc exec app php artisan amoris:search-reindex
dc up -d --wait
```

It refuses a database that already has tables (unless `--wipe`), extracts only `storage/app/…`
and `db-dumps/…` entries, restores the dump with `psql --single-transaction`, copies the files back,
and clears the settings and application caches.

### Restore drill

`scripts/backup/restore-drill.sh [image tag]` proves it end to end with the production images
and MinIO: a fresh source stack (production seed, the template's example catalog imported with
photos, an owner with an authenticator app, a customer order) → `backup:run` to MinIO → a second
fresh stack restored from the bucket → every table (rows + MD5) and every file under
`storage/app` (SHA-256) compared → the restored store answers. Results: `docs/ops/restore-drill.md`.
Repeat it after any change to backups, storage or the database, and **once on the real server**
against the real bucket (P10b).

## 9. Monitoring

| Check | How | Alert |
|---|---|---|
| Site up, PostgreSQL + Redis answer, scheduler and queue alive | `GET /up` → 200 (`HEALTH_REQUIRE_WORKERS=true`: scheduler heartbeat ≤ 3 min, queue ≤ 15 min) | **external uptime monitor** (below) |
| Failed background jobs (e-mails) | `amoris:monitor` every 5 min | e-mail `OPS_ALERT_EMAILS` with job names (no customer data) |
| Disk below `DISK_ALERT_PERCENT` % or `DISK_ALERT_GB` GB | `amoris:monitor` | e-mail, at most every 6 h |
| Queue backlog over `QUEUE_ALERT_BACKLOG` | `amoris:monitor` | e-mail, at most hourly |
| Backups | `backup:monitor` daily | e-mail (§7) |
| Container health | Docker healthchecks (`dc ps`) | restart policy `unless-stopped` |

**Uptime monitor** (free tier of UptimeRobot or Better Stack): HTTP(S) monitor on
`https://<domain>/up`, every 1–5 minutes, expect status 200 (and keyword `Application up` for a
keyword monitor), alerts by e-mail + the mobile app / SMS to the developer and the owner. `/up` is
open on staging too (no password). Add a second monitor on `https://<domain>/ar` (status 200;
on staging 401 is expected).

Useful commands:

```bash
dc ps                                   # health of every container
dc logs -f --tail 100 app nginx         # live logs
dc exec app tail -n 50 storage/logs/laravel-$(date -u +%F).log
dc exec app php artisan queue:failed    # failed jobs; queue:retry all once the cause is fixed
df -h /                                  # disk
```

## 10. Catalog import

```bash
docker cp catalog.xlsx $(dc ps -q app):/tmp/catalog.xlsx
docker cp photos/ $(dc ps -q app):/tmp/photos
dc exec app php artisan amoris:import-products /tmp/catalog.xlsx --images=/tmp/photos --dry-run --report=/tmp/report.csv
docker cp $(dc ps -q app):/tmp/report.csv .   # send the Arabic report to the client if it has errors
dc exec app php artisan amoris:import-products /tmp/catalog.xlsx --images=/tmp/photos
dc exec app php artisan media-library:regenerate --only=og     # link-preview JPEGs (P09)
```

Rules: rows = sizes; perfume = "Perfume ID" (slug), size = SKU; nothing is written while any row
has an error; re-importing changes nothing; prices update; the stock of existing sizes changes
only with `--update-stock` (through the stock ledger, reason "import"); photos are added only to
perfumes without photos (`--replace-images` replaces them). New brands are created as ordinary
brands — mark the AMORIS house brand in the panel (الماركات → «ماركة أموريس الخاصة»). The template:
`docs/client/amoris-catalog-template.xlsx` (rebuilt by `scripts/client/make_catalog_template.py`).

On a development copy, `php artisan amoris:delete-demo-data` first removes the demo catalog,
customers and orders (refused on staging/production, which never have demo data).

## 11. Admin accounts

| Need | Command / place |
|---|---|
| Owner lost phone **and** recovery codes | `dc exec app php artisan amoris:admin-mfa-reset <e-mail>` (asks a new password; identity checked in person first) |
| Set-up code without e-mail | `dc exec app php artisan amoris:admin-mfa-enrol-code <e-mail>` |
| End every session of an account | panel → Admin accounts → the account → "Sign out all devices" (owner) |
| Who did what | panel → Account change log (owner) |

## 12. Troubleshooting

| Symptom | Look at | Usual cause |
|---|---|---|
| 502 from nginx | `dc ps app`, `dc logs app` | app container restarting (bad `.env.production`, failed `optimize`) |
| `/up` 500 | `storage/logs` (the reason is logged), `dc ps queue scheduler` | a stopped worker (heartbeat), PostgreSQL or Redis down |
| Pages render but late / no HTML before JS | `dc logs ssr` | SSR container down — the store still works client-side |
| No order e-mails | `queue:failed`, `dc logs queue`, mail DNS | SMTP credentials, queue worker stopped |
| Settings change not visible | `dc exec app php artisan settings:clear-cache` | cache from before a deploy |
| Disk full | `docker system df`, `du -sh storage/app/backup-temp` | old images (`docker image prune`), a stuck backup temp folder |
| Deploy smoke test fails | `dc logs --tail 100 app nginx ssr` | then `scripts/deploy/rollback.sh` |

Never run `docker compose down -v` on production: `-v` deletes the database and photo volumes.
