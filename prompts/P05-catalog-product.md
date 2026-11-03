# Phase 5 — Catalog, search, product page

Read CLAUDE.md, docs/SPEC.md §4–5, docs/DOMAIN.md §1 and §5, docs/DESIGN.md §4–5 and §8, docs/PLAN.md P5.

Task: Phase P5 only. Plan first, wait for approval.

Catalog and search:
- Listing pages: all, by gender (رجالي / نسائي / للجنسين), by category, by brand. Filters: category, brand (multi), price range (based on lowest active variant price), size, in stock. Sort: newest, price asc/desc, bestsellers, featured. State lives in the URL (shareable, back button works). Efficient queries (no N+1; check with Laravel Boost / query log).
- Search overlay (keyboard: `/` or ⌘K opens it) with instant suggestions + full results page. Uses the normalized trigram search from P2; match by product name (AR/EN) and brand.
- Every card shows gender color coding via `data-gender` + text chip.

Product page:
- Gallery (swipe on mobile, zoom on desktop), brand, name, description, type (gender), concentration, availability.
- Size selector: each size shows its own price/stock; switching updates price, compare-at price and availability without a full reload; out-of-stock sizes visible but disabled; quantity clamped to stock and the max-qty setting.
- Add to cart (server validates), add to wishlist (guests are asked to log in).
- Optional fragrance family and top/heart/base notes, only when present.
- Similar products: same gender, then same family or brand, excluding itself, in stock first.
- SEO: localized title/description, canonical, hreflang, JSON-LD Product with one Offer per variant (IQD, availability), breadcrumbs.

Tests: feature tests for each filter and sort; search tests with Arabic spelling variants (أ/ا/إ, ة/ه, ى/ي, tashkeel) and English; add-to-cart rejects inactive or out-of-stock variants and tampered prices. Playwright: open product → change size → price and stock update; out-of-stock size disabled; works in AR and EN on mobile.

Update PROGRESS.md, commit.
