# AMORIS — Delivery plan

One phase = one Claude Code session (or a few), one branch `phase/NN-name`, merged only when its **Definition of Done** passes and `/code-review` findings are resolved. Prompts are in `prompts/`; model and effort for each are in `docs/TOOLING.md` and at the top of each prompt.

```
P00 Bootstrap+tooling ─▶ P01a Brand foundation ─▶ P01b Design directions ★ ─▶ P01c Signature experience ★
 ─▶ P01d AMORIS Night (cinematic WebGL) ★
 ─▶ P02 Domain+settings
 ─▶ P03 Admin ─▶ P04 Store shell+home ─▶ P05 Catalog+product ─▶ P06 Accounts ─▶ P07 Cart+checkout ★
 ─▶ P08 Integrate+harden P01c ─▶ P09 Hardening ─▶ P10a Launch prep ─▶ P10b Staging + UAT ─▶ P10c Go-live
★ = hard gate (human approval)     ◆ Photo gate: when real product photos arrive, re-run P01b card screenshots (any phase)
```

## P00 — Bootstrap and tooling
- Verify current versions (Packagist/npm/official docs) and compatibility: Laravel 13 + official React starter kit (Inertia v3, React 19, TS, Tailwind 4, shadcn), Filament v5 + Livewire v4 in the same app, translatable plugin for Filament v5.
- Docker Compose dev: `app` (PHP-FPM 8.4+), `nginx`, `postgres`, `redis`, `mailpit`, `queue`, `scheduler`, `vite`. Healthchecks.
- Packages: Laravel Boost, Pest, Larastan, Pint, Filament v5 (panel `/admin`, guard `admin`, `admins` table), spatie translatable/medialibrary/permission/settings/backup, translatable plugin.
- MCP: Boost, shadcn, Playwright, Chrome DevTools. Plugins per TOOLING.md. Verify the shipped `.claude/` hooks run (needs `jq`).
- Locale routing `/ar` `/en`, server-side `lang`/`dir`, Inertia SSR in dev. Playwright smoke test. GitHub Actions CI.
**DoD:** SSR `/ar` + `/en`, `/admin` login, CI green, hooks proven (show a blocked edit), versions pinned in PROGRESS.md.

## P01a — Brand foundation
- Reconstruct monogram + wordmark as geometric SVG from the raster (DESIGN.md §13); overlay-diff evidence.
- Measure/confirm color, stripe angle and period; contrast table; produce `tokens.css` + Tailwind v4 `@theme`.
- Font specimens (AR + EN, real strings) for 2–3 pairings; self-host the shortlisted files.
- Placeholder bottle silhouettes (SVG) for men/women/unisex.
**DoD:** SVG logo approved by owner (or marked pending), tokens and contrast table in DESIGN.md, specimens screenshotted.

## P01b — Design directions ★
- `/design-lab` (local only): 3 hero directions (DESIGN.md §9), header, product card states, size selector (dieline), product header, buttons/inputs/sheet restyled.
- Playwright screenshots (390×844, 1440×900, AR/EN, reduced motion) → `docs/design/screens/`.
- `design-critic` review loop until APPROVE; owner chooses a direction.
**DoD:** owner approval recorded; fonts and tokens frozen in DESIGN.md; design-guard clean. No storefront pages before this.

## P01c — Signature experience (motion + 3D) ★
- New reference: the AMORIS house bottles (`docs/brand/bottles/`). Measure them (script), write the bottle spec + the **ombré** motif into DESIGN.md.
- `/design-lab/signature` (local only, AR + EN, desktop + mobile): procedural R3F bottles (+ AVIF stills), the unboxing intro, widening Two Boxes hero with ombré panels, scroll story (ScrollTrigger, no scroll-jacking), product card motion + add-to-cart flight + card → product transition, live dev toggles for the `experience.*` settings.
- Budgets (DevTools, 4× CPU): LCP never the canvas and ≤ +10% vs the P01b lab baseline, CLS < 0.05, INP < 200ms, 60fps hero on desktop, 3D chunk ≤ 300KB gz and absent from SSR, motion libs code-split.
- Evidence: progress gallery `docs/design/progress/`, Playwright videos `docs/design/videos/`, `design-critic` loop (≤ 3 rounds).
**DoD:** critic APPROVE, budget table, owner approval at the ★ gate. Lab only — the storefront integration is P08.

