<!--
MODEL: opusplan (Opus plans, Sonnet executes)   EFFORT: high
START:  claude --model opusplan --effort high        (or in-session: /model opusplan  then  /effort high)
MODE:   Plan mode (Shift+Tab) before pasting
BRANCH: git checkout -b phase/00-bootstrap
-->

# P00 — Bootstrap and tooling

Read `CLAUDE.md`, `docs/TOOLING.md`, `docs/PLAN.md` (P00), `docs/DOMAIN.md` §1 and §9, and skim `docs/SPEC.md`. The repo currently contains only `CLAUDE.md`, `docs/`, `prompts/` and `.claude/`.

## Goal
A running, tested, empty skeleton on the correct current versions, with the Claude Code tooling working, so every later phase stands on solid ground. Nothing from later phases.

## Constraints for this folder (read carefully)
- This folder is NOT empty. Never run an installer that requires an empty directory here, never `rm`/overwrite `CLAUDE.md`, `docs/`, `prompts/`, `.claude/`. Create the Laravel app in a temporary sibling folder, then move its files in, then verify our files are untouched (`git diff --stat`).
- `php artisan boost:install` writes its own guidelines into `CLAUDE.md` and may touch `.claude/` / `.mcp.json`. Before running it, commit. After it, diff: our rules must remain intact (Boost guidelines may be added in their own section). Do NOT gitignore `CLAUDE.md`.
- Detect the OS/shell first. The hooks are bash + `jq`; on Windows they need WSL or Git Bash — tell me if that is missing.

## Step 1 — Research (no installs yet)
Check current stable versions and compatibility from Packagist, npm and official docs (not memory):
- Laravel 13 and the **official** Laravel React starter kit (what it ships: Inertia version, React, TS, Tailwind, shadcn, Fortify, Wayfinder, SSR setup).
- Filament (latest major supporting Laravel 13) and the Livewire major it requires; confirm Livewire and Inertia coexist in one app (routes, middleware, asset pipelines, Tailwind v4 in both).
- A Filament translatable plugin compatible with that Filament major (compare lara-zeus/spatie-translatable vs outerweb/filament-translatable-fields: maintenance, features we need — locale switcher, relation managers).
- spatie: laravel-translatable, laravel-medialibrary, laravel-permission (multi-guard with `admin`), laravel-settings, laravel-backup — versions for Laravel 13.
- PostgreSQL and Redis images to use.
Report a version table + every risk/incompatibility with your resolution.

## Step 2 — Plan
Present the plan: Docker services (`app` php-fpm 8.4+ with pgsql/redis/intl/gd or imagick/exif extensions, `nginx`, `postgres`, `redis`, `mailpit`, `queue`, `scheduler`, `vite`), healthchecks, volumes; package list; `admin` guard + `admins` table + Filament panel on that guard; locale routing (`/` → `/ar` by default; `/ar/*`, `/en/*`; `lang`/`dir` set server-side; locale middleware); Inertia SSR in dev; CI workflow; Playwright smoke test; how you will prove the `.claude/hooks` work.
Wait for my approval.

## Step 3 — Implement (commit after each numbered item, quality gates green)
1. Laravel app from the official React starter kit; Docker Compose dev stack; `.env.example` complete.
2. Laravel Boost → `php artisan boost:install` for Claude Code; from now on use its `search-docs` for framework APIs.
3. Pest, Larastan (level ≥ 6 to start), Pint, ESLint/Prettier, `npm run types`.
4. Filament v5 panel `/admin` on guard `admin` (model `Admin`), Arabic as panel default, owner seeded from env vars. Empty dashboard.
5. Spatie packages + translatable plugin installed and configured (no domain models yet).
6. Locale routing + SSR working; a placeholder storefront page at `/ar` and `/en` showing locale and direction.
7. MCP servers: shadcn (`npx shadcn@latest mcp init --client claude`), Chrome DevTools. Confirm Playwright works headless in Docker or on host.
8. Playwright smoke: `/ar` has `dir="rtl" lang="ar"`, `/en` has `dir="ltr" lang="en"`, both server-rendered (check HTML without JS), `/admin/login` loads.
9. GitHub Actions: pint, phpstan, pest (with Postgres service), tsc, eslint, build, Playwright smoke.
10. Hooks proof: create a throwaway file with a forbidden pattern under `resources/js`, show the design-guard blocking it, then delete it.

## Finish
- Fill "Pinned versions" in `docs/PROGRESS.md` and the "Commands" section in `CLAUDE.md` with the real commands.
- Show the P00 DoD checklist from PLAN.md with command output as evidence for each item.
- Suggest (do not apply) anything `claude-code-setup` would add.
