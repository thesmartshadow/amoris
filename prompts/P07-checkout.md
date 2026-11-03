# Phase 7 — Cart, checkout and orders (critical path)

Read CLAUDE.md, docs/SPEC.md §7–8, docs/DOMAIN.md §2–4 and §6 carefully, docs/PLAN.md P7.

This is the most important phase. Correctness over speed. Use TDD: write the failing tests for the PlaceOrder and CancelOrder rules first, show them to me, then implement.

Plan first, wait for approval. The plan must include the exact transaction steps, lock order, error shape returned to the UI, and how idempotency works end to end.

Build:
1. Cart (drawer + page): change qty, remove, totals always recomputed on the server; warnings when a line's stock or price changed since it was added.
2. Checkout (auth required; guests are sent to login and come back with their cart): choose saved address or add a new one (optionally save it), governorate drives delivery fee per D2, customer note, order summary, payment method "cash on delivery" only, confirm button.
3. `App\Actions\Orders\PlaceOrder`: one DB transaction; lock variants `FOR UPDATE` ordered by id; revalidate active + stock + max qty; recompute prices; create order with number (D4), shipping snapshot, items snapshot (names AR/EN, brand, size, sku, prices, image path); decrement stock; clear cart; record history; dispatch `OrderPlaced` after commit. Unique `idempotency_key`: a repeated submit returns the existing order.
4. `App\Actions\Orders\CancelOrder` and status transitions: restore stock exactly once, record history.
5. Success page with order number, items, address, COD note, delivery-fee note when null.
6. Notifications (queued, after commit): customer confirmation email in the order's locale; admin database notification + email.

Required tests (all must pass):
- two parallel checkouts for the last unit → exactly one succeeds (real concurrency against Postgres, not mocks);
- double submit with the same key → one order;
- tampered price/total in the request has no effect;
- inactive product/variant or insufficient stock → no order, no stock change, clear per-line error;
- cancel restores stock once even if called twice;
- user cannot see or cancel another user's order;
- emails/notifications are queued only after commit.

Playwright: full journey AR mobile — add 2 sizes → register → checkout with new address → success page → order visible in account and in /admin.

When done, show me the full diff summary for review before merging. Update PROGRESS.md.
