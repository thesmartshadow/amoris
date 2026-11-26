## Defects found by this run — all fixed, each with a regression test in the main suite (CI)

| ID | Severity | Found by | What happened | Fix | Regression test |
|---|---|---|---|---|---|
| D-1 | Major (wrong language) | AC-01, Chrome EN | A rate-limited **English** form (sign in, register, reset link, cart, account edits) said «محاولات كثيرة…» in Arabic: Laravel's middleware priority runs the limiter before `SetLocale`, so the refusal was written in the default language. Reproduced live with 6 POSTs to `/en/login`. | `c733f85` — the throttle handler takes the language from the URL, as the 419 handler beside it already did | Pest `AuthSecurityTest` › "a rate-limited English form says so in English" (register, sign in) |
| D-2 | **Blocker** | AD-03 | Every perfume **created or edited in /admin** answered **500** on its store page: the admin saves the empty SEO fields as `{"en": null}`, and `ProductPage` read them through the translatable accessor (a string) into a `?array` parameter (TypeError). The demo catalog (seeded, SEO null) hid it; the real catalog edited by the owner would have broken product by product. | `58de68e` — read per language without fallback (`getTranslation(…, false)`), as the description already was | Pest `ProductPageTest` › "a perfume saved from the admin with empty SEO fields opens…" (red on the old code) |
| D-3 | Major | ED-06 | A dropped connection while adding to the cart (or placing an order, saving an address) showed **nothing** and threw an uncaught "Network error". | `67c3ab7` — Inertia's cancelable `networkError` event shows one toast in the page's language; nothing is sent; the next tap online adds exactly one | e2e `catalog.spec` › "add to cart offline says so, adds nothing; online it adds one" (AR, EN) |
| D-4 | Major (accessibility, WCAG 2.4.7) | KB-CHECKOUT | **No visible keyboard focus** on most store controls (buttons, header links, steppers, cards): in Tailwind v4 `outline-none` sets `--tw-outline-style: none`, and `focus-visible:outline-1` draws with that variable. axe does not check focus styles, so P09's 0 findings missed it. | `1c389e4` — one unlayered `:focus-visible { --tw-outline-style: solid }`; the ring is the designed dark foil on paper (#7a5c3a, checked on screen) | e2e `a11y.spec` › "a control reached with Tab shows a visible focus ring" (red before the build, green after) |
| D-5 | Major (checkout) | HY-EARLY-checkout, every device | A **governorate chosen before checkout hydrated** (a slow phone) was reset by React's hydration to «اختر المحافظة», and «أكّد الطلب» stayed disabled with no message (text fields were kept since P08; the `<select>` was not). Reproduced: before `1`, after `""`. | `c6a7294` — app.tsx records named selects' choices right before hydrating; checkout and the address form take theirs back (`useKeepChosenValue`) | e2e `journeys.spec` › "a governorate chosen before hydration is kept and the order can be placed" (red on the old build: `""`) |
| D-6 | Major (wrong direction) | EM-RENDER, 4 kinds | The **e-mails to the store's people** (new-order alert EM-02, the enrolment code EM-05, security notices, server alerts) used Laravel's default template: `lang="ar"` but no `dir`, so the Arabic read left to right in the mail client. | `6fd216d` — the AMORIS layout the customers' e-mails use (`StaffMail`); the code set apart, left to right | Pest `StaffMailTest` (4 kinds, red on the old template) |
| D-7 | Major (wrong size in the cart) | checking D-5's siblings, after the final run | A **size tapped before the product page hydrated** stayed checked in the page while the store kept the first size: the price did not change, **the first size went to the cart**, and tapping the wanted size again fired nothing (its radio was already checked). Checkout's saved / new address radio had the same gap. | `c5fd219` — `useKeepCheckedRadio`: on mount the checked radio is handed to the size selector / the address choice | e2e `catalog.spec` › "a size tapped before hydration is the size added to the cart" (red on the old build: 65,000) |

D-7 was found after the final machine run (by checking D-5's siblings); it is covered by its own e2e test and the main suite, not by a rerun of `scripts/qa/run.sh`. Checked too, and clean: a throttled *native* POST and a 419 on an English form both answer with the English error page (D-1's siblings); the store's checkboxes are Radix buttons, which do nothing before hydration (no hidden state). Focus rings after D-4, Tab on the navy header and on a paper button at 390 and 1440, AR and EN: `docs/qa/focus-d4/*.png`.

## Coverage — what this run did not cover the way QA-PLAN §2 asks

The machine run covers every customer case (BR, CA, AC, CO, OR, ED-03/05/06/07) on all five columns in both languages. These ran on **desktop Chrome in Arabic only** (store-wide settings, one owner session): CO-03/CO-04 (also English), ED-01, ED-02, ED-04, ED-08, AD-01…AD-04, AD-11…AD-14, ST-01…ST-05; AD-05…AD-10 also ran on the Android phone. QA-PLAN §2 asks the people's UAT for admin on desktop Chrome **and** the owner's Android, and every case on Android + iPhone in Arabic — the tester's sessions still cover those.

## Minors (logged in PROGRESS «Later», not fixed)

