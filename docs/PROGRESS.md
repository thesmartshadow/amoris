# AMORIS — Progress log (maintained by Claude Code)

## Pinned versions (fill in P0)
| Package | Version |
|---|---|
| PHP | 8.5.12 (Docker `php:8.5.12-fpm-trixie`; host CLI 8.4.24 is not used) |
| Laravel | laravel/framework 13.39.0 (React starter kit @ `98d9b821ba`) |
| inertiajs/inertia-laravel / @inertiajs/react | 3.7.0 / _pending npm install_ |
| React / TypeScript | _pending npm install_ (plan: React ~19.3, TS 5.9.x) |
| Filament / Livewire | 5.11.1 / 4.4.8 |
| Tailwind / shadcn | _pending npm install_ |
| PostgreSQL / Redis | 18.6 / 8.10.3 (Docker images) |
| Translatable plugin for Filament | outerweb/filament-translatable-fields 4.1.1 |
| Fortify / Wayfinder / Boost | 1.41.0 / 0.1.23 / 2.10.4 |
| Pest / PHPUnit / Larastan / Pint | 5.3.5 / 13.4.5 / 3.14.0 / 1.32.1 |
| spatie translatable / medialibrary / permission / settings / backup | 6.15.0 / 11.23.11 / 8.3.2 / 3.10.0 / 10.3.3 |
| nginx / Mailpit / Node (image) / Composer | 1.30.6 / 1.33.0 / 24.22.2 / 2.10.3 |

## Phase status
| Phase | Status | Branch | Notes |
|---|---|---|---|
| P0 Bootstrap | 🟡 in progress | phase/00-bootstrap | Backend, Docker, admin guard, locale routing, Boost done. Blocked on npm install: frontend gates, SSR, Playwright, CI. |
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
- 2026-11-03 — `ProfileController` uses `$request->user('web')` — two guards make `user()` Admin|User for Larastan — Claude

## Open questions for the client
- D1–D8 in DOMAIN.md §8 (confirm or change)
- Original vector logo file?
- Latin or Arabic-Indic digits for prices on the Arabic site?
- Extra categories beyond men/women/unisex?

## Open questions for Ali (P0)
- npm install was blocked by the auto-mode permission classifier; frontend gates, SSR, Playwright and CI wait on it.
- CLAUDE.md is read-only (0444). Pending edits: the P00 "Commands" section and the line `@.claude/laravel-boost.md` (until it exists, the Boost guidelines file is not loaded).
- `docs/TOOLING.md` and the P00 "Constraints for this folder" section do not exist in the kit on disk. Is there a newer kit?
- Should `.serena/` be tracked?
- Test database: kit runs Pest on sqlite :memory:. DOMAIN needs pg_trgm, partial unique indexes and row locks, so P2 tests should run on pgsql (`amoris_testing`).

## Later (noticed, belongs to a future phase)
- P6: kit auth/settings pages (/login, /register, /settings/*) are English-only and unprefixed; with APP_LOCALE=ar they render dir="rtl" with English text. Localize and move under /{locale}.
- P4: `resources/js/pages/welcome.tsx` is unused since "/" redirects to /ar; remove with the real store shell.
- P6: users table still has two_factor_* columns from the kit migration (2FA disabled); drop in P6 if unused.
- P10: composer `setup`/`dev` scripts from the kit assume sqlite/host PHP; replace with Docker-based commands.

## Deviations from spec (must be approved)
- Linting: the starter kit uses Vite+ (`vp check` = Oxlint + Oxfmt, type-aware) instead of ESLint. Plan: keep it, add `npm run lint` → `vp check` and `npm run types` → `tsc --noEmit` aliases so CLAUDE.md gates keep their names. Pending Ali's approval.
