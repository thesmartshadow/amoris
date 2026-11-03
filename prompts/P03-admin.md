<!--
MODEL: opusplan   EFFORT: high
START:  /model opusplan   then   /effort high
MODE:   Plan mode first
OPTIONAL: Filament Blueprint (if purchased, via Boost)
BRANCH: phase/03-admin
-->

# P03 — Admin panel (Filament v5), including owner-controlled settings

Read `CLAUDE.md`, `docs/SPEC.md` §8, `docs/DOMAIN.md` (§2–§4, §8, §9), `docs/PLAN.md` P03, `docs/PROGRESS.md`. Use Boost `search-docs` for every Filament v5 API — do not write Filament v3 syntax from memory.

Principles: Arabic RTL default with English switch; AMORIS colors/logo on the panel but Filament's usability intact (no heavy theme); every state-changing button calls a domain Action (no business logic in resources); policies enforced in resources, actions, and relation managers.

## Plan first
Resources/pages/widgets list; permission matrix (owner vs staff, per resource and per action); how settings pages map to settings groups; notification flow. Wait for approval.

## Build (commit after each)
1. **Access**: guard `admin`, `canAccessPanel` (active admins only), login throttling, owner-only Admins + Roles/Permissions management (owner chooses exactly what staff can do — SPEC §8).
2. **Catalog**: Brands, Categories, Products (AR/EN tabs, gallery reorder, flags exclusive/featured/bestseller/new, SEO, notes) with Variants relation manager (size, SKU, price, compare-at, stock, active). Validation mirrors DB constraints. "Hide" = inactive; products with orders cannot be hard-deleted.
3. **Orders**: table filters (status, payment, date range, governorate), view page from snapshots, action buttons per allowed transition (via Actions; illegal ones hidden and rejected server-side), **set delivery fee** when unknown, mark paid, history timeline, print view. Show the order's `rules_snapshot` (stock mode used) to staff.
4. **Customers**: read-only with their orders and addresses.
5. **Home content**: Banners (desktop + mobile image), Home sections (visibility, sort, manual products with drag sort), Announcement.
6. **Settings pages** — one page per group in DOMAIN.md §9, Arabic labels and help text that explains each trade-off in plain words (e.g. stock deduction "عند الطلب" vs "عند التأكيد"), owner-only unless `settings.manage` granted, audit history visible to owner, cache bust on save.
7. **Dashboard**: orders by status, today/week/month totals, collected (paid) cash, latest orders, low-stock variants (threshold from settings).
8. **Notifications**: database notification for new orders (badge/poll), queued email to `orders.notification_emails`.

## Tests
Staff 403 on settings/admins/roles unless granted; owner full access; customer session cannot reach `/admin`; illegal transition rejected even if called directly; setting change creates an audit row and the storefront reads the new value; product + 3 variants via Filament form test helpers.

## Finish
Screenshots (AR) of dashboard, product edit, order view, settings page. Test output. PROGRESS.md.