## P01d — "AMORIS Night": cinematic WebGL experience ★
- Branch from `phase/01c-signature` (P01c stays unmerged); reuse its bottle measurements, logo, tokens, tiers and dev toggles.
- DESIGN.md §6/§10 → "Cinematic rules" (rich choreography, §3 bans kept, performance via tiers). New read-only agent `creative-director` (7 scores 1–10, gate ≥ 8, names the 3 weakest moments).
- `docs/design/REFERENCES.md` (teardown of 6–8 award-level WebGL sites) and `docs/design/STORYBOARD.md` (shot list S0–S4 with ms, easing, camera, light, DOM text, reduced/mid/low) — creative-director ≥ 8 before code.
- `/{ar|en}/design-lab/night`: S0 monogram filament preloader, S1 3D unboxing, S2 Two Worlds seam + pour, S3 Lenis/ScrollTrigger camera story + notes clouds, S4 AMORIS Collection plinths. drei transmission glass, Lightformer studio, tier-gated post. Tiers HIGH / MID / LOW via detect-gpu; reduced motion; SSR AVIF poster as LCP.
- Budgets: LCP no worse than P01c, CLS < 0.05, INP < 200 ms, HIGH ≥ 60 fps desktop, MID ≥ 45 fps mid-phone profile, no long task > 50 ms during interaction, 3D+post ≤ 450 KB gz after LCP — DevTools traces on a real GPU.
- Evidence: real-GPU videos `docs/design/videos/p01d/` (desktop AR + EN, mobile MID, LOW, reduced), 100 ms frame strips of unboxing / seam / pour, progress gallery; creative-director + design-critic loop (≤ 3 rounds).
**DoD:** all creative-director scores ≥ 8, design-critic no defects, budget table per tier, chrome://gpu summary, owner approval at the ★ gate. Lab only.

## P02 — Domain, data and settings
- Migrations/models/enums/policies per DOMAIN.md §1–§3; `pg_trgm` + normalizer; order state machine; PostgreSQL order-number sequence.
- **Settings layer** per DOMAIN.md §9: typed groups, defaults, caching, audit table, `rules_snapshot` builder.
- Factories/seeders (governorates, sample catalog, owner from env, staff role).
**DoD:** `migrate:fresh --seed` clean; tests for normalizer, transitions, policies, settings defaults + audit; `security-auditor` pass on policies.

## P03 — Admin panel
- Resources: catalog, orders (actions via domain Actions, set delivery fee, mark paid, history, printable view), customers, governorates, admins/roles (owner), banners, home sections, announcement.
- **Settings pages** for every group in DOMAIN.md §9 with Arabic help text explaining trade-offs; owner-only by default.
- Dashboard widgets; new-order database notification + email.
**DoD:** permission tests (staff vs owner vs customer); setting change audited and reflected on the storefront after cache bust; product with 3 sizes via form test.

## P04 — Storefront shell and home
- Layouts, header, footer, announcement, language switch, 404/500; home from `home_sections` (hidden/empty not rendered); static hero from approved direction.
**DoD:** screenshots match P01b; Lighthouse mobile ≥ 90 performance; no hydration warnings; `rtl-a11y-auditor` + `design-critic` pass.

## P05 — Catalog, search, product page
- Listings + filters + sort (URL state), search overlay + page (normalized trigram), product page (gallery, size selector, qty, cart/wishlist, notes, similar), SEO + JSON-LD.
**DoD:** filter/search tests incl. Arabic variants; Playwright size-switch flow AR/EN mobile.

## P06 — Customer accounts
- Fortify auth restyled/translated, profile/phone, addresses, wishlist, orders + detail, cancel per `orders.customer_cancel_until`, guest-cart merge.
**DoD:** IDOR tests; merge tests; Playwright register/login AR mobile.

## P07 — Cart, checkout, orders ★
- Cart, checkout (auth), `PlaceOrder`, `ConfirmOrder` (handles `on_confirm` stock mode), `CancelOrder`, delivery fee modes, idempotency, emails after commit.
**DoD:** all DOMAIN.md §3–§4 tests incl. real concurrency, both stock modes, settings changed mid-life don't affect existing orders; `security-auditor` pass; human diff review.

## P08 — Integrate + harden P01c
- Move the P01c lab work (motion module, intro, hero, scroll story, card motion, 3D bottles) into the real storefront pages; wire the dev toggles to the real `experience.*` settings (P02); real product images instead of stills where they exist.
**DoD:** LCP within +10% of P04 baseline, CLS < 0.05, INP < 200ms, 3D chunk ≤ 300KB gz, not in SSR bundle; reduced-motion + mobile fallback proven; `design-critic` pass.