- **m-1** Admin (Arabic panel), English left in screen-reader labels: the staff permissions group "Extra permissions", the home-section picker "Product ids", the global-search hint "Press Down arrow to browse results…", Filament's select status "Select an option.".
- **m-2** Filament's empty table reads «لا يوجد البانرات» (should be «لا توجد بانرات»).
- **m-3** Order status words differ between the store («مؤكَّد · تم التسليم · ملغى») and the admin («مؤكد · مكتمل · ملغي»); each side is consistent — the owner may want one vocabulary.
- **m-4** Store cards have no quick add (the card's «اختر الحجم» opens the product page) — the P07 "Later" item is still open. Sheet CA-01 now says so.
- **m-5** The address name allows 40 characters but the field has no `maxlength`: the limit is said (clearly, in Arabic) only after saving.
- **m-6** WebKit and Firefox log a request or import that a page change cancelled as an uncaught error (prefetches, lazy chunks; in /admin, Filament's lazy dashboard widgets — 0 errors when the dashboard is left to load). Invisible to customers and staff; counted as HY-NAVABORT notes, not failures.
- **m-9** WebKit only: going back from a product to a listing can log Inertia's own uncaught "The page object does not contain a scroll prop named \"products\"" (its infinite-scroll `success` listener reads the page object mid-navigation); the listing shows normally. Upstream race; Option: guard or report upstream.
- **m-10 (fixed, `bed6820`)** Firefox, English order page: React hydration error #418 — Node printed the time `9:33`, Firefox `09:33`; English now uses a two-digit hour (deterministic test `tests/e2e/format-date.spec.ts`).
- **m-13 (fixed)** The search overlay's idle prefetch, failing while the phone is offline, left an uncaught rejection (search itself recovers: the chunk is fetched again on the first open). The prefetch's failure is now caught.
- **m-7** Local environment only: the dev checkout had no `public/storage` link, so uploaded images answered 403 locally (production creates it: `docker/prod/Dockerfile:60`, nginx `location /storage/`). Fixed locally with `php artisan storage:link`.
- **m-11 (fixed locally)** The dev `compose.yaml` queue service had no restart policy: `php artisan queue:restart` left the local worker down, and every queued e-mail and image conversion waited (production has `restart: unless-stopped`, `docker-compose.prod.yml:22`). The dev service now has it too.
- **m-12** The staff e-mails share the customers' footer ("…because your e-mail is registered in our store"): right for customers, slightly off for staff.
- **m-8** The purchase policies are empty in the demo data, so the footer hides the policy links — the owner's texts are needed before launch (CLIENT-CHECKLIST). The run used sample texts (`scripts/qa/prepare.php`).

## Checked and not defects

- The main e2e suite on a fresh database: a journey's first registration fell in the same minute as the three specs that register before it, and the store refused it (3 a minute per address); CI's single slow worker spreads them out. The journey helper now waits the minute out and tries again (the limit is not raised); 52/52.

- After D-6 the new-order and security e-mails still came out on the old template once: the long-running queue worker had the old classes loaded. Fixed locally with `php artisan queue:restart`; a production deploy recreates the queue container from the new image (`scripts/deploy/deploy.sh:78`), so it is not affected.

- AD-01: a correct code typed after a refused one in the same challenge is accepted (real keystrokes, probe ×2 engines); the harness first cleared the boxes with `fill('')`, which the component does not hear.
- ST-02: the enrolment wizard asks for the e-mailed code first, refuses a wrong one, then the app code and the current password, then the recovery codes.
- ED-04: with «طلب تأكيد البريد» on, checkout sends an unverified customer to «أكّد بريدك الإلكتروني» with «أرسل الرابط مرة أخرى».
- ED-07: the address name's 40-character limit gives a clear Arabic message; long names (120/255 characters) never cause sideways scroll.
- HY-EARLY-checkout: before hydration «أكّد الطلب» is disabled in the server HTML — an early tap sends nothing; what was typed is kept and the order goes through once the JS arrives.
- AD-03: a new perfume is hidden until «ظاهر في المتجر» is on (by design; sheet AD-03 now says so).

## UAT sheet corrections (`docs/client/UAT-CHECKLIST-AR.xlsx`, regenerated by `scripts/client/make_uat_checklist.py`)

- **CA-01** add from the card = the card's «اختر الحجم» opens the product page.
- **AD-03** turn on «ظاهر في المتجر».
- **AD-05** the customer sees the new step in «طلباتي»; no e-mail is sent on a status change (none in the spec).
- **EM-06** was "status-change e-mail" (does not exist, not in the spec) → now "the order e-mail in the customer's language (English order → English e-mail, inbox)".

## What only a person on a real device can judge

**On your phone now, over Wi-Fi (the LAN URL):**
1. **Touch feel (PF-03):** open/close the menu and the filter sheet, sizes, steppers, the cart drawer — no visible delay.
2. **3D on your phone's real GPU:** the home's scene runs smoothly (headless browsers have software or no WebGL; here only the tier logic and the still fallback were checked).
3. **iPhone Safari's moving address bar** (if you have an iPhone at hand): scroll the home, a product and checkout — nothing jumps or hides under the bar; the menu sheet and the cart drawer reach the bottom edge.
4. **The keyboard at checkout:** the field you type in stays visible above the phone's keyboard.
5. **Back after sign-out (AC-07)** in your phone's own browser: the account pages must not come back.

**On staging (real 4G, real SMTP), not over Wi-Fi:**
6. **PF-01/PF-02 on real 4G:** home content ≤ 3 s, product page ≤ 2.5 s, three times each, empty cache first.
7. **PF-04 telemetry ×3:** the store build has no `?debug` telemetry (only the design-lab build, `scripts/design/lan-serve.sh --lab`); measure on staging or ask for a lab session.
8. **E-mails in a real inbox (EM-01…EM-06):** Gmail and Outlook, inbox not spam, sender name, Arabic shaping and right-to-left — needs the staging server's SMTP with SPF/DKIM/DMARC.
