# AMORIS — Progress log (maintained by Claude Code)

## Pinned versions (fill in P00)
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
| MCP: shadcn / chrome-devtools-mcp | 4.23.0 (devDependency, runs in app container) / 1.12.0 (host, drives local Chrome) |
| Translatable plugin for Filament | outerweb/filament-translatable-fields 4.1.1 |
| Fortify / Wayfinder / Boost | 1.41.0 / 0.1.23 / 2.10.4 |
| Pest / PHPUnit / Larastan / Pint | 5.3.5 / 13.4.5 / 3.14.0 / 1.32.1 |
| spatie translatable / medialibrary / permission / settings / backup | 6.15.0 / 11.23.11 / 8.3.2 / 3.10.0 / 10.3.3 |
| nginx / Mailpit / Node (image) / Composer | 1.30.6 / 1.33.0 / 24.22.2 / 2.10.3 |
| Motion / GSAP / three / @react-three/fiber / drei | not installed (P08); researched 2026-11-03: 14.9.0 / 3.15.0 / 0.187.0 / 9.8.2 / 10.7.9 |

## Phase status
| Phase | Status | Branch | Model/effort used | Notes |
|---|---|---|---|---|
| P00 Bootstrap & tooling | ✅ done (CI not run: no remote) | phase/00-bootstrap → main, tag p00-done | Opus 5.5 (session) | All gates green locally; SSR dev+prod; hooks proven (live block); MCP: Boost, shadcn, Chrome DevTools. |
| P01a Brand foundation | ✅ done | phase/01a-brand → main, tag p01a-done | Opus 5.5 | design-critic APPROVE (round 3). Logo = **reconstruction — pending client vector** (LOGO-QUESTIONS.md). Fonts: Alexandria / Readex Pro / Josefin Sans caps / Alexandria tnum prices. |
| P01b Design directions ★ | ✅ approved 2026-11-03 | phase/01b-design → main, tag p01b-done | Opus 5.5 | **The Two Boxes** approved by Ali; tokens + fonts frozen in DESIGN.md §2/§5; rejected directions' code removed (screenshots kept). |
| P02 Domain & settings | ⬜ | | | |
| P03 Admin | ⬜ | | | |
| P04 Store shell | ⬜ | | | |
| P05 Catalog | ⬜ | | | |
| P06 Accounts | ⬜ | | | |
| P07 Checkout ★ | ⬜ | | | |
| P08 Motion & 3D | ⬜ | | | |
| P09 Hardening | ⬜ | | | |
| P10 Launch | ⬜ | | | |
| ◆ Photo gate | ⬜ open | | | waiting for real product photos (≥12 photos, ≥4 brands): re-run card/hero screenshots, check backdrop/floor shadow, featured-frame crop (object-contain) |

## Performance baseline (from P04)
| Page | LCP | CLS | INP | JS (gz) |
|---|---|---|---|---|

