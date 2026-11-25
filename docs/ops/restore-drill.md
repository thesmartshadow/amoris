# Restore drill — results

How: `scripts/backup/restore-drill.sh <image tag>` (docs/RUNBOOK.md §8). Each run starts from empty
volumes, so it proves the backup **and** the restore path with the production images.

## 2026-11-25 — local, MinIO — PASSED

| | |
|---|---|
| Images | `amoris-{app,web,ssr}:local` built from `phase/10a-launch-prep` (be3440e + uncommitted drill files), app image `e46582caccab` |
| Object storage | MinIO `bitnamilegacy/minio:2025.7.23` (MinIO's own images are no longer published) on the Docker bridge, bucket `amoris-backups`, path-style |
| Source stack `amoris-drill-src` | migrations → production seed (owner + reference data) → `amoris:import-products` (the template's three example rows: 2 perfumes, 3 sizes, 2 new brands, 3 photos 1800 px) → the owner given an authenticator app (encrypted column) → a customer registers an address and places an order through `PlaceOrder` with the signed checkout quote (`AM-2026-000001`, 95 000 IQD) → queue drained (photo conversions) |
| Source data | 37 tables; rows: addresses 1, admins 1, brands 2, carts 1, governorates 19, home_sections 7, media 3, notifications 1, order_items 1, order_status_history 1, orders 1, permissions 15, product_variants 3, products 2, role_has_permissions 4, roles 1, settings 37, stock_movements 4, users 1; 39 files under `storage/app` |
| Backup | `php artisan backup:run` → `amoris/amoris-2026-11-25-06-30-17.zip`, 222 KB, 55 entries, **AES-256** (method 259); reading an entry without `BACKUP_ARCHIVE_PASSWORD` fails |
| Restore stack `amoris-drill-dst` | new, empty volumes; same `APP_KEY` and archive password; `php artisan amoris:backup-restore --force` picked the newest archive from the bucket: "Restored: database (37 tables) and 39 files under storage/app." |
| Comparison | **identical**: every table (row count + MD5 of all rows in id order), every file under `storage/app` (SHA-256), and the owner's encrypted authenticator secret decrypts |
| Restored store | `/up` 200 · `/ar` 200 · `/ar/products/amoris-noir-edp` 200 · `/en/products/velvet-rose-edt` 200 · a product photo conversion under `/storage/…/conversions/…-og.jpg` 200 |
| Duration | 1 min 41 s (06:29:21 → 06:31:02 UTC) |

Lessons kept in the runbook:
- the restore needs the **same `APP_KEY`** (encrypted columns: authenticator secrets, recovery
  codes) and **`BACKUP_ARCHIVE_PASSWORD`** — both belong in the owner's password manager;
- restore into an **empty** database (the command refuses otherwise, `--wipe` to override);
- run `amoris:search-reindex` after a restore.

Still to do (P10b): the same drill once on the VPS against the real bucket.
