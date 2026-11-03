# Phase 2 — Domain and data

Read CLAUDE.md, docs/DOMAIN.md (all), docs/PLAN.md P2, docs/PROGRESS.md.

Task: Phase P2 only. Use test-driven development for the non-trivial parts (Arabic search normalizer, order status transitions, policies).

Plan first, then wait for approval. The plan must list: every migration with columns, indexes and constraints (unique, foreign keys with on-delete behavior, partial unique index for one default address per user, CHECK constraints for non-negative stock/prices, `compare_at_price > price` when set); enums; models with casts and relations; policies; media collections and conversions; factories; seeders.

Rules:
- Money is unsigned bigint IQD. Stock is unsigned int.
- Enable `pg_trgm`; add a GIN trigram index on `products.search_text`. Implement `App\Domain\Search\ArabicNormalizer` exactly per DOMAIN.md §5 with unit tests covering each rule.
- `OrderStatus::canTransitionTo()` implements DOMAIN.md §2; test every allowed and forbidden transition.
- Seed: all Iraqi governorates (AR + EN names, fee null by default), ~6 brands, ~30 products across men/women/unisex with 1–3 sizes each, some discounted, some out of stock; owner admin from env vars; `staff` role with operational permissions only.
- Policy tests: two customers, each with orders/addresses/wishlist; prove neither can reach the other's data.

Finish: `php artisan migrate:fresh --seed` output, test output, phpstan output, update PROGRESS.md, commit.