## P09 — SEO, performance, accessibility, security
- Audit first (findings list), then fixes. Sitemap/hreflang/JSON-LD, caching, images, axe AR/EN, keyboard checkout, CSP/headers/rate limits/uploads/audits.
**DoD:** Lighthouse mobile ≥ 90 / 100 / 100 (perf/a11y/SEO) on home, listing, product; axe zero serious; `security-auditor` zero High/Critical.

## P10a — Launch prep (no server needed)
- **Admin MFA, owner decisions:** enrolment (first time and after any reset) needs a one-time code e-mailed to the admin's own address (short TTL, single use, throttled, audited) — a password alone never binds an authenticator; "remember this device for 30 days" (signed, httpOnly, Secure cookie bound to admin + device; revoked on password change, MFA reset, owner "sign out all devices"); staff MFA per person, default ON for new staff; docs/owner/mfa-ar.md in simple Arabic.
- `docker-compose.prod.yml`: nginx (TLS-ready, rotated access/error logs, no query strings logged), app (php-fpm, php.ini-production, opcache, optimize), queue worker, scheduler, Inertia SSR; Postgres + Redis not exposed; non-root, healthchecks, limits for 2 vCPU / 4 GB. **STAGING switch** (one env flag): HTTP basic auth on everything + `X-Robots-Tag: noindex` + robots `Disallow: /`, tested. `.env.production.example` documented.
- Deploy + rollback scripts, `docs/RUNBOOK.md`; health endpoint, failed-jobs + disk alerts, uptime instructions.
- Backups: DB + media to S3-compatible storage, encrypted, 14 daily / 8 weekly / 6 monthly, failure alerts; **restore drill** locally against MinIO into a fresh stack, documented.
- Product importer (owner decision, P04 start): `php artisan amoris:import-products <file> --dry-run` — rows = sizes, idempotent by SKU, images from a folder, opening stock through StockLedger (reason import), row-by-row Arabic error report, ends with the search reindex; no admin UI. Client template `docs/client/amoris-catalog-template.xlsx` + `docs/client/CLIENT-CHECKLIST-AR.md`.
- QA: `docs/QA-PLAN.md` + `docs/client/UAT-CHECKLIST-AR.xlsx` (devices, flows, edge cases, severity, exit criteria); `docs/HANDOVER-AR.md`.
- Full Playwright journeys AR + EN, phone + desktop, both stock modes — 3 runs, zero flakes.
- `amoris:delete-demo-data` (dev only); production seeding creates only the owner.
**DoD:** gates + CI green; restore drill documented; E2E 3× without a flake; merged, tag `p10a-done`.

## P10b — Staging + UAT (on the VPS)
- Deploy as **password-protected, noindex STAGING** on the VPS (STAGING flag on); TLS; mail DNS (SPF, DKIM, DMARC); off-host backups live + one restore from the real bucket.
- Staging starts clean (production seed: owner + reference data only). Mail works first; the owner signs in and enrols (e-mailed code; `amoris:admin-mfa-enrol-code` as fallback); import the real catalog (`--dry-run`, fix, import, reindex, og images).
- Manual UAT with the owner/staff on real devices (UAT-CHECKLIST-AR); fix blockers and majors; real-network phone measurement (×3 telemetry incl. menu/filter sheet INP).
- **Core flows over HTTPS on the real staging domain (P10a-fixes):** the flows of `tests/e2e/lan-preview.lan.spec.ts` — sign in from the sign-in page and from checkout, every account section by tapping the strip (overview, orders, addresses, wishlist, profile), sign out, add to cart, place an order — pass against the staging URL (basic auth) with the production profile: `window.isSecureContext === true`, account pages arrive with `encryptHistory` on (history entries stored encrypted), no page errors, no network-error toast. Adapt the product slug to the real catalog; `AMORIS_LAN_PREVIEW` must be unset (it is ignored in production anyway). Every automated run before staging used localhost or a LAN address, never the real domain over TLS.
**DoD:** UAT exit criteria met (zero blockers, zero majors in checkout/orders); owner sign-off.

## P10c — Go-live
- STAGING flag off (indexable), final DNS, HSTS; Search Console (domain property, sitemap); WhatsApp link preview check.
- First-week monitoring: uptime, failed jobs, disk, error log, backups, order flow; daily check-in then hand over.
**DoD:** live store, sitemap accepted, one week without a blocker, handover signed.
