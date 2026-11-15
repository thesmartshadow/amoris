# P02 — Schema plan (for approval)

PostgreSQL 18. Money = `bigint` IQD. Postgres has no unsigned → `integer`/`bigint` + CHECK. All timestamps `timestamptz`. JSON = `jsonb`. "tr" = translatable `{ar, en}` (spatie/laravel-translatable).
Business dates (order-number year) use `Asia/Baghdad` (`config('amoris.timezone')`); app stays UTC.

## 1. Migrations

### 1.0 `pg_trgm` extension — `CREATE EXTENSION IF NOT EXISTS pg_trgm`

### 1.1 `users` (alter)
| col | type | null | default | notes |
|---|---|---|---|---|
| phone | varchar(11) | yes | | normalized `07XXXXXXXXX`; CHECK `phone ~ '^07[3-9][0-9]{8}$'` |
| locale | varchar(2) | no | 'ar' | CHECK in ('ar','en'); language of emails |

### 1.2 `brands`
id · name jsonb tr · slug varchar(120) **unique** · **is_house** bool default false · is_active bool default true · sort int default 0 · timestamps
Index (is_active, sort). Media `logo`.
`is_house` = the AMORIS own line (several house brands allowed; not constrained to one — see §7).

### 1.3 `categories`
id · parent_id FK categories **restrict** null · name jsonb tr · slug varchar(120) unique · is_active · sort · timestamps
CHECK parent_id <> id. Index (parent_id, sort).

