# P09 — Findings (audit first, then fixes)

Branch `phase/09-hardening` from main @ c35cb91 (P08). Production build + SSR (`npm run build:ssr`, `inertia:start-ssr`), stack on http://localhost:8080.
Sources: `security-auditor` (whole app), `rtl-a11y-auditor` (all store pages, AR/EN, phone/desktop), axe 4.14.0 via Playwright (`tests/e2e/a11y.spec.ts`), Lighthouse 12.8.2 mobile ×3 (`PHASE=p09 CATEGORIES=… scripts/design/lighthouse_runs.sh`), own SEO review (curl of SSR output).
Severity: Critical / High / Medium / Low. Status column filled during the fix step: ✅ fixed (commit/test) · 📝 justified (reason) · ⏭ P10.

## Security — known before the audit (PROGRESS Later)

| ID | Sev | Location | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| K1 | High | AdminPanelProvider | no multi-factor authentication; owners can run the shop on a password alone (P03 audit I2: required before launch) | Filament app MFA (TOTP + 8 recovery codes), enforced for owners, per-staff flag set by an owner; last-resort reset command; Arabic owner guide | M |
| K2 | High | bootstrap/app.php, nginx | no CSP, HSTS, frame-ancestors, Permissions-Policy (DOMAIN §6.8, P02 audit) | nonce CSP (store: `'nonce' 'strict-dynamic'`; admin: nonce + `'unsafe-eval'` for Alpine/Livewire), HSTS in production, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy, COOP | M |

## Accessibility — axe baseline (`storage/playwright/p09/axe-baseline.txt`)

21 public pages + 8 signed-in pages × AR/EN × 390/1440 (+ AR phone home with the film): **public pages 0 serious/critical**.

| ID | Sev | Page | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| X1 | Serious | header (every page with a cart line) | `label-content-name-mismatch` on `a[aria-label="السلة (1)"]` / `"Cart (1)"` — axe drops the parenthesised count; verified «السلة: 1» / "Cart: 1" pass | label without parentheses | S |
| X2 | Moderate | /cart | `heading-order`: h3 after the h1 | h2 | S |

## SEO (own review, curl of the production build + SSR, 2026-11-22)

| ID | Sev | Location | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| SEO1 | High | routes | `GET /sitemap.xml` → 404 | `/sitemap.xml`: home, collections, listings, brands, categories, products, published policies; both locales with `xhtml:link` hreflang (ar, en, x-default) and `lastmod`; cached, invalidated on catalog/settings save | M |
| SEO2 | Medium | public/robots.txt | static `Disallow:` (empty), no `Sitemap:` line; nginx serves it before Laravel | dynamic `/robots.txt` (absolute `Sitemap:`; non-production → `Disallow: /`); file removed | S |
| SEO3 | Medium | store/home | `/ar` has no canonical, no OG tags, no JSON-LD | canonical + OG + JSON-LD `Store` (name, address, phones E.164, opening hours, `sameAs` socials from StoreSettings) + `WebSite` | S |
| SEO4 | Medium | store-head.tsx, SeoSettings | owner's share image `seo.og_image_path` is never used; only products with photos get `og:image`; no `og:type`, `og:site_name`, `og:description`, `og:locale:alternate`, Twitter card | default share image = owner's upload, else `/og-default.png`; full OG + `twitter:card=summary_large_image` on every indexable page | S |
| SEO5 | Medium | Product media conversions | only AVIF/WebP conversions; WhatsApp/Facebook previews are unreliable with those | `og` JPEG conversion (1200 px) for the first gallery image, used for `og:image` + JSON-LD `image` | S |
| SEO6 | Low | ProductPage::jsonLd | no `sku`, `seller`, `itemCondition`; `image` omitted when the product has no photos | add `sku` per offer, `seller` (the store), `itemCondition` NewCondition | S |
| SEO7 | Low | 404 page | the not-found page prints hreflang alternates to the missing URL and no `noindex` | no alternates + `noindex` on error pages | S |
| SEO8 | Low | ShowProduct / ShowListing | a product or brand that existed but is now inactive answers 404 like an unknown slug | 410 Gone for a known-but-unpublished product/brand (same not-found page) | S |
| SEO9 | Low | account/cart/checkout/auth | `noindex` only as a meta tag rendered by React (absent from 302s and JSON) | `X-Robots-Tag: noindex` header on those routes too (and on `/admin`) | S |
| SEO10 | Low | brand / collection pages | description = the store default for every brand | brand pages use the brand's own description when present | S |

## PROGRESS "Later" items in P09 scope

| ID | From | Item | Plan |
|---|---|---|---|
| L1 | P06 audit L3 | per-account login cap across many IPs | fix (S-rate limits) |
| L2 | P06 audit L3 | email change to a stranger's address sends one mail (20/min per account) | justify / tighten |
| L3 | P06 audit L3 / P10 | `trustHosts` / TrustProxies when the host is known | config via env, prod only |
| L4 | P06 a11y minor 12 | phone hint prints Latin digits whatever `display.arabic_digits` says | fix |
| L5 | P04 | starter-kit residue (`HandleAppearance`, `use-appearance`, `ui/sonner`, `ui/tooltip`) | remove unused / justify |
| L6 | P05 | inline pre-paint scripts + after-paint loader need the CSP nonce | fix with CSP |
| L7 | P02 audit | DOMAIN §6.8 headers not set; `SESSION_SECURE_COOKIE` | fix |
| L8 | P03 | Orders nav badge: one count query per panel render | justify (measure) |
| L9 | P03 audit I2 | owner MFA required before launch | fix |
| L10 | P03 audit I1 | audit trail for admin account changes | fix |
| L11 | P03 audit H2 | SafeLink accepts `/%2F%2Fevil.com` | fix |
| L12 | P04 | phone INP 200 ms on the menu sheet tap | measure / justify |
| L13 | P05 | listing facets = 7 small queries; filter sheet INP 256 ms | measure / justify |
| L14 | P08 stress | storefront.spec flakes at 16 workers with software GL | justify |
| L15 | P03 EN panel (admin EN gap) | Arabic fields keep LTR in the English panel; history notes in the writer's language | fix dir=auto / justify |
| L16 | P03 (admin EN gap) | bell notification stored in Arabic | fix |
| L17 | P02 review → P10 | bulk writes must call `ProductSearchIndexer::reindex()` | fix (guard) |
| L18 | P6 | kit auth pages English-only, unprefixed | verify done |
| L19 | P6 | two_factor_* columns | verify (accepted P06) |
| L20 | P06 | kit components/ui still shadcn look | verify |
| L21 | P08 | lab: content-visibility + intro skip | justify (lab not in production) |

