# AMORIS — Delivery plan

Each phase = one Claude Code session (or a few), one git branch `phase/NN-name`, merged only when its **Definition of Done** passes.
Prompts for each phase are in `prompts/`. Never run two phases in one session; `/clear` between phases.

```
P0 Bootstrap ─▶ P1 Design gate ★ ─▶ P2 Domain ─▶ P3 Admin ─▶ P4 Store shell ─▶ P5 Catalog & product
   ─▶ P6 Accounts ─▶ P7 Cart & checkout ★ ─▶ P8 Motion & 3D ─▶ P9 SEO/perf/a11y/security ─▶ P10 E2E & launch
★ = hard gate: needs human approval before continuing
```

## P0 — Bootstrap and tooling
**Goal:** a running, tested, empty skeleton with the right versions.
- Create app with the official Laravel React starter kit (Inertia v3, React 19, TS, Tailwind 4, shadcn). Verify versions with `composer show` / `npm ls`, record in PROGRESS.md.
- Docker Compose for dev: `app` (PHP-FPM 8.4+), `nginx`, `postgres`, `redis`, `mailpit`, `queue` worker, `scheduler`, `node`/vite. Healthchecks.
- Install: Laravel Boost (+ `boost:install` for Claude Code), Pest, Larastan, Pint, Filament v5 (panel at `/admin`, guard `admin`, empty), spatie translatable/medialibrary/permission/settings/backup, Filament translatable plugin compatible with v5 (verify on Packagist).
- Locale routing skeleton `/ar`, `/en`, `<html lang dir>` server-side, Inertia SSR working in dev.
- Playwright installed with one smoke test (AR + EN home loads, `dir` correct).
- GitHub Actions CI: pint, phpstan, pest, tsc, eslint, build, playwright smoke.
- `.claude/settings.json`: allowlist safe commands; hook to run pint/eslint on edited files (optional).
**DoD:** `docker compose up` → `/ar` and `/en` render via SSR; `/admin` login page; CI green; PROGRESS.md has pinned versions.

## P1 — Design gate ★
**Goal:** approved visual identity system before any real page is built.
- Logo/monogram as clean SVG components (from client vector).
- `tokens.css` + Tailwind v4 `@theme` mapping; fonts chosen and self-hosted.
- `/design-lab` (dev-only route) per DESIGN.md §9: tokens, type specimen AR/EN, monogram line-draw, 2–3 hero directions, product card states, product header, buttons/inputs restyled shadcn.
- Playwright screenshot script → `docs/design/screens/*.png` (mobile + desktop × AR + EN).
**DoD:** client/owner picks direction; DESIGN.md updated with final tokens; reduced-motion verified; no hard-coded colors. **Stop and wait for approval.**

## P2 — Domain and data
- Migrations, models, enums, casts, relationships per DOMAIN.md §1. Partial unique index for default address. `pg_trgm` extension + `search_text` + normalizer service (with unit tests for Arabic normalization).
- Factories + seeders: governorates of Iraq, sample brands/products/variants (realistic, both genders), owner admin from env, staff role.
- Policies for every model. Media collections/conversions.
- Order status machine (enum + transition guard) with tests.
**DoD:** `migrate:fresh --seed` clean; unit/feature tests for enums, normalizer, policies, transitions pass; phpstan clean.

## P3 — Admin panel (Filament v5, Arabic RTL default)
- Resources: Brands, Categories, Products (with Variants repeater/relation manager, gallery, AR/EN tabs, flags, SEO fields), Governorates, Customers (read + orders), Orders (status actions using Actions, payment status, history timeline, printable invoice view), Admins (owner only), Roles/permissions (owner only).
- Home builder: Banners, Home sections (visibility, order, manual product picks with sort), announcement bar.
- Settings pages: store info, contact & socials, policies (AR/EN), delivery, low-stock threshold, notification email.
- Dashboard widgets: orders by status, today/week totals, collected cash, latest orders, low stock.
- New-order database notification + queued email to configured address.
**DoD:** feature tests: staff without permission gets 403 on settings/admins; owner can do everything; customer cannot log into panel; creating a product with 3 sizes works end-to-end.