## Decisions log
<!-- date — decision — reason — who approved -->
- 2026-11-03 — PHP 8.5 in Docker/CI — 8.4 active support ends 2026-12-31; all extensions available — Ali (P0 plan)
- 2026-11-03 — nginx on host port 8080 — port 80 already in use on the dev host — Ali (P0 plan)
- 2026-11-03 — Translatable plugin: outerweb/filament-translatable-fields — native AR/EN tabs; lara-zeus has open bugs #42/#51/#63 on exactly this workflow; re-verify in P3 — Ali (P0 plan)
- 2026-11-03 — Starter kit auth features: registration + password confirmation (+ reset); 2FA, passkeys, email verification removed — spec: no OTP; D5 — Ali (P0 plan). Superseded: email verification restored, not enforced (correction 3b)
- 2026-11-03 — Boost guidelines in `.claude/laravel-boost.md`, not appended to CLAUDE.md; Boost/MCP commands run via `docker compose exec -T app` — Ali (P0 plan)
- 2026-11-03 — `tests/` not analysed by PHPStan — level 7 reports 41 errors on Pest closures; level not lowered — Claude (record for review)
- 2026-11-03 — Approved by Ali: PHP 8.5, Boost guidelines file + CLAUDE.md import, Oxlint via Vite+ with lint/types aliases, outerweb plugin, no remote/push — Ali
- 2026-11-03 — Tests run on PostgreSQL `amoris_test` (not sqlite); TestCase refuses to refresh any DB not ending in `_test` — Ali (correction 3a)
- 2026-11-03 — Email verification installed, not enforced globally; owner setting `accounts.require_verified_email`, enforced at checkout in P07 — Ali (correction 3b)
- 2026-11-03 — Vite dev server: no `server.origin` (laravel-vite-plugin turns it into the CORS allow-list and blocked hydration); vite.js run directly with SIGINT so public/hot is cleaned on stop — Claude
- 2026-11-03 — Kit v2 merged; compose service `node` renamed `vite` (PLAN P00) — Ali
- 2026-11-03 — Hooks on: format.sh adapted to Vite+ (Oxfmt/Oxlint) + Pint via the app container; design-guard unchanged and proven live — Ali
- 2026-11-03 — pnpm-workspace.yaml (kit leftover) removed: project uses npm; it made `shadcn mcp init` try pnpm — Claude
- 2026-11-03 — MCP versions pinned (shadcn 4.23.0, chrome-devtools-mcp 1.12.0), not @latest — Claude
- 2026-11-03 — Filament panel locale from `app.admin_locale` (default ar), independent of the storefront default — Claude (v2 P00)
- 2026-11-03 — Owner admin seeded from OWNER_* env vars; no default credentials — Claude (v2 P00)
- 2026-11-03 — Autonomy mode adopted (CLAUDE.md) — Ali
- 2026-11-03 — Fonts self-hosted from upstream google/fonts, re-subset keeping all OpenType features (Google CDN subsets drop tnum) — Claude
- 2026-11-03 — Logo reconstructed from geometry (scripts/brand/logo.py); wordmark A kept at measured 61° (monogram 64°); ambiguous details → simpler form, listed in docs/design/LOGO-QUESTIONS.md — Claude
- 2026-11-03 — Tokens: --foil-500 #c8a588 with shadow/highlight stops, stripe 27°/7px/3.5%, not mirrored in RTL; DESIGN §1 contrast corrected (gold on ivory 2.13) — Ali (approved measurements)
- 2026-11-03 — Fonts: Alexandria (AR display) + Readex Pro (text, AR + EN) + Josefin Sans caps (Latin labels) + Alexandria tabular digits for prices — design-critic hybrid; Readex has no tnum, Reem Kufi collapses word spaces. Option B (unbuilt): A1 as specimened (Lexend Zetta labels) — Claude, critic-reviewed
- 2026-11-03 — Kit's Bunny-hosted Instrument Sans and @fonts removed (third-party request; replaced by self-hosted fonts) — Claude
- 2026-11-03 — Logo: inner legs keep the square end above the base per the brief (critic round 2 pixel profile; flush-to-base variant = option B); tagline uniform tracking between measured middots (IoU 0.304; raw centres 0.342 but uneven = option B); critic's "feet 2–3px short" not adopted (refit 0.204 H matches the pixel map) — Claude, critic-reviewed
- 2026-11-03 — Gender tints raised to ≥1.2:1 vs ivory (men navy-600 12%, women wine-900 10%, unisex foil-500 29%); unisex line → foil-ink; field borders via --line-on-field (≥3:1) — Claude, critic-reviewed
- 2026-11-03 — Minimum wordmark width 112px (96px fills in at DPR 1) — Claude, critic-reviewed
- 2026-11-03 — Translations: lang/{ar,en}.json shared by Laravel and React (useT), parity test — Claude
- 2026-11-03 — P01b Step 1 decided in autonomy mode: all three directions built for comparison; recommendation The Two Boxes (identity = navigation); option B: Unfold (its cover could later layer onto Two Boxes) — Claude, to be confirmed at the ★ gate
- 2026-11-03 — Store UI primitives built on Radix in components/store/ui instead of editing the kit's components/ui (still used by kit pages until P06) — Claude
- 2026-11-03 — Two Boxes spine uses the unisex ink field + foil line, so «للجنسين» lives on the spine — Claude
- 2026-11-03 — ★ P01b approval: home direction **The Two Boxes**, as presented in docs/design/P01B-GATE.md, including the two deviations (whole-panel link with lifting bottles instead of a widening panel; side-by-side boxes at 390). DESIGN.md §2 tokens and §5 fonts frozen; §4/§8/§9/§10 updated. Unfold (option B) and Monogram Object removed from code — recoverable from commit 320e7a9 — Ali
- 2026-11-03 — `ProfileController` uses `$request->user('web')` — two guards make `user()` Admin|User for Larastan — Claude


