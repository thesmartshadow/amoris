# AMORIS — Domain model, business rules and security invariants

This document turns the client spec into engineering decisions. When the spec is silent, the **Decisions** section gives the default; confirm open items with the client and record the answer in PROGRESS.md.

## 1. Entities (core tables)

| Table | Key columns | Notes |
|---|---|---|
| `brands` | id, name (json ar/en), slug, logo (media), is_active, sort | Third-party perfume houses (Dior, Lattafa, ...) |
| `categories` | id, name (json), slug, parent_id nullable, is_active, sort | Extra categories beyond gender if the client needs them |
| `products` | id, brand_id, name (json), slug (unique, latin), description (json), gender enum(men, women, unisex), concentration enum(parfum, edp, edt, edc, extrait, oil, other), fragrance_family (json, nullable), notes_top/heart/base (json, nullable), is_active, is_exclusive, is_featured, is_bestseller, is_new, published_at, search_text (generated/normalized), seo_title/seo_description (json, nullable) | Gender drives color coding. Flags are curated by admin, not computed. |
| `product_variants` | id, product_id, size_ml (unsigned int), sku (unique), price (bigint IQD), compare_at_price (bigint, nullable), stock (unsigned int), is_active, sort | **Each size has its own price and stock.** Discount = `compare_at_price > price`. |
| `category_product` | pivot | |
| `media` | spatie medialibrary | product gallery (ordered), brand logos, banners |
| `users` | id, name, email (unique), phone nullable, password, email_verified_at, locale | Customers only, guard `web` |
| `addresses` | id, user_id, label, recipient_name, phone, governorate_id, area, address_line, notes, is_default | Max one default per user (partial unique index) |
| `governorates` | id, name (json), delivery_fee (bigint, nullable), is_active, sort | Seed Iraq's governorates. `null` fee = "determined by phone" |
| `wishlist_items` | user_id, product_id, unique(user_id, product_id) | |
| `carts` / `cart_items` | cart: id, user_id nullable, session_token (uuid) ; item: cart_id, variant_id, qty | DB cart so it survives login and devices |
| `orders` | id, number (unique, e.g. `AM-2026-000123`), user_id, status enum, payment_status enum, subtotal, discount_total, delivery_fee nullable, total, currency 'IQD', idempotency_key (unique), shipping snapshot (recipient_name, phone, governorate_name, area, address_line, notes), customer_note, locale, placed_at, confirmed_at, completed_at, cancelled_at, cancel_reason, paid_at | Snapshot: nothing in an order references mutable data for display |
| `order_items` | order_id, variant_id nullable (set null on delete), product_name_snapshot (json), brand_name_snapshot, size_ml, sku, unit_price, compare_at_price, qty, line_total, image_path_snapshot | |
| `order_status_history` | order_id, from, to, admin_id nullable, note, created_at | Audit trail |
| `admins` | id, name, email, password, role (owner, staff), is_active | Guard `admin`, Filament only |
| permissions | spatie/laravel-permission on `admin` guard | Owner = all. Staff = configurable subset |
| `home_sections` | id, type enum(hero, bestsellers, exclusive, new_arrivals, offers, categories, brands, custom_products), title (json), subtitle (json), is_visible, sort, settings (json) | + `home_section_product` pivot with sort for manual picks |
| `banners` | id, image desktop/mobile (media), title/subtitle/cta_label (json), cta_url, is_active, sort | |
| `announcement` | stored in settings | |
| `settings` | spatie/laravel-settings (StoreSettings, ContactSettings, PolicySettings, SeoSettings) | contact phones, socials, address, policies (json ar/en) |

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
- Default (see Decisions D1): stock is **decremented when the customer places the order**, inside one transaction:
  1. Lock the cart's variant rows `SELECT ... FOR UPDATE` ordered by id (avoid deadlocks).
  2. Re-validate: variant active, product active, `qty <= stock`. If any fails → abort, return per-line errors, nothing is written.
  3. Recompute prices from DB. Create order + items snapshot. Decrement stock. Clear cart.
- Out-of-stock variants cannot be added to cart or ordered. Cart shows a warning if stock dropped since adding.
- Low-stock threshold configurable in settings; dashboard widget lists variants at or below it.
- Required test: two concurrent checkouts for the last unit → exactly one succeeds.

## 4. Checkout rules
- Browsing and cart do not require login. **Placing an order requires login**; the guest cart is merged into the user cart at login/registration (sum quantities, clamp to stock).
- Duplicate-submit protection: checkout page issues an `idempotency_key` (uuid); `orders.idempotency_key` is unique; a repeated submit returns the existing order's success page. Button disabled while submitting. Rate limit order placement per user.
- Delivery fee: if the governorate has a fee → shown and added to total. If null → order summary says delivery cost will be confirmed by phone, `delivery_fee` stays null, total excludes it.
- Success page shows order number, items, address, payment method (cash on delivery) and next steps.
- Admin gets an in-panel database notification + queued email for every new order.
- Customer receives a queued confirmation email (in the order's locale).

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
- Money: integer IQD, display with thousands separators and `د.ع` / `IQD` per locale. No decimals.
- Slugs: Latin, generated from English name, unique, stable (changing the name must not break old URLs → keep a `slug_redirects` table or never auto-change).

## 8. Decisions (defaults until the client confirms)
| # | Question | Default |
|---|---|---|
| D1 | When is stock deducted: at customer order placement or when staff confirms? | At placement (prevents overselling); restored on cancel |
| D2 | Delivery fee model | Per-governorate optional fee; null = confirmed by phone |
| D3 | Max quantity per line | 10 (setting) |
| D4 | Order number format | `AM-{year}-{6-digit sequence}` |
| D5 | Email verification required before ordering? | No (spec has no OTP; keep friction low), but email must be valid |
| D6 | Unisex color | Gold accent (neutral between navy and wine) |
| D7 | Default locale | Arabic `/ar`, `x-default` hreflang → `/ar` |
| D8 | Can a customer cancel their own order? | Only while status = `new` |
