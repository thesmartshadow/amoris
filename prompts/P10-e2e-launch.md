<!--
MODEL: opusplan   EFFORT: high
START:  /model opusplan   then   /effort high
MODE:   Plan mode first
SKILLS: engineering deploy-checklist (if installed) · MCP: Playwright
BRANCH: phase/10-launch
-->

# P10 — Full E2E and production launch

Read `CLAUDE.md`, `docs/PLAN.md` P10, `docs/DOMAIN.md` §9, `docs/PROGRESS.md`. Plan first, wait for approval.

## A — End-to-end (Playwright), AR + EN, 390×844 + 1440×900
1. Browse home → men's collection → filter → product → change size → add → second product → register → checkout (new address) → success → admin confirms → preparing → completed → marks paid → customer sees updated status/history.
2. Same journey with `commerce.stock_deduction = on_confirm`.
3. Guest cart survives login; out-of-stock size path; customer cancel while allowed; delivery fee unknown → staff sets fee → customer sees updated total.
4. Settings smoke: toggle 3D/intro/motion, digits style, announcement — storefront reflects each.
Run 3× in CI with zero flakes (no arbitrary waits; web-first assertions).

## B — Production
- `docker-compose.prod.yml` separate from dev: nginx (TLS), app (php-fpm, opcache, `optimize`), queue worker (restart policy), scheduler, Inertia SSR server, Postgres (volume, not exposed), Redis (not exposed); non-root containers; healthchecks; log rotation; resource limits sized for a small VPS.
- Deploy script: pull → build → migrate `--force` → cache config/routes/views/events → restart queue + SSR → smoke check; documented rollback (previous image + DB backup point).
- `.env.production.example` with every key documented; secrets never in git.
- Mail: SMTP + SPF/DKIM/DMARC record list for the client's domain; test order email lands in inbox (not spam).
- Backups: spatie/laravel-backup daily DB + media to off-server storage, retention, failure alerts. **Restore drill on a fresh machine**, every step documented in `docs/RUNBOOK.md`.
- Monitoring: uptime, error log channel, failed jobs alert, disk alert.

## C — Handover
- `docs/HANDOVER-AR.md` (Arabic, for owner and staff): products/sizes/prices/stock, home sections and banners, order workflow and payment status, every setting in DOMAIN.md §9 explained with when to change it, staff permissions, what to do if something breaks.
- Validated product import command from the client's sheet (dry-run report first, then import).

DoD checklist with evidence. PROGRESS.md.
