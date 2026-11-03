# Phase 9 — SEO, performance, accessibility, security hardening

Read CLAUDE.md, docs/DOMAIN.md §6, docs/PLAN.md P9, docs/PROGRESS.md.

Task: Phase P9 only. Start with an audit, not fixes: produce a findings list (severity, location, evidence, fix) for each area below, show it to me, then fix in priority order with a commit per fix.

1. SEO: sitemap.xml for both locales with hreflang, robots.txt, canonicals, OG/Twitter tags per page, JSON-LD validity (Product, BreadcrumbList, Organization/Store with address and phones from settings), no indexing of account/cart/checkout/design-lab, 404s correct status codes.
2. Performance: image sizes/srcset/AVIF on all storefront images, font preload/subsetting, route-level code splitting, cache headers and immutable assets, DB query count per page, Redis cache for settings and home sections with invalidation on admin save.
3. Accessibility: axe (via @axe-core/playwright) on home, listing, product, cart, checkout, account in AR and EN; keyboard-only checkout; focus management in sheets/dialogs; color contrast; RTL screen-reader order.
4. Security, against DOMAIN.md §6 one by one with a test or evidence each: authZ/IDOR, guards separation, rate limits, mass assignment, upload validation, CSP and security headers (must not break Vite/Three in production), session/cookie flags, CSRF, error pages not leaking stack traces, `APP_DEBUG=false` in prod config, `composer audit` and `npm audit` clean or justified, admin 2FA if supported by Filament v5 (optional — ask me).

DoD from PLAN.md P9 with numbers. Update PROGRESS.md.
