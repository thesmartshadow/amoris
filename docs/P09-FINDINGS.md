# P09 — Findings (audit first, then fixes)

Branch `phase/09-hardening` from main @ c35cb91 (P08). Production build + SSR (`npm run build:ssr`, `inertia:start-ssr`), stack on http://localhost:8080.
Sources: `security-auditor` (whole app), `rtl-a11y-auditor` (all store pages, AR/EN, phone/desktop), axe 4.14.0 via Playwright (`tests/e2e/a11y.spec.ts`), Lighthouse 12.8.2 mobile ×3 (`PHASE=p09 CATEGORIES=… scripts/design/lighthouse_runs.sh`), own SEO review (curl of SSR output).
Severity: Critical / High / Medium / Low. Status column filled during the fix step: ✅ fixed (commit/test) · 📝 justified (reason) · ⏭ P10.

## Security — known before the audit (PROGRESS Later)

| ID | Sev | Location | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| K1 | High | AdminPanelProvider | no multi-factor authentication; owners can run the shop on a password alone (P03 audit I2: required before launch) | Filament app MFA (TOTP + 8 recovery codes), enforced for owners, per-staff flag set by an owner; last-resort reset command; Arabic owner guide | M |
| K2 | High | bootstrap/app.php, nginx | no CSP, HSTS, frame-ancestors, Permissions-Policy (DOMAIN §6.8, P02 audit) | nonce CSP (store: `'nonce' 'strict-dynamic'`; admin: nonce + `'unsafe-eval'` for Alpine/Livewire), HSTS in production, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy, COOP | M |

## Security — `security-auditor` (whole app at c35cb91 + the MFA working tree)

DoD gate: High/Critical = **S1 only** (no admin MFA) → closed by K1. `composer audit`: no advisories. `npm audit --omit=dev`: 0. Full `npm audit`: 4 moderate, all `minimatch` (GHSA-g3hv-75wg-m249, ReDoS) under the `shadcn` 4.23.0 devDependency CLI (build-time only; the only fix offered is `--force` to shadcn@1.0.0).
DOMAIN §6 at audit time: 1–6 PASS (tests named in the report), **7 FAIL** (SEO image = raw original, S11), **8 FAIL** (headers, S2), **9 FAIL** (Secure flag, S3), **10 FAIL** (log bindings / queue payloads, S7/S9).