## P4 — Storefront shell
- Layouts (AR/EN), header (all spec items), mobile nav sheet, footer from settings, announcement bar, language switch preserving path, 404/500 pages.
- Home page rendered from `home_sections` (hidden/empty sections not rendered) using approved P1 design. Static hero image for now (3D comes in P8).
- Shared props: locale, cart count, wishlist ids, auth user, settings subset.
**DoD:** Lighthouse mobile ≥ 90 performance on home (no 3D yet); AR/EN screenshots match design gate; empty sections hidden (test).

## P5 — Catalog, search, product page
- Category/gender listing pages with filters (category, brand, price, size, availability) + sort, URL-driven state, pagination/infinite load.
- Search overlay + results page using normalized trigram search (AR/EN). Gender coding in results.
- Product page: gallery (zoom on desktop, swipe on mobile), size selector updating price/stock, quantity, add to cart/wishlist, discount display, notes pyramid, similar products (same gender + family/brand), disabled out-of-stock sizes.
- SEO: localized slugs/meta, JSON-LD Product (offers per variant, IQD), breadcrumbs.
**DoD:** feature tests for filters/search (including Arabic variants like أ/ا, ة/ه); Playwright: open product, change size → price updates, out-of-stock disabled.

## P6 — Customer accounts
- Register (name, email, password), login, logout, forgot/reset by email — starter kit/Fortify, restyled, localized, rate-limited.
- Account: profile + phone, password change, addresses CRUD with default, wishlist, orders list + order detail with status, cancel while `new` (D8).
- Guest cart merge on login/register.
**DoD:** IDOR tests (user A cannot touch B's addresses/orders/wishlist); merge test; Playwright register→login flow AR.

## P7 — Cart, checkout, orders ★
- Cart page/drawer: update qty, remove, server-recomputed totals, stock warnings.
- Checkout (auth required): choose saved address or new one, governorate, notes, delivery fee rule (D2), COD summary, place order with idempotency key.
- `PlaceOrder` Action per DOMAIN.md §3–4 (lock, revalidate, snapshot, decrement, clear cart, number, events). `CancelOrder` restores stock once.
- Success page, customer confirmation email, admin notification.
**DoD:** tests — concurrency (last unit, parallel), double-submit returns same order, tampered price ignored, inactive variant rejected, cancel restores stock exactly once, emails queued. **Human review of the diff before merge.**

## P8 — Motion and 3D
- Implement DESIGN.md §6 signature moments with a shared motion system (`useMotionSafe`, variants file).
- 3D hero per DESIGN.md §7: lazy, gated by capability, static fallback, demand frameloop, off-screen pause.
**DoD:** LCP unchanged vs P4 (±10%); 3D chunk ≤ 250KB gz and not in SSR bundle; reduced-motion and low-end fallback verified in Playwright (emulate media + mobile).

## P9 — SEO, performance, accessibility, security hardening
- Sitemap (both locales, hreflang), robots, canonical, OG images, structured data validation.
- Image pipeline check, caching headers, HTTP/2, font preloading, bundle analysis.
- Accessibility audit (axe via Playwright) AR + EN; keyboard-only checkout.
- Security review against DOMAIN.md §6: headers/CSP, rate limits, upload validation, session config, `composer audit`, `npm audit`, admin 2FA (optional if starter supports).
**DoD:** axe zero serious/critical; Lighthouse mobile ≥ 90 perf / 100 a11y / 100 SEO on home, listing, product; security checklist all ticked.

## P10 — Full E2E and production launch
- Playwright full journeys AR + EN, mobile + desktop: browse → filter → product → cart → register → checkout → success → admin confirms → completes → marks paid → customer sees status.
- Production Docker Compose (separate from dev): nginx (TLS via Certbot/Caddy), app, queue worker (supervised), scheduler, Inertia SSR process, Postgres with volume, Redis. `.env.production` template, `php artisan optimize`, migrations on deploy, zero secrets in repo.
- Backups: `spatie/laravel-backup` DB + media to off-server storage daily; **restore drill** documented and performed once.
- Domain DNS, HTTPS, mail (SPF/DKIM/DMARC for order emails), uptime monitoring, error logging.
- Client data entry (products from client sheets), owner + staff accounts, handover doc in Arabic.
**DoD:** all E2E green on staging; restore drill done; owner signs off.
