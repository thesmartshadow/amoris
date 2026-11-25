# Deploy and rollback — live test (P10a)

## 2026-11-25 — local, scratch clone — PASSED (after 4 script fixes found by this test)

| | |
|---|---|
| Where | the developer machine (16 cores, Docker 28.5.2, Compose 2.40.3); a **scratch clone** of `phase/10a-launch-prep`, its own compose project `amoris-deploytest` (own volumes, ports 8085/8485) — the dev stack and its images were never touched |
| Scripts under test | `scripts/deploy/{deploy,rollback,lib}.sh` at **907b9ae** (release A) |
| Releases | **A** `907b9ae1b8a4` (branch tip) · **B** `eb3778022096` = A + an additive migration (nullable column `governorates.deploytest_note` **and** a new table `deploytest_notes`) · **C** `0b5df3b80b27`, **D** `e5a901d6f91c` (empty commits, to exercise the image prune). B, C, D exist only in the scratch clone |
| Settings | `.env.production` = `cp .env.production.example`, then its 21 `<…>` settings filled with local test values (STAGING_USER/PASSWORD, APP_KEY, APP_URL=`https://localhost`, APP_DOMAIN, DB/REDIS passwords, MAIL_*, OWNER_*, BACKUP_*, OPS_ALERT_EMAILS) and 5 test-only overrides: `COMPOSE_PROJECT_NAME=amoris-deploytest`, `HTTP_PORT=8085`, `HTTPS_PORT=8485`, `TLS_CERT_DIR=<self-signed localhost cert>`, `MAIL_MAILER=log`. Same key set as the example; mode 600. No value is recorded here |
| TLS | a self-signed `localhost` certificate in `TLS_CERT_DIR`, so nginx served HTTPS and the smoke test went over `https://localhost:8485` |
| Driver | a script that runs the commands below and after each step prints the release files, the running images, HTTP statuses through nginx and the database state (`psql` counts) |

### Preflight with the example copied but not filled

`scripts/deploy/deploy.sh --ref 1608a76aec0a --no-backup` → **exit 1**, nothing started:
`✗ .env.production still has <placeholders>: STAGING_USER STAGING_PASSWORD APP_KEY APP_URL APP_DOMAIN DB_PASSWORD REDIS_PASSWORD MAIL_HOST MAIL_USERNAME MAIL_PASSWORD MAIL_FROM_ADDRESS OWNER_NAME OWNER_EMAIL OWNER_PASSWORD BACKUP_ARCHIVE_PASSWORD BACKUP_S3_KEY BACKUP_S3_SECRET BACKUP_S3_REGION BACKUP_S3_BUCKET BACKUP_S3_ENDPOINT OPS_ALERT_EMAILS`
(before 1608a76 the check let `APP_KEY=<base64:…>` and `OWNER_PASSWORD=<…>` through).

### Run 2 — scripts at 907b9ae (every step exit 0)

HTTP columns: `/up` and `/ar` without credentials, then `/ar`, `/en`, `/admin/login` with the STAGING login (STAGING was on, as on the P10b server).

| # | Command | Running | /up · /ar · /ar · /en · /admin/login | Database after the step |
|---|---|---|---|---|
| 1 | `deploy.sh --ref A --no-backup`, then `dc exec app php artisan db:seed --force` | A | 200 · 401 · 200 · 200 · 200 | column 0 · table 0 · B migration row 0 · owners 1 · governorates 19 |
| 2 | `deploy.sh --ref B` (dump `predeploy-eb3778022096.dump` taken first), then a marker row written on B | B | 200 · 401 · 200 · 200 · 200 | column 1 · table 1 · B row 1 · marker 1 |
| 3 | `echo RESTORE \| rollback.sh --restore-db` | A | 200 · 401 · 200 · 200 · 200 | column 0 · **table 0** · B row 0 · marker 0 · owners 1. Kept: `amoris_pre_rollback_20261125103510` with marker 1 and table 1 |
| 4 | `deploy.sh --ref B` again | B | 200 · 401 · 200 · 200 · 200 | column 1 · table 1 · B row 1 · marker 0 |
| 5 | `rollback.sh` (code only) | **A on B's schema** | 200 · 401 · 200 · 200 · 200 | column 1 · table 1 · B row 1 (B's migration stays, A keeps working) |
| 6 | `deploy.sh --ref B` (roll forward; nothing to migrate) | B | 200 · 401 · 200 · 200 · 200 | unchanged |
| 7 | `deploy.sh --ref C`, `deploy.sh --ref D` | D (previous C) | 200 · 401 · 200 · 200 · 200 | unchanged |