### 1.4 `products`
| col | type | null | default |
|---|---|---|---|
| brand_id | FK brands **restrict** | no | |
| name | jsonb tr | no | |
| slug | varchar(160) **unique** (Latin, `^[a-z0-9]+(-[a-z0-9]+)*$` CHECK) | no | |
| description | jsonb tr | yes | |
| gender | varchar(10) CHECK in (men,women,unisex) | no | |
| concentration | varchar(10) CHECK in (parfum,edp,edt,edc,extrait,oil,other) | no | |
| fragrance_family | jsonb tr | yes | |
| notes_top / notes_heart / notes_base | jsonb `{ar: string[], en: string[]}` (not the trait; array cast + typed accessor) CHECK `jsonb_typeof = 'object'` | yes | |
| is_active | bool | no | **false** (draft until activated) |
| is_exclusive / is_featured / is_bestseller / is_new | bool | no | false |
| published_at | timestamptz | yes | set the first time it is activated ("newest" sort) |
| search_text | text | no | '' (normalized; maintained by observers) |
| seo_title / seo_description | jsonb tr | yes | |
| timestamps | | | |
Indexes: brand_id · (is_active, gender) · (is_active, published_at DESC) · **GIN (search_text gin_trgm_ops)**.
Media: `gallery` (ordered, multiple) · **`render`** (single file: the gender's ombré/bottle render, transparent).

### 1.5 `product_variants`
id · product_id FK **cascade** · size_ml int CHECK > 0 · sku varchar(64) **unique** · price bigint CHECK ≥ 0 · compare_at_price bigint null CHECK `IS NULL OR > price` · stock int CHECK ≥ 0 default 0 · is_active bool default true · sort int · timestamps
UNIQUE (product_id, size_ml). Index (product_id, sort).

### 1.6 `category_product`
category_id FK cascade · product_id FK cascade · PK (category_id, product_id) · index product_id.

### 1.7 `governorates`
id · slug varchar(40) unique (seed key) · name jsonb tr · delivery_fee bigint null CHECK ≥ 0 (null = "by phone") · is_active · sort · timestamps.

### 1.8 `addresses`
id · user_id FK **cascade** · label varchar(50) null · recipient_name varchar(120) · phone varchar(11) CHECK regex · governorate_id FK **restrict** · area varchar(120) · address_line varchar(500) · notes text null · is_default bool default false · timestamps
**Partial unique index (user_id) WHERE is_default.** Index user_id.

### 1.9 `wishlist_items`
id · user_id FK cascade · product_id FK cascade · created_at · UNIQUE (user_id, product_id).

### 1.10 `carts` / `cart_items`
carts: id · user_id FK cascade null · session_token uuid null **unique** · timestamps · CHECK (user_id IS NOT NULL OR session_token IS NOT NULL) · **partial unique (user_id) WHERE user_id IS NOT NULL** (one cart per user) · index updated_at (pruning).
cart_items: id · cart_id FK cascade · variant_id FK cascade · qty int CHECK qty > 0 AND qty ≤ 99 · timestamps · UNIQUE (cart_id, variant_id).
(Prices never stored in the cart.)

### 1.11 `orders`
| col | type | notes |
|---|---|---|
| number | varchar(32) **unique** | from sequence, §2 |
| user_id | FK users **set null**, null | order survives account deletion (shipping snapshot keeps contact) |
| status | varchar(12) CHECK in OrderStatus, default 'new' | |
| payment_status | varchar(8) CHECK in PaymentStatus, default 'unpaid' | |
| subtotal | bigint CHECK ≥ 0 | Σ line_total at charged prices |
| discount_total | bigint CHECK ≥ 0 default 0 | **informational** savings Σ (compare_at − price)·qty; not subtracted (no coupons) |
| delivery_fee | bigint null CHECK ≥ 0 | null = by phone |
| total | bigint | **CHECK total = subtotal + COALESCE(delivery_fee, 0)** |
| currency | char(3) default 'IQD' CHECK = 'IQD' | |
| idempotency_key | uuid **unique** | |
| stock_deducted_at / stock_restored_at | timestamptz null | CHECK restored ⇒ deducted |
| rules_snapshot | jsonb not null | `RulesSnapshot`, §4 |
| shipping_recipient_name, shipping_phone (CHECK regex), shipping_area, shipping_address_line, shipping_notes | varchar/text | snapshot |
| shipping_governorate_id | FK governorates **set null**, null | reporting only |
| shipping_governorate_name | jsonb `{ar,en}` | snapshot for display |
| customer_note | text null | |
| locale | varchar(2) CHECK ar/en | emails |
| placed_at | timestamptz not null | |
| confirmed_at, preparing_at, completed_at, cancelled_at, paid_at | timestamptz null | |
| cancel_reason | text null | |
| timestamps | | |
CHECKs: `(payment_status = 'paid') = (paid_at IS NOT NULL)` · `(status = 'cancelled') = (cancelled_at IS NOT NULL)`.
Indexes: (user_id, placed_at DESC) · (status, placed_at DESC) · placed_at.

### 1.12 `order_items`
id · order_id FK **cascade** · variant_id FK **set null** null · product_id FK **set null** null (bestseller stats) · product_name_snapshot jsonb `{ar,en}` · brand_name_snapshot jsonb `{ar,en}` · gender_snapshot varchar(10) (colour coding) · size_ml int · sku varchar(64) · unit_price bigint ≥ 0 · compare_at_price bigint null · qty int CHECK > 0 · line_total bigint **CHECK = unit_price * qty** · image_path_snapshot varchar null · timestamps. Index order_id, product_id.

### 1.13 `order_status_history` (model `OrderStatusHistory`)
id · order_id FK cascade · from_status varchar(12) null (null = placement) · to_status varchar(12) · admin_id FK admins **set null** null · user_id FK users **set null** null (customer cancel) · note text null · created_at. Index (order_id, created_at).

### 1.14 `home_sections` + `home_section_product`
home_sections: id · type varchar(24) CHECK in HomeSectionType · title jsonb tr null · subtitle jsonb tr null · is_visible bool default true · sort int · settings jsonb not null default '{}' · timestamps.
**Partial unique (type) WHERE type IN ('hero','night_story','night_collection')** — scenes are singletons (one canvas). Index (is_visible, sort).
home_section_product: home_section_id FK cascade · product_id FK cascade · sort int · PK (home_section_id, product_id).

### 1.15 `banners`
id · title/subtitle/cta_label jsonb tr null · cta_url varchar(500) null · is_active · sort · timestamps. Media `desktop`, `mobile` (single file each).

### 1.16 `settings_audits`
id · group varchar(40) · name varchar(60) · old_value jsonb null · new_value jsonb null · admin_id FK admins set null null · created_at. Index (group, name, created_at DESC).

### 1.17 Sequence — `CREATE SEQUENCE order_number_seq START 1 NO CYCLE` (in the orders migration).

(`media`, `settings`, `admins`, permission tables already exist.)

## 2. Order number
`nextval('order_number_seq')` inside the placement transaction → `OrderNumber::format(int $n, OrderSettings, CarbonImmutable $placedAt)`:
`{prefix}` + (`-{Y}` in Asia/Baghdad if include_year) + `-` + `str_pad($n, padding, '0')` → `AM-2026-000123`.
- One global sequence, **never resets per year** (year is a label); gaps are allowed (rolled-back transactions).
- Padding is a minimum width; numbers never truncate. Prefix validated `^[A-Z]{1,6}$`, padding 4–10.
- Format changes only affect new orders (number stored as text). Test: 50 parallel `nextval` calls (separate connections) → 50 distinct numbers.

## 3. Enums (PHP backed, string)
`Gender` men/women/unisex · `Concentration` parfum/edp/edt/edc/extrait/oil/other · `OrderStatus` new/confirmed/preparing/completed/cancelled · `PaymentStatus` unpaid/paid · `StockDeductionMode` on_place/on_confirm · `DeliveryFeeMode` per_governorate/flat/on_call · `CancelPolicy` none/new/confirmed · `HomeSectionType` (below) · support enums: `Locale` ar/en, `ArabicDigits` latin/arabic_indic, `MotionLevel` full/reduced, `AnnouncementColor` navy/wine/ivory, `HeroVariant` two_boxes/night, `IntroMode` full/short/off.

`OrderStatus::canTransitionTo()`:
| from \ to | confirmed | preparing | completed | cancelled |
|---|---|---|---|---|
| new | ✅ | ❌ | ❌ | ✅ |
| confirmed | — | ✅ | ❌ | ✅ |
| preparing | ❌ | — | ✅ | ✅ |
| completed / cancelled | terminal: nothing |
Self-transitions forbidden. `CancelPolicy::allowsCustomerCancel(OrderStatus)`: none → never; new → {new}; confirmed → {new, confirmed}.

`HomeSectionType` (data only now; admin UI P03, storefront P04/P08):
`hero` (settings `variant: two_boxes|night`, `intro: full|short|off`) — S0 preloader + S1 **unboxing intro** + S2 **two worlds** are one block, as DOMAIN §1 maps them (the film hands off inside it) · `night_story` (S3 notes story; `chapters: [shoulder, base, notes]`, `story_products: {men: id, women: id}`) · `night_collection` (**AMORIS Collection** S4; products via `home_section_product`, house-brand products only — enforced by the P03 Action + a model guard test now) · `bestsellers` · `exclusive` · `new_arrivals` · `offers` · `categories` · `brands` · `custom_products`.
Each case exposes `defaultSettings()` and `isScene()`. Scene types land **now in P02** (DOMAIN §1 said P03): I update DOMAIN §1's enum and strike the P03 "Later" entry. Seeded default order: hero(night) → bestsellers → night_story → night_collection → exclusive → new_arrivals → offers.

## 4. Settings (spatie/laravel-settings, `app/Settings`, defaults in `database/settings` migrations)
| Class (group) | keys → default |
|---|---|
| CommerceSettings `commerce` | stock_deduction on_place · max_qty_per_line 10 (1–99) · low_stock_threshold 3 |
| DeliverySettings `delivery` | fee_mode per_governorate · flat_fee null · checkout_note {ar,en} delivery-time text |
| OrderSettings `orders` | number_prefix AM · include_year true · padding 6 · customer_cancel_until new · notification_emails [OWNER_EMAIL] · send_customer_email true |
| AccountSettings `accounts` | require_verified_email false |
| CatalogSettings `catalog` | show_out_of_stock true · out_of_stock_last true · similar_products_count 8 |
| DisplaySettings `display` | default_locale ar · arabic_digits latin · currency_label {ar: د.ع, en: IQD} |
| ExperienceSettings `experience` | enable_3d_hero true · enable_intro_animation true · motion_level full |
| ContentSettings `content` | announcement — one typed object (as DOMAIN §9): `{active: false, text: {ar:'',en:''}, link: null, color: navy}` |
| StoreSettings `store` | name {ar,en} · phones [07726230304, 07823111800] · instagram amoris.iraq · address {ar,en} Babil – BDC Mall – first floor · map_url null · socials {} · opening_hours {ar:'',en:''} |
| PolicySettings `policies` | exchange / returns / cancellation / privacy / terms {ar:'',en:''} (empty = page hidden) |
| SeoSettings `seo` | default_title {ar,en} · default_description {ar,en} · og_image_path null |
- **Cache**: spatie's settings cache **enabled in config** (redis store, no TTL) + request memo; verified in vendor that `save()` rewrites the entry. Test with a control: write the DB row directly → stale cached value still served (cache is real) → `save()` → new value served.
- **Audit**: listener on `SavingSettings` diffs `originalValues` (loaded from the repository when null) vs new → one `settings_audits` row per changed key, `admin_id = auth('admin')->id()`. Enums/arrays stored as JSON.
- **`RulesSnapshot`** (readonly VO, `Castable` on `orders.rules_snapshot`): `{v: 1, stock_deduction, delivery_fee_mode, flat_fee, customer_cancel_until}`; `RulesSnapshot::current()` builds it from settings; `fromArray()` rejects unknown versions.
- **`/` redirect** → invokable `RedirectToDefaultLocale` reading `display.default_locale` (route name `home` kept; route-cache safe).
- Behaviour settings are owner-only: permission `settings.manage`.

## 5. Models
Brand, Category, Product, ProductVariant, Governorate, Address, WishlistItem, Cart, CartItem, Order, OrderItem, OrderStatusHistory, HomeSection, Banner, SettingsAudit (+ User/Admin existing). Explicit `#[Fillable]` everywhere (never `guarded = []`); `stock`, `price`, order money/status columns are **not** fillable on customer-reachable paths — Actions set them.
Relations as the FKs above; `Product::variants()` ordered by sort; `Product::minPrice` via subquery scope (P05).
Casts: enums, `rules_snapshot` → RulesSnapshot, snapshots → array, phone mutator normalizes through IraqiPhone.
Observers: `search_text` refresh on Product save, Brand save (its products), Variant save/delete (sku) — via `ProductSearchIndexer`. Includes brand names ar+en, product names ar+en, family, notes, SKUs; normalized by `ArabicNormalizer`.
**Media** (`spatie/medialibrary`): originals on a **private** disk (`media`, storage/app/media); conversions + responsive images on `public`. Conversions `avif` and `webp`, fit-max 1440, `withResponsiveImages()` with a custom `FixedWidthCalculator` → 320/640/960/1440 (only ≤ original). Collections: Product `gallery` (+ `render` single), Brand `logo`, Banner `desktop`/`mobile`. Accepted mimes jpeg/png/webp/avif (no SVG). Queued conversions (sync in tests).

## 6. Policies
Gate::before: inactive Admin → deny all; owner Admin → allow all **except hard-deny abilities** (Order delete/forceDelete/restore → nobody deletes an order; cancel instead).
Customer-facing (User = ownership, Admin = permission):
- OrderPolicy: viewAny/view (own | `orders.view`), cancel (own + snapshot policy + status | `orders.update`), update (admin `orders.update` only), delete (**never, for anyone** — the owner bypass excludes it).
- AddressPolicy: view/update/delete own; create any authenticated user.
- WishlistItemPolicy: delete own. CartPolicy: view/update own (`user_id`); guest carts are resolved by session token in a resolver (P07), never by id.
- Admin-only (customers always false): Product/ProductVariant (`products.view/create/update/delete`, `stock.update`), Brand/Category (`catalog.manage`), Governorate (`governorates.manage`), HomeSection/Banner (`content.manage`), User (`customers.view`), Admin (`admins.manage`).
Permissions (guard `admin`): products.view, products.create, products.update, products.delete, stock.update, catalog.manage, orders.view, orders.update, customers.view, governorates.manage, content.manage, settings.manage, admins.manage. Role **staff**: orders.view, orders.update, products.view, stock.update.
Tests: customers A/B on orders, addresses, wishlist, cart (view/update/delete/cancel) + staff vs owner vs inactive admin.

## 7. Deliberately not modeled
- Coupons, loyalty, online payment, courier tracking, SMS/OTP, multi-vendor (spec §12).
- `slug_redirects`: slugs are generated once from the English name and never auto-change; if P03 allows editing a slug it adds the table then.
- Soft deletes: deactivate is the normal path; orders survive hard deletes via `set null` + snapshots.
- Stock movement ledger: not in spec; `stock_deducted_at`/`stock_restored_at` + status history cover order-driven changes.
- A normalized `notes` dictionary / note filters: spec shows notes, does not filter by them.
- "Only one house brand": not constrained (the owner may add a sub-line); the collection picks products, not a brand.
- Per-year order-number reset (needs per-year sequences; not required).
- Customer email snapshot on orders (user_id set null on deletion → no further emails, by design).
