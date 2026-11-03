# AMORIS — Progress log (maintained by Claude Code)

## Pinned versions (fill in P0)
| Package | Version |
|---|---|
| PHP | 8.5.12 (Docker `php:8.5.12-fpm-trixie`; host CLI 8.4.24 is not used) |
| Laravel | laravel/framework 13.39.0 (React starter kit @ `98d9b821ba`) |
| inertiajs/inertia-laravel / @inertiajs/react / @inertiajs/vite | 3.7.0 / 3.11.0 / 3.11.0 |
| React / TypeScript | 19.3.1 (pinned ~19.3: R3F 9.8 needs <19.4) / 5.9.3 |
| Filament / Livewire | 5.11.1 / 4.4.8 |
| Tailwind / shadcn | 4.3.4 / new-york style (components.json) |
| Vite+ (vite-plus, vite alias) / laravel-vite-plugin / Wayfinder vite plugin | 1.4.0 / 3.2.0 / 0.1.11 |
| Playwright (@playwright/test + image) | 1.64.1 (`mcr.microsoft.com/playwright:v1.64.1-noble`) |
| PostgreSQL / Redis | 18.6 / 8.10.3 (Docker images) |
| Translatable plugin for Filament | outerweb/filament-translatable-fields 4.1.1 |
| Fortify / Wayfinder / Boost | 1.41.0 / 0.1.23 / 2.10.4 |
| Pest / PHPUnit / Larastan / Pint | 5.3.5 / 13.4.5 / 3.14.0 / 1.32.1 |
| spatie translatable / medialibrary / permission / settings / backup | 6.15.0 / 11.23.11 / 8.3.2 / 3.10.0 / 10.3.3 |
| nginx / Mailpit / Node (image) / Composer | 1.30.6 / 1.33.0 / 24.22.2 / 2.10.3 |

## Phase status
| Phase | Status | Branch | Notes |
|---|---|---|---|
| P0 Bootstrap | 🟡 in progress | phase/00-bootstrap | All gates green locally (lint, types, build, pint, phpstan, pest on pgsql, Playwright, SSR dev+prod). Waiting for kit v2: hooks, TOOLING MCPs, CLAUDE.md Commands. CI written, not run (no remote). |
| P1 Design gate | ⬜ | | |
| P2 Domain | ⬜ | | |
| P3 Admin | ⬜ | | |
| P4 Store shell | ⬜ | | |
| P5 Catalog | ⬜ | | |
| P6 Accounts | ⬜ | | |
| P7 Checkout | ⬜ | | |
| P8 Motion & 3D | ⬜ | | |
| P9 Hardening | ⬜ | | |
| P10 Launch | ⬜ | | |

## Decisions log
<!-- date — decision — reason — who approved -->
- 2026-11-03 — PHP 8.5 in Docker/CI — 8.4 active support ends 2026-12-31; all extensions available — Ali (P0 plan)
- 2026-11-03 — nginx on host port 8080 — port 80 already in use on the dev host — Ali (P0 plan)
- 2026-11-03 — Translatable plugin: outerweb/filament-translatable-fields — native AR/EN tabs; lara-zeus has open bugs #42/#51/#63 on exactly this workflow; re-verify in P3 — Ali (P0 plan)
- 2026-11-03 — Starter kit auth features: registration + password confirmation (+ reset); 2FA, passkeys, email verification removed — spec: no OTP; D5 — Ali (P0 plan)
- 2026-11-03 — Boost guidelines in `.claude/laravel-boost.md`, not appended to CLAUDE.md; Boost/MCP commands run via `docker compose exec -T app` — Ali (P0 plan)
- 2026-11-03 — `tests/` not analysed by PHPStan — level 7 reports 41 errors on Pest closures; level not lowered — Claude (record for review)
- 2026-11-03 — Approved by Ali: PHP 8.5, Boost guidelines file + CLAUDE.md import, Oxlint via Vite+ with lint/types aliases, outerweb plugin, no remote/push — Ali
- 2026-11-03 — Tests run on PostgreSQL `amoris_test` (not sqlite); TestCase refuses to refresh any DB not ending in `_test` — Ali (correction 3a)
- 2026-11-03 — Email verification installed, not enforced globally; owner setting `accounts.require_verified_email`, enforced at checkout in P07 — Ali (correction 3b)
- 2026-11-03 — Vite dev server: no `server.origin` (laravel-vite-plugin turns it into the CORS allow-list and blocked hydration); vite.js run directly with SIGINT so public/hot is cleaned on stop — Claude
- 2026-11-03 — `ProfileController` uses `$request->user('web')` — two guards make `user()` Admin|User for Larastan — Claude

## Open questions for the client
- D1–D8 in DOMAIN.md §8 (confirm or change)
- Original vector logo file?
- Latin or Arabic-Indic digits for prices on the Arabic site?
- Extra categories beyond men/women/unisex?

## Open questions for Ali (P0)
- Kit v2 (`~/Downloads/amoris-kit-v2.zip`) not found on disk; v2 merge, hooks, TOOLING MCPs and the CLAUDE.md Commands/import edits wait for it.

## Later (noticed, belongs to a future phase)
- P6: kit auth/settings pages (/login, /register, /settings/*) are English-only and unprefixed; with APP_LOCALE=ar they render dir="rtl" with English text. Localize and move under /{locale}.
- P4: `resources/js/pages/welcome.tsx` is unused since "/" redirects to /ar; remove with the real store shell.
- P6: users table still has two_factor_* columns from the kit migration (2FA disabled); drop in P6 if unused.
- P07: add owner setting `accounts.require_verified_email` (spatie settings) and enforce it in the checkout flow.
- P10: composer `setup`/`dev` scripts from the kit assume sqlite/host PHP; replace with Docker-based commands.

## Deviations from spec (must be approved)
- Linting: Vite+ (`vp check` = Oxlint + Oxfmt, type-aware) instead of ESLint; `npm run lint` → `vp check`, `npm run types` → `tsc --noEmit`. Approved by Ali 2026-11-03. Formatter ignores *.md, docs/, prompts/, .claude/, .ai/, boost.json.
