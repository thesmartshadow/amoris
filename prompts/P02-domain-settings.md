<!--
MODEL: opus   EFFORT: high   (ultrathink on the schema plan)
START:  /model opus   then   /effort high
MODE:   Plan mode first
AGENT:  security-auditor (end of phase)   OPTIONAL: superpowers TDD
BRANCH: phase/02-domain
-->

# P02 — Domain, data and settings

Read `CLAUDE.md`, `docs/DOMAIN.md` (all — every section is binding), `docs/PLAN.md` P02, `docs/PROGRESS.md`. Use Laravel Boost `search-docs` and its schema tools.

## Step 1 — Schema plan (ultrathink)
Present, before any code:
- every migration: columns with exact types, nullability, defaults; indexes (incl. GIN trigram on `products.search_text`, partial unique `addresses(user_id) WHERE is_default`); foreign keys with on-delete behavior (orders must survive product/variant deletion — `set null` + snapshots); CHECK constraints (stock ≥ 0, prices ≥ 0, `compare_at_price IS NULL OR compare_at_price > price`, qty > 0);
- the PostgreSQL sequence for order numbers and how the number is formatted from settings;
- enums (`Gender`, `Concentration`, `OrderStatus`, `PaymentStatus`, `StockDeductionMode`, `DeliveryFeeMode`, `CancelPolicy`) and the transition table for `OrderStatus`;
- settings classes and keys exactly as in DOMAIN.md §9, defaults, cache strategy, `settings_audits` table, and the `RulesSnapshot` value object stored on orders;
- models, casts, relations, translatable attributes, media collections + conversions (AVIF/WebP, widths 320/640/960/1440, `responsive_images`);
- policies for every customer-facing model;
- what you deliberately did **not** model and why.
Wait for approval.

## Step 2 — Implement with TDD where logic exists
1. Enums + `OrderStatus::canTransitionTo()` — tests for every allowed and forbidden pair.
2. `App\Domain\Search\ArabicNormalizer` — tests for each rule in DOMAIN.md §5 (tashkeel, tatweel, alef forms, ة, ى, ؤ, ئ, Arabic-Indic digits, Latin lowercase) and idempotency (`normalize(normalize(x)) === normalize(x)`). Model observer keeps `search_text` updated on product/brand/variant changes.
3. `App\Domain\Phone\IraqiPhone` normalizer/validator (DOMAIN.md §7) with tests.
4. Migrations + models + factories. `migrate:fresh` must run clean on Postgres.
5. Settings layer: typed groups, defaults, cached reads, audit on save, `RulesSnapshot::current()`; tests for defaults, audit row, cache bust.
6. Order number generator from the sequence + settings; test uniqueness under parallel calls.
7. Policies + tests with two customers (A cannot view/update/delete B's orders, addresses, wishlist, cart).
8. Seeders: Iraq's governorates (AR + EN names, fee null), ~6 sample brands, ~30 products spread over men/women/unisex with 1–3 sizes, some discounted, some out of stock, notes on some; owner admin from env; `staff` role with operational permissions only (orders.view/update, products.view, stock.update) — permission names listed in PROGRESS.md.

## Finish
- Outputs: `migrate:fresh --seed`, Pest, PHPStan.
- Run the `security-auditor` subagent on policies, settings and schema constraints; fix findings.
- Update PROGRESS.md (decisions, permission list). Commit per step.
