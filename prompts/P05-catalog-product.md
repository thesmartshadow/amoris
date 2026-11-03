<!--
MODEL: opusplan   EFFORT: high
START:  /model opusplan   then   /effort high
MODE:   Plan mode first
SKILLS: amoris-ui · AGENTS: design-critic, rtl-a11y-auditor
BRANCH: phase/05-catalog
-->

# P05 — Catalog, search and product page

Read `CLAUDE.md`, `docs/SPEC.md` §4–§5, `docs/DOMAIN.md` §1, §5, §9 (catalog settings), `docs/DESIGN.md` §4, §6–§8, `docs/PLAN.md` P05. Load `amoris-ui`.

## Plan first
Routes and URL scheme (localized, stable slugs), query design (one query per listing + eager loads; price-from computed in SQL; index usage — show EXPLAIN for the main listing and search queries on seeded data), filter/sort state in URL, components. Wait for approval.

## Catalog and search
- Listings: all, by gender (رجالي / نسائي / للجنسين — gender landing pages take their field color), by category, by brand. Filters: category, brand (multi), price range (lowest active variant price), size, in stock. Sort: newest, price ↑/↓, bestsellers, featured. Respect `catalog.show_out_of_stock` / `out_of_stock_last`.
- URL is the state (shareable, back button works, Inertia partial reloads, no full page flashes). Pagination or "load more" with proper links for SEO.
- Search overlay (opens with `/` and ⌘/Ctrl+K and the header button) with debounced suggestions (products + brands) and a full results page. Uses `ArabicNormalizer` on the query + trigram similarity; ranking: exact brand/name match > prefix > similarity.
- Gender coding on every card (`data-gender` + text chip).

## Product page
- Gallery: swipe on mobile, zoom on desktop, keyboard accessible, responsive AVIF/WebP.
- Brand, name, description, type (gender), concentration (`·EDP·` label), availability.
- Dieline size selector: price, old price and stock update per size without reload; unavailable sizes visible, disabled, labelled; qty clamped to stock and `commerce.max_qty_per_line`.
- Add to cart (server validates; flight animation hook left for P08), wishlist (guest → login prompt that returns here).
- Fragrance family + top/heart/base notes only when present.
- Similar products (`catalog.similar_products_count`): same gender, then family/brand, in stock first, excluding itself.
- SEO: localized title/description (fallback from settings), canonical, hreflang, JSON-LD Product with one Offer per variant (IQD, availability), BreadcrumbList.

## Tests
Each filter and sort; Arabic search variants (أ/إ/ا, ة/ه, ى/ي, with tashkeel, Arabic-Indic digits in sizes) and English; out-of-stock setting behavior; add-to-cart rejects inactive/out-of-stock/over-limit and ignores client prices. Playwright AR/EN mobile: open product → switch size → price/stock change → disabled size cannot be selected → add to cart → count updates.

## Finish
`design-critic` + `rtl-a11y-auditor` on listing, search, product. Fix. PROGRESS.md, commit.