Also at step 1: `nginx -v` in the web container → `nginx/1.30.7`; `curl --http2` over TLS negotiated **HTTP/1.1** (HTTP/2 is off — CVE-2026-123007, PROGRESS).

`.deploy/history` at the end:

```
2026-11-25T10:34:04Z deploy 907b9ae1b8a4 p09-done-9-g907b9ae
2026-11-25T10:35:07Z deploy eb3778022096 p09-done-10-geb37780
2026-11-25T10:35:53Z rollback eb3778022096 → 907b9ae1b8a4 restore-db=1
2026-11-25T10:37:00Z deploy eb3778022096 p09-done-10-geb37780
2026-11-25T10:37:44Z rollback eb3778022096 → 907b9ae1b8a4 restore-db=0
2026-11-25T10:38:46Z deploy eb3778022096 p09-done-10-geb37780
2026-11-25T10:39:48Z deploy 0b5df3b80b27 p09-done-11-g0b5df3b
2026-11-25T10:40:49Z deploy e5a901d6f91c p09-done-12-ge5a901d
```

Image prune after D (`docker images amoris-*`, tags):

| Image | Before the run | After D |
|---|---|---|
| amoris-app | dev local | **dev local** · C D B (A pruned) |
| amoris-web | local | **local** · A B C D |
| amoris-ssr | local | **local** · A B C D |

`:dev` and `:local` (other stacks on this machine) are never candidates. Web and SSR are byte-for-byte the same image for A–D (B changed only a migration; same image id, same creation time), so their tags tie and removing one frees nothing; the rollback target (C) is always kept.

### What the test found (all fixed, each with a test in `tests/Feature/Ops/DeployScriptsTest.php`)

| # | Found | Effect | Fix |
|---|---|---|---|
| 1 | preflight's placeholder pattern refused `…`, `+`, `;` | `APP_KEY=<base64:…>` and `OWNER_PASSWORD=<…>` passed the check: migrations ran with no key, the owner seed was refused later | 1608a76: any setting whose value still holds `<…>`; the error names the keys |
| 2 | the prune kept "the newest three" of **every** `amoris-*` tag | on a machine that also runs the dev stack it counted `:local` and targeted `:dev`/`:latest`, keeping only two releases | 1608a76: only commit tags; current and rollback target always kept |
| 3 | run 1 (scripts at 1608a76), step 3: `docker compose exec -T app php artisan down` ran **before** the RESTORE prompt and forwarded stdin | the piped `RESTORE` was swallowed; `read` hit EOF and `set -e` ended the script — **store left in maintenance mode, nothing rolled back** (`/ar` with the STAGING login → 503) | 907b9ae: ask before any change; EOF = "cancelled — nothing was changed"; docker calls read `/dev/null` |
| 4 | `pg_restore --clean` drops only what the dump holds (checked by hand on the run-1 database with the same command) | after the restore B's new table `deploytest_notes` stayed while its migrations row was gone; B's migration then failed: `SQLSTATE[42P07]: Duplicate table … relation "deploytest_notes" already exists` | 907b9ae: restore into a fresh database (`--single-transaction --exit-on-error`) that takes the store's name; the replaced database is kept as `<db>_pre_rollback_<UTC time>` (RUNBOOK §3) |

### Not covered here (P10b, on the VPS)

The real server (Ubuntu 24.04, 2 vCPU / 4 GB: build memory, or `ship-images.sh` over SSH), Let's Encrypt and the certbot hook, real SMTP, and backups to the real bucket (the encrypted backup/restore path itself: `docs/ops/restore-drill.md`).

### Reproduce

```bash
git clone <repo> /tmp/deploytest -b phase/10a-launch-prep && cd /tmp/deploytest
# release B: commit an additive migration (a nullable column + a new table); C, D: empty commits
cp .env.production.example .env.production && chmod 600 .env.production   # fill every <…>; own COMPOSE_PROJECT_NAME and ports
scripts/deploy/deploy.sh --ref <A> --no-backup && docker compose -f docker-compose.prod.yml --env-file .env.production exec app php artisan db:seed --force
scripts/deploy/deploy.sh --ref <B>
echo RESTORE | scripts/deploy/rollback.sh --restore-db
scripts/deploy/deploy.sh --ref <B> && scripts/deploy/rollback.sh && scripts/deploy/deploy.sh --ref <B>
scripts/deploy/deploy.sh --ref <C> && scripts/deploy/deploy.sh --ref <D>
docker compose -f docker-compose.prod.yml --env-file .env.production down -v   # this project only
```