| ID | Sev | Location | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| S1 | High | AdminPanelProvider | no MFA (= K1) | K1 | M |
| S2 | Medium | nginx default.conf, bootstrap/app.php | only nosniff + Referrer-Policy; no CSP / XFO / HSTS / Permissions-Policy; clickjacking of admin actions possible | = K2 | M |
| S3 | Medium | config/session.php:172 | `secure` defaults to null → no Secure flag in production | Secure by default in production + test | S |
| S4 | Medium | bootstrap/app.php | no trustProxies / trustHosts: Host header poisons canonical/hreflang/redirects; behind a proxy every client shares one IP for the login limits | trusted proxies from env, trustHosts (APP_URL) in production | S |
| S5 | Medium | WithRateLimiting (admin login), FortifyServiceProvider:84 | admin login limited per IP only; customer login per email+IP; no per-account cap across IPs (= Later L1) | per-account limiter on both logins, same generic message | S |
| S6 | Medium | AppAuthentication:52 | `codeWindow = 8` (±4 min, 17 codes valid) + 5 tries/min per account | `codeWindow(1)`; per-account login cap (S5) | S |
| S7 | Low | config/database.php, logging | QueryException messages carry raw bindings (names, phones); log level debug, single file | mask bindings; redact emails/phones in log records; daily channel with retention | S |
| S8 | Low | filament/actions routes | unauthenticated `GET /filament/exports/1/download` → 500 (no exports table) | answer 404 | S |
| S9 | Low | EmailChangedNotice, console schedule | old/new emails in plaintext queue payloads; failed_jobs / reset tokens never pruned | ShouldBeEncrypted; schedule queue:prune-failed + auth:clear-resets | S |
| S10 | Low | LogoutResponse | no history encryption: Back after sign-out on a shared phone restores account pages | encryptHistory on signed-in pages, clearHistory at logout | S |
| S11 | Low | SeoSettingsPage:39-50 | share image stored as the raw original on the public disk (EXIF/GPS kept) | re-encode on save (1200×630 JPEG, metadata dropped) + test | M |
| S12 | Low | Login remember, reset command | remember cookie skips the code for 400 days; whoever has the password enrols first; reset leaves the password | admin remember 7 days; reset command can set a new password and ends sessions; owners e-mailed on MFA disable/reset/recovery use; launch checklist: owner enrols first | S |
| S13 | Low | EditProfile, admin login | self-service email/password change and admin sign-in success/failure not audited | audit both | S |
| S14 | Low | routes/web.php:41,47 | `/search` and listings have no throttle; cookieless clients get a new session key each request | per-IP throttle on search + listings | S |
| S15 | Low (local) | config/inertia.php, compose.yaml | Inertia devtools on whenever APP_ENV=local; LAN serving exposes recorded props (PII) | devtools off unless explicitly enabled | S |
| S16 | Low | HandleAppearance, app.blade.php:13 | unencrypted `appearance` cookie echoed into inline JS (escaped; `dark\` breaks the script) | accept only light/dark/system | S |
| S17 | Low (P10) | nginx, php.ini, backup, OwnerSeeder | `Server: nginx/1.30.6`; display_errors from php.ini-development; backups include .env, unencrypted, local disk; OWNER_PASSWORD not checked | server_tokens off; backups without .env + encryption; owner password rules; production php.ini → P10 | M |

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

## Found while fixing

| ID | Sev | Location | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| N1 | Medium (privacy) | Filament default avatar provider | every admin page loaded `https://ui-avatars.com/api/?name=<admin name>` (third party learns staff names; also blocked by the CSP) | local initials avatar (inline SVG) | S |
| N2 | Moderate (a11y) | lib/focus-first-invalid.ts | after a refused sign-in the focus stayed on `<body>`: the helper looked one frame after onError, before React committed the error (accounts e2e) | look again each frame (≤ 30) | S |
| N3 | Low (SEO) | StoreHead | hreflang `x-default` pointed every page at the home root | x-default = the same page in the owner's default language | S |
| N4 | Low (SEO) | SeoSettings | the owner's default title and share image were stored but never used | share image on every page; default title = share-title fallback | S |

## Resolution (finding → fix / evidence)

Commits on `phase/09-hardening`: fafd66a (audit tooling) · 80f217d (MFA + audit trail) · 8bfaabc (CSP/headers/cookies/proxies) · df78abe, e23ed77, 6e15e11 (rate limits, logs, queues, history, vendor routes) · c56039d (SEO) · 056c60d (a11y, error pages, Later items).

| ID | Status | Fix | Evidence |
|---|---|---|---|
| K1 / S1 | ✅ | Filament app MFA (TOTP + 8 recovery codes), required for owners, per-staff switch (owner only), persistent + print route, reset command, owner e-mails, audit trail | tests/Feature/Admin/AdminMultiFactorTest.php (15), AdminAccountsResourceTest; e2e `signInAdmin` (checkout, csp, settings specs) |
| K2 / S2 | ✅ | SecurityHeaders: nonce CSP (store strict-dynamic, admin + unsafe-eval), XFO DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, HSTS (prod+HTTPS) | SecurityHeadersTest (9); tests/e2e/csp.spec.ts: 0 violations, 3D ready on /ar + men, View Transition, search, admin with Livewire |
| S3 | ✅ | session Secure by default when APP_ENV=production | ProductionConfigTest |
| S4 | ✅ | TrustProxies from TRUSTED_PROXIES, trustHosts in production | ProductionConfigTest |
| S5 / L1 | ✅ | per-account cap across addresses (customers 20/h, admins 10/h; ≤3 per address count; an address refused after 10/5) | AuthSecurityTest, AdminLoginThrottleTest |
| S6 | ✅ | codeWindow(1) | AdminMultiFactorTest |
| S7 | ✅ | RedactPersonalData log tap, masked query bindings | RedactPersonalDataTest, ProductionConfigTest |
| S8 | ✅ | unused Filament download routes → 404 | SecurityHeadersTest |
| S9 | ✅ | ShouldBeEncrypted notifications; prune failed jobs (7 d) + reset tokens | AuthSecurityTest |
| S10 | ✅ | Inertia history encryption on signed-in pages, cleared at logout | AuthSecurityTest |
| S11 | ✅ | share image re-encoded to a 1200×630 JPEG on upload | SettingsAdminTest |
| S12 | ✅ (+P10 step) | admin remember-me 7 d; reset `--new-password`; owners e-mailed on MFA removal/reset/recovery use; **launch: the owner enrols first** | AdminMultiFactorTest; docs/owner/mfa-ar.md §8 |
| S13 | ✅ | own-profile changes, sign-ins and wrong passwords audited | AdminMultiFactorTest |
| S14 | ✅ | `store-search` / `store-browse` throttles, cookieless clients keyed by address | AuthSecurityTest |
| S15 | ✅ | Inertia devtools off unless enabled | SecurityHeadersTest |
| S16 | ✅ | appearance cookie whitelisted | SecurityHeadersTest |
| S17 | ✅ part / ⏭ P10 | server_tokens off; backups without .env/logs; owner password rules — **P10:** production php.ini, off-host encrypted backups (BACKUP_ARCHIVE_PASSWORD), access log without query strings | ProductionConfigTest, OwnerSeederTest |
| npm audit | 📝 | 4 moderate, all `minimatch` (GHSA-g3hv-75wg-m249) under the `shadcn` devDependency CLI — build-time only, `--omit=dev` = 0; the only offered fix is `--force` to shadcn 1.0.0 (breaking) | security-auditor run |
| N1 | ✅ | InitialsAvatarProvider | SecurityHeadersTest |
| N2 | ✅ | focusFirstInvalid retries | accounts.spec.ts |
| N3, N4 | ✅ | StoreHead / StoreShell seo | SeoTest |
| X1 | ✅ | «السلة: N» / "Cart: N" | a11y.spec.ts |
| X2 | ✅ | empty-cart heading h2 | a11y.spec.ts |
| A1 | ✅ | format.text on hints; server message digit-aware | PhoneDigitsTest |
| A2–A6, A8–A14 | ✅ | see 056c60d | a11y.spec.ts (0 serious/critical), code review |
| A7 | ✅ | resources/views/errors/* bilingual, no DB; 419 → back with message | StaticErrorPagesTest |
| SEO1 | ✅ | /sitemap.xml | SeoTest |
| SEO2 | ✅ | /robots.txt (SEO_INDEXABLE) | SeoTest |
| SEO3 | ✅ | home canonical + Store/WebSite JSON-LD from settings (E.164 phones, sameAs) | SeoTest |
| SEO4 | ✅ | full OG + Twitter, owner's share image | SeoTest, curl of SSR head |
| SEO5 | ✅ (photo gate) | `og` JPEG conversion; the demo catalog has no photos, so it is verified in code only until real photos arrive | — |
| SEO6 | ✅ | sku, itemCondition, seller | SeoTest |
| SEO7 | ✅ | error pages noindex, no alternates | curl |
| SEO8 | ✅ | 410 for withdrawn products/brands/categories | ProductPageTest, CatalogListingTest, SeoTest |
| SEO9 | ✅ | X-Robots-Tag | SeoTest |
| SEO10 | ✅ | brand/category descriptions | SeoTest |
| LH1 | 📝 | transient frame of the film headline (at rest: axe 0) | — |
| L2 | 📝 | an e-mail change to a stranger's address sends one store-branded notice (account-write 20/min); kept — one mail per change, no link that acts | — |
| L5 | 📝 | kit appearance residue kept: with a dark OS the body colour changes but store surfaces paint their own; axe colour-contrast in dark mode = 0 on 8 pages. Option B: remove HandleAppearance + use-appearance | dark-axe probe |
| L8 | 📝 | Orders nav badge = one indexed count per panel render; fine at this scale | — |
| L12, L13 | 📝 | phone INP of the menu/filter sheet taps (200/256 ms) — owner verified the phone hands-on at P08 close; Lighthouse listing 95; real-network check in P10 | P08 gate summary |
| L14 | 📝 | the software-GL stress flake appears only at 16 local workers; the full suite at 6 workers passes 39/39 | e2e runs |
| L15, L16 | ✅ | translatable fields write in their language's direction; bell notices in the viewer's language | DashboardAndNotificationsTest |
| L17 | ✅ | `amoris:search-reindex` / reindexAll (the P10 importer ends with it) | ProductSearchIndexTest |
| L11 | ✅ | SafeLink refuses paths decoding to //… or /\… | SettingsAdminTest |
| L18, L19, L20, L21 | ✅ / 📝 | auth pages are under /{locale} (P06); two_factor columns never existed (accepted P06); only ui/sonner + ui/tooltip remain (used by the app shell); the lab is local-only, not in production | routes/auth.php, routes/web.php |

## Re-audit (clean pass, HEAD 056c60d → fixes below)

**rtl-a11y-auditor:** no serious/critical; A1–A14, X1, X2 fixed; axe re-run 6/6 specs, **0 findings at any level** (21 public URLs + 8 signed-in pages × ar/en × 390/1440 + the full-motion home). New minors:

| ID | Sev | Issue | Status |
|---|---|---|---|
| B1 | Minor | focus after Remove could land on the removed button before React committed | ✅ waits (≤ 30 frames) until the removed line's button is gone, then focuses the next Remove or the empty-cart heading |
| B2 | Minor | `lang="en"` hard-coded on brand names | ✅ shared `<BrandName>` (lang/dir only for Latin names) |
| B3 | Minor | stacked polite announcements (removal + header count, toast + header count) | 📝 kept: both are short and polite; the header count is the cart's state, the other says what happened |
| B4 | Minor | 419 message on the first submitted key may not be rendered | ✅ same field mapping as the throttle message (email / cart / checkout / first field) |

**Lighthouse 12.8.2 mobile ×3 — final** (production build + SSR; `docs/design/perf/p09/lighthouse/final/`, all 18 runs scored):

| Page | Perf (runs) | LCP | TBT | CLS | A11y / BP / SEO |
|---|---|---|---|---|---|
| /ar | 92 (91 92 92) | 2.55 s | 53 ms | 0.005 | 100 / 100 / 100 |
| /en | 93 (93 93 93) | 2.40 s | 50 ms | 0.008 | 100 / 100 / 100 |
| /ar/products | 95 (95 95 95) | 2.55 s | 9 ms | 0.001 | 100 / 100 / 100 |
| /ar/collections/men | 95 (95 95 95) | 2.48 s | 70 ms | 0.000 | 100 / 100 / 100 |
| /ar/products/tuberose-satin | 95 (95 95 95) | 2.40 s | 0 ms | 0.002 | 100 / 100 / 100 |
| /en/products/tuberose-satin | 97 (97 97 97) | 2.25 s | 0 ms | 0.002 | 100 / 100 / 100 |

LH1 (transient film-frame contrast on /en) did not recur in the final runs; LH2 (one unscored run) did not recur.

**security-auditor re-audit (HEAD 056c60d): no High or Critical left.** S1 fixed; S2–S16 fixed; S17 production parts deferred to P10 (documented in PROGRESS "Later"). DOMAIN §6 invariants 1–10 PASS (8 with the R4 gap, 10 with the R8 residual, both fixed below). `composer audit` clean, `npm audit --omit=dev` 0, full `npm audit` 4 moderate (shadcn dev CLI, unchanged). New findings, all fixed in the commit after ab665f3:

| ID | Sev | Issue | Fix | Evidence |
|---|---|---|---|---|
| R1 | Medium | wrong authenticator codes fire no Failed event: not counted, not audited, nobody told (5/min per account = ~48 % over 30 days with a stolen password) | code step counted per account; refused after 10 an hour; every wrong code audited (`mfa_challenge_failed`); owners e-mailed at the 5th; cleared on sign-in | AdminMultiFactorTest "re-audit R1" |
| R2 | Medium | 4 addresses × 3 wrong passwords lock an admin out for an hour, repeatable | for accounts with an app only the per-address budget applies at the password step (the code is the barrier); IPv6 counted per /64; the reset command also clears a capped account without an app | AdminMultiFactorTest "re-audit R2", AdminLoginThrottleTest |
| R3 | Medium (cond.) | sitemap cached per Host header (any subdomain passes trustHosts) → Redis growth | sitemap URLs from APP_URL, one cache key per catalog fingerprint; `/sitemap.xml` throttled 30/min; P10: Redis maxmemory + volatile-lru | SeoTest "re-audit R3" |
| R4 | Low | unmatched-URL 404 under FPM had no Content-Type yet → no CSP | CSP when the type is HTML or not set | SecurityHeadersTest "re-audit R4"; curl `/no-such-page` |
| R5 | Low | an invented session cookie bought a fresh per-visitor budget | per-visitor key only when the cookie decrypts to the current session id; else the address | AuthSecurityTest "re-audit R5" |
| R6 | Low | the last recovery code used was not audited | audited (`left: 0`) | AdminMultiFactorTest "re-audit R6" |
| R7 | Low | enrolment and new recovery codes not reported; reset kept the password by default | owners e-mailed on set-up and regeneration; the reset command asks for a new password unless `--keep-password` (owner guide updated) | AdminMultiFactorTest |
| R8 | Low | redaction only on single/daily; production log defaults | tap on stderr/syslog/errorlog too; P10 env: LOG_STACK=daily, LOG_LEVEL=warning, LOG_DAILY_DAYS | ProductionConfigTest |
| R9 | Low | 410 for draft (never public) brands/categories lets drafts be probed | 410 only when it had a published product; else 404 | SeoTest, CatalogListingTest |
| R10 | Info | (a) back() trusted the Referer; (b) tempnam file left per upload; (c) upgrade-insecure-requests without HTTPS; (d) admin needs unsafe-eval (no raw-HTML sinks); (e) IPv6/proxy keying | (a) refused forms go back only to this site; (b) removed; (c) only over HTTPS; (d) noted; (e) /64 + TRUSTED_PROXIES (P10) | AuthSecurityTest "re-audit R10" |

**Follow-ups to the re-audit fixes** (automated commit review of 6c76064 + advisor):

| ID | Sev | Issue | Fix | Evidence |
|---|---|---|---|---|
| R2b | Medium | IPv4 inside IPv6 (`::ffff:a.b.c.d`, NAT64) would share one /64 budget | such addresses count as their IPv4 | AdminMultiFactorTest "re-audit R2" |
| R2c | Medium | with a code step pending, the password limits were skipped for a different submitted email | the password limits always apply to the submitted email | AdminMultiFactorTest "re-audit follow-up" |
| R2d | trade-off | admins with an app have no account-wide cap at the password step (anti-lock-out), so reaching the code step confirms a guessed password | made visible: at 10 wrong passwords in an hour (several addresses) the account log records it and the owners are e-mailed; the code (±30 s, 10 wrong/h, owners told at 5) stays the barrier | AdminMultiFactorTest "re-audit R2 trade-off" |

**Scoped re-check of `056c60d..e3f2921` (security-auditor): no High, Critical or Medium remains; R1–R10 fixed.** Residuals and new points:

| ID | Sev | Issue | Status |
|---|---|---|---|
| N1 | Low (Medium in the automated review) | the "10 wrong passwords" alert used `=== 10` and the exact email: concurrent hits, case or look-alike variants could skip it; the flag outlived a cleared count | ✅ `>=` with an atomic flag on the counter's own key (one normalisation for counter, flag and lookup), cleared with the count on a successful sign-in (AdminMultiFactorTest "re-audit N1", "R2 trade-off") |
| N2 | Low | once an email's account-wide count is spent, an enrolled admin's email is answered "wrong credentials" while others get "too many attempts" → MFA enrolment can be inferred after ~40 counted failures from 4+ addresses | 📝 accepted: it reveals enrolment, not the password, costs a visible attack (the owners are alerted at 10) and is the price of not locking owners out (R2) |
| N3 | Info | `parse_url` reads `https://evil.com\@host/` as host | 📝 not exploitable (browsers normalise the Referer; X-Inertia needs the same origin) |
| R2 residual | Low | customers (7 addresses) and staff without an app (4) can still be capped for an hour | 📝 accepted: a password reset (customers) or an owner-set password (staff) clears it; owners enrol staff who need it |
| R10(e) | Low | other per-IP limits key the full IPv6 address | 📝 accepted for P09; behind the production proxy TRUSTED_PROXIES decides the address (P10) |