## Open items with the client
- Original vector logo (today: raster mockup only → logo is a reconstruction pending approval).
- Product photos (≥ 1600px, white/transparent background, consistent angle).
- Product data sheet (names AR/EN, brand, sizes, prices, stock, notes).
- Policies text (exchange, returns, cancellation, privacy) AR/EN.
- Initial values for the settings in DOMAIN.md §9 (all have safe defaults; the owner can change them anytime).
- Extra categories beyond men/women/unisex?

## Later (noticed, belongs to a future phase)
- Ali: install the TOOLING.md §2 plugins from inside Claude Code (`/plugin install ...`); run `claude-code-setup` once after P00 for suggestions.
- Ali: approve the project MCP servers (laravel-boost, shadcn, chrome-devtools) the first time `claude` starts in this folder.
- CI: add a GitHub remote and push to get the first real CI run (workflow checked with actionlint only).
- P03: re-verify outerweb/filament-translatable-fields for relation managers and the locale-switcher need named in v2 P00 (lara-zeus is the fallback).
- P02: `/` redirect and x-default should read `display.default_locale` (DOMAIN §9) instead of config('app.locale').
- P6: kit auth/settings pages (/login, /register, /settings/*) are English-only and unprefixed; with APP_LOCALE=ar they render dir="rtl" with English text. Localize and move under /{locale}.
- P4: `resources/js/pages/welcome.tsx` is unused since "/" redirects to /ar; remove with the real store shell.
- P6: users table still has two_factor_* columns from the kit migration (2FA disabled); drop in P6 if unused.
- P04: the language switch must preserve the current path (lab links to the other locale's home); header nav/action links are placeholders in the lab.
- P04/P08: run the monogram line-draw and the unfold cover once per session and honour experience.motion_level / enable_intro_animation (lab plays them on every load; reduced motion already disables them).
- P06: the kit's own components/ui (dashboard/settings) keep the shadcn look until the account pages are rebuilt on components/store/ui.
- ◆ Photo gate: the featured home card frame is ≈0.67 (not 4:5) at 1440 — real 4:5 photos need `object-contain` on the tint backdrop; re-check with real photos (critic round 3, W2).
- P05: with Arabic-Indic digits the zero ٠ looks like a dot — size lists (٦٠ · ١٠٠) need another separator («،» or a hairline) in that mode (critic round 2).
- P02/P07: owner setting `accounts.require_verified_email` (DOMAIN §9, default off) defined in P02, enforced at checkout in P07.
- P10: composer `setup`/`dev` scripts from the kit assume sqlite/host PHP; replace with Docker-based commands.

## Deviations from spec (must be approved)
- P01b / Two Boxes — **approved by Ali 2026-11-03** (recorded in DESIGN.md §4/§9):
  - DESIGN §9 says a panel *widens* on hover/focus → built as a whole-panel link whose bottles lift (layout-stable, transform-only motion).
  - DESIGN §4 says mobile panels *stack* with the spine band between → built side by side with the spine band below, so products reach the first viewport at 390 (critic round 1).
- Linting: Vite+ (`vp check` = Oxlint + Oxfmt, type-aware) instead of ESLint; `npm run lint` → `vp check`, `npm run types` → `tsc --noEmit`. Approved by Ali 2026-11-03. Formatter ignores *.md, docs/, prompts/, .claude/, .ai/, boost.json.
