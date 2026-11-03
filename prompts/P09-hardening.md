<!--
MODEL: opus   EFFORT: xhigh
START:  /model opus   then   /effort xhigh
MODE:   Plan mode first (audit-only first)
AGENTS: security-auditor, rtl-a11y-auditor, design-critic · MCP: Chrome DevTools, Playwright
BRANCH: phase/09-hardening
-->

# P09 — SEO, performance, accessibility, security

Read `CLAUDE.md`, `docs/DOMAIN.md` §6, `docs/PLAN.md` P09, `docs/PROGRESS.md`.

## Step 1 — Audit only (no fixes)
Run in parallel where possible: `security-auditor` (whole app), `rtl-a11y-auditor` (home, listing, product, search, cart, checkout, account; AR/EN; mobile/desktop), Chrome DevTools traces + Lighthouse (home, listing, product), and your own SEO review. Produce one findings list: ID, area, severity, location, evidence, fix, effort. Wait for me to prioritize.

## Step 2 — Fix in priority order (commit per fix, test per fix)
- **SEO**: sitemap (both locales, hreflang, lastmod), robots, canonicals, OG/Twitter per page, JSON-LD validation (Product, BreadcrumbList, Store with address/phones from settings), `noindex` on account/cart/checkout/design-lab, correct 404/410.
- **Performance**: srcset/sizes/AVIF everywhere, font preload/subset, route-level code splitting, immutable asset caching, N+1 check, Redis caching of settings/home sections with invalidation on admin save, Inertia prefetch where it helps.
- **Accessibility**: axe zero serious/critical; keyboard-only checkout; focus management; contrast; RTL reading order; meaningful alt text.
- **Security** (each with a test or evidence): DOMAIN.md §6 invariants, CSP that works with Vite/Three in production (nonces or hashes), HSTS, frame-ancestors, Referrer-Policy, Permissions-Policy, cookie flags, rate limits incl. search, upload validation (no SVG uploads unless sanitized), policy rich text sanitized, no debug leakage, `composer audit` / `npm audit`. Admin 2FA if Filament v5 supports it cleanly — ask me first.

## Finish
DoD numbers from PLAN.md P09 with evidence; re-run all three agents for a clean pass. PROGRESS.md.
