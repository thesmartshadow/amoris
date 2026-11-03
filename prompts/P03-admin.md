# Phase 3 — Admin panel (Filament v5)

Read CLAUDE.md, docs/SPEC.md §8, docs/DOMAIN.md, docs/PLAN.md P3, docs/PROGRESS.md. Use Laravel Boost `search-docs` for every Filament v5 API you use.

Task: Phase P3 only. The panel's default language is Arabic (RTL) with an English switch. Brand it with AMORIS colors and logo (from P1 tokens), but keep Filament's usability — no heavy custom theme.

Plan first (resources, pages, widgets, permissions matrix owner vs staff, notifications), wait for approval, then build in this order, committing after each:
1. Auth: `admin` guard, `canAccessPanel` checks `is_active`, login rate limit. Owner/staff roles + permission matrix; owner-only Admins and Roles management.
2. Catalog: Brands, Categories, Products with AR/EN fields, gallery (reorderable), flags (exclusive/featured/bestseller/new), SEO fields, and Variants (size, sku, price, compare-at price, stock, active). Hide = `is_active` false, never hard delete products that have orders.
3. Orders: list with filters by status/payment/date/governorate, view page with snapshot data, status action buttons that call the domain Actions (respect transitions), mark-as-paid, status history timeline, print-friendly invoice view. Customers: read-only list with their orders.
4. Content: Banners (desktop + mobile image), Home sections (visibility, sort, manual product picks with drag sort), announcement bar.
5. Settings pages (spatie/laravel-settings): store, contact & socials, policies AR/EN, delivery, low-stock threshold, order-notification email.
6. Dashboard widgets + new-order database notification (with sound/badge if available) + queued email.

Tests: staff denied settings/admins/roles (403); staff allowed orders and stock per permission; customer cannot authenticate to /admin; status action rejects an illegal transition; product with 3 variants can be created through the Filament form test helpers.

Finish with screenshots of key screens (AR), test output, PROGRESS.md update.
