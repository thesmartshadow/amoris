# Phase 10 — Full E2E tests and production launch

Read CLAUDE.md, docs/PLAN.md P10, docs/PROGRESS.md.

Task: Phase P10 only. Plan first, wait for approval.

Part A — E2E (Playwright), AR + EN, mobile (390×844) + desktop (1440×900):
browse home → filter men's perfumes → open product → change size → add to cart → add another product → register → checkout with new address → success page → admin logs in → confirms → preparing → completes → marks paid → customer sees updated status and history. Plus: guest cart survives login; out-of-stock path; cancel by customer while `new` restores stock. Run against a seeded staging-like environment. Zero flaky tests (run 3× in CI).

Part B — Production:
- `docker-compose.prod.yml` separate from dev: nginx (TLS), app (php-fpm, opcache, `optimize`), queue worker with restart policy, scheduler, Inertia SSR server, Postgres (volume, not exposed), Redis (not exposed). Non-root containers, healthchecks, log rotation.
- Deploy script: pull → build assets → migrate `--force` → cache config/routes/views/events → restart queue/SSR → smoke check. Document rollback.
- `.env.production.example` with every key documented, no secrets in git.
- Mail: SMTP config + SPF/DKIM/DMARC records list for the client's domain.
- Backups: spatie/laravel-backup daily for DB + media to off-server storage, retention policy, failure notification. **Perform a restore drill on a fresh machine and document every step.**
- Monitoring: uptime check, error log channel, queue failure alerts, disk space alert.

Part C — Handover:
- `docs/HANDOVER-AR.md` in Arabic for the owner and staff: adding products/sizes/prices/stock, managing home sections and banners, order workflow and payment status, staff permissions, what to do if something breaks.
- Import client product data from the provided sheet with a validated import command (dry-run first, report errors).

Finish with the DoD checklist and evidence. Update PROGRESS.md.
