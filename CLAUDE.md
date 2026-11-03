# AMORIS FRAGRANCE — Project rules for Claude Code

Read this file at the start of every session. It is the contract for how this project is built.

## What we are building
A bilingual (Arabic RTL default, English LTR) e-commerce store for a multi-brand perfume retailer in Iraq.
Cash on delivery only, prices in IQD, manual delivery. Full spec: `docs/SPEC.md` (the client's AMORIS_PROJECT.md).

Source-of-truth documents — read the ones relevant to the current phase BEFORE writing code:
- `docs/SPEC.md` — client requirements (scope is fixed; do not add features outside it)
- `docs/PLAN.md` — phases, deliverables, acceptance criteria
- `docs/DOMAIN.md` — data model, business rules, invariants, security rules
- `docs/DESIGN.md` — the "Foil & Fold" design language, tokens, hard bans, motion and 3D rules
- `docs/TOOLING.md` — plugins, MCP servers, subagents, hooks, model/effort per phase
- `docs/PROGRESS.md` — what is done, decisions made, open issues (you maintain this)

Project Claude Code config in `.claude/`: the `amoris-ui` skill (load it for any storefront UI work), subagents `design-critic`, `security-auditor`, `rtl-a11y-auditor` (use them where the phase prompt says), and hooks (`design-guard.sh` blocks banned UI patterns — fix, never bypass; `format.sh` formats). Never edit the hooks to make a change pass.

## Stack (verify exact versions at bootstrap, then pin them in PROGRESS.md)
Laravel 13 · PHP 8.4+ · Inertia v3 + React 19 + TypeScript (strict) · Laravel React starter kit (Fortify) ·
Filament v5 (Livewire v4) for /admin · Tailwind CSS v4 + shadcn/ui · Motion (default) + GSAP (only where Motion is not enough) ·
Three.js + React Three Fiber + drei (homepage hero only, lazy, client-only) · PostgreSQL 17+ · Redis (queues, cache, sessions) ·
Laravel Queues + Notifications + SMTP · Nginx + PHP-FPM · Docker Compose · Pest · Playwright · Laravel Boost MCP.

## How to work (non-negotiable)
1. **Plan first.** For every phase or non-trivial task: read the relevant docs, then present a plan (files to touch, migrations, tests) and wait for approval before coding.
2. **One phase at a time.** Do not start work belonging to a later phase. If you notice something for later, add it to `docs/PROGRESS.md` → "Later".
3. **Small, verifiable steps.** After each step: run the relevant tests, lint and type-check. Do not claim something works without running it.
4. **Commit per step** with Conventional Commits (`feat(cart): ...`). Never commit secrets or `.env`.
5. **Update `docs/PROGRESS.md`** at the end of every step: done, decisions, deviations, open questions.
6. **Ask, don't assume,** when the spec is ambiguous. Record the question in PROGRESS.md and use the default stated in DOMAIN.md → "Decisions" until answered.
7. **Use Laravel Boost** (`search-docs`) for Laravel/Filament/Inertia/Pest APIs instead of relying on memory. Versions changed recently (Inertia v3, Filament v5, Livewire v4).
8. **Never** disable tests, weaken validation, or lower type strictness to make something pass.

## Autonomy mode
- Default: decide and proceed. Do NOT stop for approval at intermediate "wait" points in prompts.
- Stop ONLY at: (a) ★ gates in PLAN.md (P01b final approval, P07 diff review), (b) irreversible or destructive actions (data loss, deleting work, pushing, changing spec scope), (c) a blocker after 2 failed attempts.
- For every decision you make alone: pick the option best supported by DESIGN.md/DOMAIN.md/SPEC.md, use the relevant subagent as reviewer when it is a design or security decision, and log it in PROGRESS.md "Decisions log" with one-line reasoning so I can reverse it later.
- Keep option B ready but unbuilt: write it down, don't implement it.
- Reports: only at phase end or at a stop point. One concise table + what needs my eyes. No progress narration.
- Token discipline: read only the docs a step needs, don't re-read files already in context, no repeated full test runs when a targeted run proves the change; full gates once before each commit.

## Architecture rules
- Storefront = Inertia + React pages under `resources/js/pages/store/**`. Admin = Filament panel at `/admin`. They do not share UI code.
- **Admins and customers are separate guards and tables** (`admins` guard `admin`, `users` guard `web`). A customer account can never reach `/admin`.
- Business logic lives in `app/Actions/*` (single-purpose invokable classes) and `app/Domain/*` services. Controllers and Filament resources stay thin and call Actions.
- All money is **integer IQD** (`unsignedBigInteger`), never float/decimal. Format only in the UI.
- All prices, totals and discounts are **computed on the server**. Never trust prices, totals or stock sent by the client.
- Any write touching stock or orders runs inside `DB::transaction()` with `lockForUpdate()` on the affected rows.
- Use PHP backed enums for statuses (`OrderStatus`, `PaymentStatus`, `Gender`, `Concentration`, `StockDeductionMode`, `DeliveryFeeMode`, `CancelPolicy`).
- **Business rules the spec leaves open are owner-controlled settings** (DOMAIN.md §8–§9), never hard-coded constants. Read them through the typed settings classes; behavior-affecting settings are snapshotted onto each order (`rules_snapshot`) so changes never rewrite history. Rules the spec fixes (login to order, COD only, out-of-scope list) are not settings.
- Translatable content: `spatie/laravel-translatable` JSON columns (`ar`, `en`). Admin side via the Filament v5-compatible translatable plugin chosen at bootstrap.
- Images: `spatie/laravel-medialibrary` with responsive conversions (AVIF + WebP, multiple widths). Never serve original uploads on the storefront.
- Authorization through Policies for every model; Filament resources must respect them. Customers can only read their own orders, addresses, wishlist (test this — IDOR).
- Locale is in the URL: `/ar/...` (default) and `/en/...`. `<html lang dir>` set server-side. Inertia SSR enabled for the storefront.

## Frontend rules
- TypeScript strict; no `any`. Shared types in `resources/js/types`. Use Wayfinder route helpers, not hard-coded URLs.
- Tailwind **logical properties only** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). No `ml-`/`mr-`/`left-`/`right-` unless it is genuinely physical. Directional icons flip in RTL.
- Design tokens come from `resources/css/tokens.css` (defined in P01a, frozen in P01b). No hard-coded colors in components.
- Respect DESIGN.md §3 hard bans (no "AI look": rounded card grids, gradients/gradient text, glassmorphism, generic fonts, bouncy motion, emoji, marketing clichés). Never letter-space Arabic. All copy goes through translations in both languages.
- Visual work is not done until you have screenshotted it (390 and 1440, AR and EN) and looked at the images yourself.
- Gender color coding is applied via `data-gender="men|women|unisex"` and CSS variables, never by editing product images.
- Every animation respects `prefers-reduced-motion` (use Motion's `useReducedMotion` / a shared `useMotionSafe` hook).
- 3D code is lazy-loaded, client-only (`<ClientOnly>` / dynamic import), never in the SSR bundle, with a static fallback.
- No videos in the storefront. No component libraries other than shadcn/ui unless approved.
- Accessible by default: semantic HTML, focus states, labels, alt text, keyboard navigation, contrast AA.

## Quality gates (run before every commit)
- `./vendor/bin/pint --test` · `./vendor/bin/phpstan` (Larastan) · `./vendor/bin/pest`
- `npm run lint` · `npm run types` (tsc --noEmit) · `npm run build`
- Phase-specific Playwright specs must pass (`npx playwright test`).

## Commands
All PHP and Node tooling runs in Docker (host PHP lacks pgsql/redis). Run from the repo root.
- Start / stop: `docker compose up -d --wait` · `docker compose stop`. App http://localhost:8080 (`/ar`, `/en`, `/admin`), Mailpit http://localhost:8025, Vite (HMR + dev SSR) on :5173 in the `vite` service.
- App shell: `docker compose exec app bash` · Artisan: `docker compose exec -T app php artisan <command>`
- PHP gates: `docker compose exec -T app ./vendor/bin/pint --test` · `docker compose exec -T app ./vendor/bin/phpstan analyse` · `docker compose exec -T app ./vendor/bin/pest` (PostgreSQL `amoris_test`)
- Frontend gates: `docker compose exec -T app npm run lint` (Vite+ Oxlint/Oxfmt) · `docker compose exec -T app npm run types` · `docker compose exec -T app npm run build` (`npm run build:ssr` adds the SSR bundle)
- E2E: `docker compose run --rm playwright` (stack must be up)
- Production-mode SSR locally: `docker compose stop vite`, then `docker compose exec -T app npm run build:ssr` and `docker compose exec -d app php artisan inertia:start-ssr`
- Boost: `docker compose exec -T app php artisan boost:update` regenerates `.claude/laravel-boost.md`

## Laravel Boost (generated)
Generated by Boost; do not edit by hand.
@.claude/laravel-boost.md

## Out of scope — never build
Online payment, courier integration/tracking, SMS/OTP login, coupons, loyalty, storefront videos, multi-vendor.
