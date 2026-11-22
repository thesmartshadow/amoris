# AMORIS — Domain model, business rules and security invariants

This document turns the client spec into engineering decisions. When the spec is silent, the **Decisions** section gives the default; confirm open items with the client and record the answer in PROGRESS.md.

## 1. Entities (core tables)

| Table | Key columns | Notes |
|---|---|---|
| `brands` | id, name (json ar/en), slug, logo (media), **is_house**, is_active, sort | Third-party perfume houses (Dior, Lattafa, ...); `is_house` = the AMORIS own line (AMORIS Collection) |
| `categories` | id, name (json), slug, parent_id nullable, is_active, sort | Extra categories beyond gender if the client needs them |
| `products` | id, brand_id, name (json), slug (unique, latin), description (json), gender enum(men, women, unisex), concentration enum(parfum, edp, edt, edc, extrait, oil, other), fragrance_family (json, nullable), notes_top/heart/base (json, nullable), is_active (default false = draft), is_exclusive, is_featured, is_bestseller, is_new, published_at (set on first activation), **price_from** (min active variant price) + **in_stock** (any active variant with stock > 0) — denormalized by a `product_variants` trigger in the same transaction, search_text (normalized by observers), seo_title/seo_description (json, nullable); media `gallery` + `render` (single: the gender's ombré bottle render) | Gender drives color coding. Flags are curated by admin, not computed. Notes are `{ar: string[], en: string[]}` per tier. |
| `product_variants` | id, product_id, size_ml (unsigned int), sku (unique), price (bigint IQD), compare_at_price (bigint, nullable), stock (unsigned int), is_active, sort | **Each size has its own price and stock.** Discount = `compare_at_price > price`. |
| `stock_movements` | variant_id (set null), sku, delta (≠ 0), stock_after (≥ 0), reason (order_placed, order_confirmed, order_cancelled, admin_adjust, import), order_id, admin_id, note, created_at | Append-only ledger. Every stock change goes through `App\Domain\Catalog\StockLedger` (locks variants in id order, updates stock, writes the movement, one transaction). Σ delta = stock. Eloquent cannot change `stock`. |
| `category_product` | pivot | |
| `media` | spatie medialibrary | product gallery (ordered), brand logos, banners |
| `users` | id, name, email (unique), phone nullable, password, email_verified_at, locale | Customers only, guard `web` |
| `addresses` | id, user_id, label, recipient_name, phone, governorate_id, area, address_line, notes, is_default | Max one default per user (partial unique index) |
| `governorates` | id, name (json), delivery_fee (bigint, nullable), is_active, sort | Seed Iraq's governorates. `null` fee = "determined by phone" |
| `wishlist_items` | user_id, product_id, unique(user_id, product_id) | |
| `carts` / `cart_items` | cart: id, user_id nullable, session_token (uuid) ; item: cart_id, variant_id, qty | DB cart so it survives login and devices |
| `orders` | id, number (unique, e.g. `AM-2026-000123`), user_id (set null on account deletion), customer_name + customer_email (snapshot), status enum, payment_status enum, subtotal, discount_total, delivery_fee nullable, total, currency 'IQD', idempotency_key (unique), stock_deducted_at nullable, stock_restored_at nullable, rules_snapshot (json: stock_deduction mode, delivery_fee_mode, cancel policy at placement time), shipping snapshot (recipient_name, phone, governorate_name, area, address_line, notes), customer_note, locale, placed_at, confirmed_at, preparing_at, completed_at, cancelled_at, cancel_reason, paid_at | Snapshot: nothing in an order references mutable data for display. `discount_total` is informational (savings vs compare-at); CHECK `total = subtotal + COALESCE(delivery_fee, 0)`. Orders are never deleted (cancel instead). |
| `order_items` | order_id, variant_id nullable (set null on delete), product_name_snapshot (json), brand_name_snapshot, size_ml, sku, unit_price, compare_at_price, qty, line_total, image_path_snapshot | |
| `order_status_history` | order_id, from, to, admin_id nullable, note, created_at | Audit trail |
| `admins` | id, name, email, password, role (owner, staff), is_active | Guard `admin`, Filament only |
| permissions | spatie/laravel-permission on `admin` guard | Owner = all (except deleting orders / own account). Staff role defaults: orders.view, orders.update, products.view, stock.update. Full list: products.view/create/update/delete, stock.update, catalog.manage, orders.view/update, **payments.update**, **dashboard.finance**, customers.view, governorates.manage, content.manage, settings.manage, admins.manage |
| `home_sections` | id, type enum(hero, bestsellers, night_story, night_collection, exclusive, new_arrivals, offers, categories, brands, custom_products) — scenes (hero, night_story, night_collection) unique, title (json), subtitle (json), is_visible, sort, settings (json) | + `home_section_product` pivot with sort for manual picks |
| `banners` | id, image desktop/mobile (media), title/subtitle/cta_label (json), cta_url, is_active, sort | |
| `announcement` | stored in settings | |
| `settings` | spatie/laravel-settings (StoreSettings, ContactSettings, PolicySettings, SeoSettings) | contact phones, socials, address, policies (json ar/en) |

### `home_sections` ↔ the AMORIS Night scenes (P01d round 4 — types in the schema since P02; admin UI P03, storefront P04/P08)
Each cinematic scene is a home section the owner can show, hide and reorder like the spec §3 sections. `type` values (in the enum since P02):

| `type` | Scene (STORYBOARD) | `settings` (json) | Hidden → |
|---|---|---|---|
| `hero` with `settings.variant = night` | S0 preloader + S1 unboxing + S2 two worlds (one block: the film hands off inside it) | `intro: full\|short\|off` (returning visitors always short), `world_order` follows locale | the static Two Boxes hero (`variant = two_boxes`) |
| `night_story` | S3 scroll story (shoulder, base, notes) | `chapters: [shoulder, base, notes]` (owner can drop a chapter), `story_products: {men: id, women: id}` (the notes come from that product) | nothing; S4 still works on its own |
| `night_collection` | S4 plinths + two house cards | `products: [men_id, women_id]` (via `home_section_product`) | nothing |
| `bestsellers` / `exclusive` / `new_arrivals` / `offers` | paper sections (spec §3) | as already defined | not rendered when empty (spec) |

Rules: the default order is `hero (night) → bestsellers → night_story → night_collection → exclusive → new_arrivals → offers` so a spec §3 product section is one swipe after the hero (round-4 lab order). A night scene placed after a paper section resumes on the fixed canvas when its section enters. The pour (S2.P) is a transition, not a section. Scenes respect `experience.motion_level`, `enable_intro_animation` and `enable_3d_hero` (DOMAIN §9) exactly as in the lab; LOW / reduced render each scene's stills + DOM.


## 2. Order lifecycle

```
            ┌──────────── cancel ─────────────┐
new ──confirm──▶ confirmed ──prepare──▶ preparing ──complete──▶ completed
 └─ cancel ──▶ cancelled ◀── cancel ── confirmed / preparing
```
- Allowed transitions are enforced in one place (`OrderStatus::canTransitionTo()`), used by Actions and Filament.
- `payment_status`: `unpaid` → `paid` (set by admin when cash is collected; normally with/after `completed`). Independent of `status`.
- Every transition writes `order_status_history`.
- Cancelling restores stock (inside a transaction, locking variants) — exactly once.

## 3. Stock rules
The moment of deduction is a store setting (`commerce.stock_deduction`, §9). The mode in force is copied into `orders.rules_snapshot` at placement, so changing the setting never changes how existing orders behave. `stock_deducted_at` / `stock_restored_at` make deduction and restoration idempotent (each happens at most once per order).

- Mode `on_place` (default): stock is **decremented when the customer places the order**, inside one transaction:
  1. Lock the cart's variant rows `SELECT ... FOR UPDATE` ordered by id (avoid deadlocks).
  2. Re-validate: variant active, product active, `qty <= stock`. If any fails → abort, return per-line errors, nothing is written.
  3. Recompute prices from DB. Create order + items snapshot. Decrement stock, set `stock_deducted_at`. Clear cart.
- Mode `on_confirm`: placement still locks and checks availability (so customers are not allowed to order what is visibly unavailable) but does not decrement. The **Confirm** action locks the variants, re-checks stock, decrements and sets `stock_deducted_at`; if stock is insufficient the confirmation fails with a clear message to staff (they call the customer). Trade-off shown in the admin setting's help text: overselling risk between placement and confirmation.
- Cancel restores stock only if `stock_deducted_at` is set and `stock_restored_at` is null.
- Every change (placement, confirmation, cancellation, admin adjustment, import, opening stock) is one `StockLedger` call that appends a `stock_movements` row; `products.price_from` / `in_stock` follow in the same transaction.
- Out-of-stock variants cannot be added to cart or ordered. Cart shows a warning if stock dropped since adding.
- Low-stock threshold configurable in settings; dashboard widget lists variants at or below it.
- Required test: two concurrent checkouts for the last unit → exactly one succeeds.

## 4. Checkout rules
- Browsing and cart do not require login. **Placing an order requires login**; the guest cart is merged into the user cart at login/registration (sum quantities, clamp to stock).
- Duplicate-submit protection: checkout page issues an `idempotency_key` (uuid); `orders.idempotency_key` is unique; a repeated submit returns the existing order's success page. Button disabled while submitting. Rate limit order placement per user.
- Delivery fee depends on `delivery.fee_mode` (§9): `per_governorate` (governorate fee; null fee → on call), `flat` (one fee everywhere), `on_call` (always "confirmed by phone"). When the fee is unknown, the summary says so, `delivery_fee` stays null, the total excludes it, and staff can set the fee on the order before confirming (total recalculated, history entry written).
- Success page shows order number, items, address, payment method (cash on delivery) and next steps.
- Admin gets an in-panel database notification + queued email for every new order.
- Customer receives a queued confirmation email (in the order's locale) when their email is verified — an unproven address may be someone else's (P07 F6, Ali).
- An unverified customer sees "confirm your email to receive order emails" with a resend (1/min, 6/h per customer) on the success and order pages (P08 step 0).
- Password reset through the emailed link (P08 step 0, owner, replaces the P07 F6 address deletion): on an account whose email was **ever** verified (`users.ever_verified_at`, set on the first proof — verification link or reset — and never cleared, so an email change keeps it) nothing changes; on a **never**-verified account the cart is cleared, the saved addresses stay but lose the default and are flagged `needs_review` (account notice). While any address is flagged, checkout preselects none: the customer chooses one. Keeping, editing or making an address the default reviews it.

## 5. Search
- PostgreSQL `pg_trgm` + a normalized `search_text` column per product (brand + names in both languages + notes).
- **Arabic normalization** (apply to both stored text and query): remove tashkeel and tatweel, `أ إ آ ٱ → ا`, `ة → ه`, `ى → ي`, `ؤ → و`, `ئ → ي`, convert Arabic-Indic digits to Latin, lowercase Latin.
- Filters: category, brand(s), gender, price range (min variant price), size, in stock. Sort: newest, price asc/desc, bestsellers, featured.
- Results show gender color coding.

## 6. Security invariants (each must have a test)
1. A customer cannot view/modify another customer's order, address, cart or wishlist (policy tests with two users).
2. A customer session cannot access `/admin`; admin login is a separate guard with rate limiting.
3. Staff cannot change settings, admins or permissions unless explicitly granted.
4. Prices/totals in requests are ignored; server recomputes.
5. Mass assignment: explicit `$fillable` or validated DTOs only.
6. Login, register, password reset and order placement are rate limited.
7. All uploads validated (mime, size, dimensions) and stored outside public root via medialibrary disks.
8. Security headers (CSP compatible with Vite/Three, HSTS in prod, X-Frame-Options/frame-ancestors, Referrer-Policy).
9. Session cookies `Secure`, `HttpOnly`, `SameSite=Lax` in production; CSRF on all forms.
10. No PII in logs; order emails do not include more than needed.

## 7. Validation formats
- Iraqi mobile: `^07[3-9]\d{8}$` (normalize `+964 7xx` and Arabic-Indic digits to `07xxxxxxxxx` before validation).
- Time: the database and app run in UTC; dates shown to people and the order-number year use `Asia/Baghdad` (`config('amoris.timezone')`).
- Money: integer IQD, display with thousands separators and `د.ع` / `IQD` per locale. No decimals.
- Slugs: Latin, generated from English name, unique, stable (changing the name must not break old URLs → keep a `slug_redirects` table or never auto-change).

## 8. Open business questions → owner-controlled settings
Every question the spec leaves open is implemented as a **setting the owner controls in the admin panel** (§9), with a safe default. The client can answer later or change their mind without a code change. Only things the spec *fixes* (login required to order, cash on delivery only, no coupons, etc.) are hard rules, not settings.

| # | Question | Setting | Default |
|---|---|---|---|
| D1 | When is stock deducted? | `commerce.stock_deduction` | `on_place` |
| D2 | Delivery fee model | `delivery.fee_mode` + governorate fees | `per_governorate` (null = on call) |
| D3 | Max quantity per line | `commerce.max_qty_per_line` | 10 |
| D4 | Order number format | `orders.number_prefix`, `orders.include_year`, `orders.padding` | `AM`, yes, 6 → `AM-2026-000123` |
| D5 | Email verification before ordering? | `accounts.require_verified_email` | off |
| D6 | Unisex color | design token (not a setting) | ink + foil |
| D7 | Default locale | `display.default_locale` | `ar` |
| D8 | Can a customer cancel? | `orders.customer_cancel_until` | `new` |
| D9 | Price digits on Arabic pages | `display.arabic_digits` | `latin` |
| D10 | Show out-of-stock products? | `catalog.show_out_of_stock`, `catalog.out_of_stock_last` | yes, last |

## 9. Store settings (spatie/laravel-settings, owner-only by default)
Engineering rules for settings:
- Typed settings classes, one per group; validated in the Filament settings page; help text explains each trade-off in Arabic.
- Cached; cache busted on save. Every change is audited (who, when, old → new) in `settings_audits`.
- Behavior-affecting settings are **snapshotted onto the order** at placement (`rules_snapshot`) so history never changes retroactively.
- Prefix/format changes affect new orders only; the order-number sequence is a PostgreSQL sequence (never `max()+1`), never resets per year, gaps allowed.
- Abandoned carts: guest carts untouched 30 days and empty user carts (after 1 day) are pruned daily (`model:prune`).
- Staff cannot edit settings unless the owner grants `settings.manage`.

| Group | Key | Type | Default | Effect |
|---|---|---|---|---|
| commerce | stock_deduction | enum on_place/on_confirm | on_place | §3 |
| commerce | max_qty_per_line | int 1–99 | 10 | cart + checkout validation |
| commerce | low_stock_threshold | int | 3 | dashboard widget + admin badge |
| delivery | fee_mode | enum per_governorate/flat/on_call | per_governorate | §4 |
| delivery | flat_fee | int IQD | null | used when `flat` |
| delivery | checkout_note | json ar/en | text about delivery time | shown at checkout + success page |
| orders | number_prefix / include_year / padding | string / bool / int | AM / true / 6 | order numbers |
| orders | customer_cancel_until | enum none/new/confirmed | new | account "cancel" button + policy |
| orders | notification_emails | list of emails | owner email | new-order email recipients |
| orders | send_customer_email | bool | true | customer confirmation email |
| accounts | require_verified_email | bool | false | checkout gate |
| catalog | show_out_of_stock / out_of_stock_last | bool / bool | true / true | listings + search |
| catalog | similar_products_count | int | 8 | product page |
| display | default_locale | enum ar/en | ar | root redirect + x-default |
| display | arabic_digits | enum latin/arabic_indic | latin | price/number formatting on `/ar` |
| display | currency_label | json ar/en | د.ع / IQD | price formatting |
| experience | enable_3d_hero | bool | true | P8 hero (still capability-gated) |
| experience | enable_intro_animation | bool | true | monogram line-draw |
| experience | motion_level | enum full/reduced | full | site-wide reduction on top of OS setting |
| content | announcement (text ar/en, link, active, color: navy/wine/ivory) | object | inactive | top bar |
| store | name, phones, address, map link, socials, opening hours | various | from packaging: amoris.iraq, 07726230304, 07823111800, Babil – BDC Mall – first floor | footer, contact, JSON-LD |
| policies | exchange, returns, cancellation, privacy, terms | json ar/en rich text | empty (pages hidden until filled) | policy pages |
| seo | default title/description ar/en, OG image | various | — | meta fallbacks |

Not settings, on purpose: design tokens and gender colors (contrast-tested; changing them is a design task), login-required checkout, payment method, out-of-scope features.
