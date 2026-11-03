# Phase 0 — Bootstrap

Read CLAUDE.md, docs/SPEC.md, docs/PLAN.md (section P0) and docs/DOMAIN.md before anything else.

You are starting the AMORIS project from an empty repository that contains only `CLAUDE.md`, `docs/` and `prompts/`.

Task: complete **Phase P0 only** as defined in docs/PLAN.md.

Before writing any code:
1. Check the current stable versions of: Laravel, the official Laravel React starter kit, inertiajs/inertia-laravel and @inertiajs/react, Filament (must support the Laravel version), Livewire, Tailwind, and a Filament translatable plugin compatible with that Filament major (candidates: lara-zeus/spatie-translatable, outerweb/filament-translatable-fields). Use Packagist/npm and official docs; do not rely on memory.
2. Report any incompatibility (e.g. Filament + Laravel major, Tailwind v4 in both Filament and the storefront, Livewire v4 alongside Inertia) and propose how to resolve it.
3. Present a step-by-step plan: Docker services, packages, config files, the separate `admin` guard + `admins` table, locale routing `/ar` `/en` with server-side `lang`/`dir`, SSR in dev, CI workflow, Playwright smoke test.

Wait for my approval of the plan. Then implement step by step, committing after each step with the quality gates from CLAUDE.md. Install Laravel Boost and run its installer for Claude Code; after that, prefer its `search-docs` tool.

Finish by: filling "Pinned versions" and "Commands" (in CLAUDE.md), ticking P0 in docs/PROGRESS.md, and showing me the DoD checklist from PLAN.md with evidence (command output) for each item.