## RTL / accessibility — `rtl-a11y-auditor` (code + SSR GETs; axe baseline above)

| ID | Sev | Page | Issue | Evidence | Fix | Effort |
|---|---|---|---|---|---|---|
| A1 | Moderate | checkout, profile, address form, server phone error | phone hint/error print Latin digits with `display.arabic_digits` on (Later item) | lang/ar.json:384, lang/ar/validation.php:104; checkout.tsx:436, address-form.tsx:94, profile.tsx:153 | example as a placeholder formatted with the digit setting; server message digit-aware | S |
| A2 | Moderate | /checkout | saved-address error has no id / aria-describedby / aria-invalid; focusFirstInvalid finds nothing | checkout.tsx ~381; lib/focus-first-invalid.ts | wire the error to the fieldset + radios, focus it | S |
| A3 | Moderate | search overlay | input `outline-none`, no focus replacement; no `dir="auto"` | search-overlay.tsx:147-157 | focus-visible underline; dir=auto | S |
| A4 | Moderate | /cart, drawer | every Remove button named «إزالة» without the product | cart-lines.tsx:189 | `aria-label` with the product name | S |
| A5 | Moderate | /cart, drawer | steppers/Remove `disabled` while busy → keyboard focus lost; after remove focus → body, nothing announced | cart-lines.tsx ~136/156/184 | aria-disabled while busy; focus next line / heading; announce removal | M |
| A6 | Minor | product gallery, product header | image counters skip `format.number` (Latin digits with arabic_digits) | product-gallery.tsx:191,230,247,262,276; product-header.tsx:43,64 | format.number | S |
| A7 | Moderate | non-GET 419/429/5xx, infrastructure down | no resources/views/errors → Laravel's English default page, no lang/dir | StoreErrorPages.php:28-38 | bilingual static error views (no DB), 419 handler for Inertia POST | M |
| A8 | Minor | cart, done, order, product header, cards | English brand in `<bdi dir=ltr>` without `lang="en"` | product-header.tsx:100 + 6 more | shared `<BrandName>` | S |
| A9 | Minor | address lines, toasts | recipient/area not isolated; raw names in toast strings | address-lines.tsx:31,38; cart-feedback.tsx ~75 | `<bdi>` / isolate() | S |
| A10 | Minor | home skip link | skip link focusable while `#main` is inert under the film cover | night-page.tsx:271; store-layout.tsx ~84 | skip link = skip the film while the cover is up | S |
| A11 | Minor | toast → view cart | drawer opened from a toast; on close focus → body | cart-feedback.tsx:76; cart-host.tsx:48 | onCloseAutoFocus → header cart link | S |
| A12 | Minor | header | count change not announced (except toasts) | site-header.tsx:369 | polite sr-only status «السلة: N» | S |
| A13 | Minor | all | no Arabic system font fallback in the stacks | tokens.css:224-226 | add Segoe UI / Tahoma / Noto Sans Arabic before the generic | S |
| A14 | Minor (verify) | checkout governorate select | Radix Select without dir / DirectionProvider | ui/select.tsx:9 | DirectionProvider per locale | S |

## Lighthouse 12.8.2 mobile ×3 — baseline (production build + SSR; `docs/design/perf/p09/lighthouse/baseline/`)

| Page | Perf (runs) | LCP | TBT | CLS | A11y / BP / SEO |
|---|---|---|---|---|---|
| /ar | 92 (92 92 92) | 2.55 s | 49 ms | 0.005 | 100 / 100 / 100 |
| /en | 93 (93 93 92) | 2.40 s | 38 ms | 0.007 | 96–100 / 100 / 100 |
| /ar/products | 95 (95 95 95) | 2.55 s | 2 ms | 0.001 | 100 / 100 / 100 |
| /ar/collections/men | 96 (96 96; 1 run no score) | 2.33 s | 55 ms | 0.001 | 100 / 100 / 100 |
| /ar/products/tuberose-satin | 95 (95 95 95) | 2.40 s | 0 ms | 0.001 | 100 / 100 / 100 |
| /en/products/tuberose-satin | 97 (97 97 97) | 2.10 s | 0 ms | 0.000 | 100 / 100 / 100 |

| ID | Sev | Page | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| LH1 | Low | /en (film) | `color-contrast` on a `[data-night-word]` span in 2/3 runs: Lighthouse samples the headline mid-reveal (variable weight/opacity in flight); at rest it passes (axe full-motion home: 0) | justify (transient animation frame) | — |
| LH2 | Low | /ar/collections/men | 1/3 runs produced no performance score (Lighthouse run error, not a page error) | re-run in the final pass | — |
