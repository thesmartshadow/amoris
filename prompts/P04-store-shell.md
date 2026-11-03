# Phase 4 — Storefront shell and home page

Read CLAUDE.md, docs/DESIGN.md (final tokens), docs/SPEC.md §3, docs/PLAN.md P4, and look at docs/design/screens/ (the approved design). Load the frontend-design skill if available.

Task: Phase P4 only. Implement the approved direction faithfully — the design-lab components are the source; move them into real components, don't redesign.

Plan first (component tree, shared Inertia props, layouts, which home section types map to which components), wait for approval.

Requirements:
- Layout for AR (RTL) and EN (LTR) with server-set `lang`/`dir`; language switch keeps the current path.
- Header with every item from SPEC §3; sticky + compact on scroll; mobile navigation in a sheet; cart count from shared props.
- Footer and announcement bar from settings.
- Home is rendered from `home_sections` ordered by `sort`; hidden sections and sections with zero products are not rendered (feature test). Static hero image for now — 3D comes in P8.
- 404/500 pages in brand style.
- SSR on; no hydration warnings in the console (check with Playwright).

Verification: Playwright screenshots mobile/desktop × AR/EN compared side by side with docs/design/screens; Lighthouse (mobile) on home ≥ 90 performance; report results. Update PROGRESS.md, commit.
