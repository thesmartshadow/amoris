<!--
MODEL: opus (or fable)   EFFORT: xhigh   (ultrathink on the transaction design; /effort max only to debug a concurrency failure)
START:  /model opus   then   /effort xhigh
MODE:   Plan mode first
AGENT:  security-auditor · OPTIONAL: superpowers test-driven-development
BRANCH: phase/07-checkout
-->

# P07 — Cart, checkout and orders (hard gate ★)

Read `CLAUDE.md`, `docs/SPEC.md` §7–§8, `docs/DOMAIN.md` §2, §3, §4, §6, §9 — every line — and `docs/PLAN.md` P07.

This is the money path. Correctness over speed. Test-first.

## Step 1 — Design (ultrathink, no code)
Write out and show me:
- `PlaceOrder`: transaction boundaries, isolation level, lock order (variants by id), what is re-validated, how prices/fee/total are computed, how `RulesSnapshot` is captured, what happens in each stock mode, when events/notifications fire (after commit), the exact error shape returned to the UI per line.
- `ConfirmOrder` (incl. `on_confirm` deduction and failure path), `CancelOrder` (restore exactly once via `stock_deducted_at`/`stock_restored_at`), `SetDeliveryFee`, `MarkPaid`.
- Idempotency end to end: key issued with the checkout page, unique constraint, behavior on replay (same user → same order; different user → reject), button state, back-button resubmits.
- Every race you can think of and how the design closes it.
Wait for approval.

## Step 2 — Tests first (show me them failing)
- two **real parallel** checkouts (separate DB connections/processes against Postgres) for the last unit → exactly one order, stock 0, no negative stock, in **both** stock modes (in `on_confirm`, two confirmations race);
- same idempotency key twice → one order;
- tampered price/total/fee in the request → ignored;
- inactive product/variant, insufficient stock, qty above limit → no order, no stock change, per-line errors;
- cancel twice → stock restored once; cancel of an order whose stock was never deducted → no restore;
- changing `commerce.stock_deduction` or `delivery.fee_mode` after an order is placed doesn't change that order's behavior;
- delivery fee for each mode, including unknown fee → total excludes it and success page shows the note;
- user B cannot view/cancel user A's order;
- emails/notifications dispatched only after commit (and not at all on rollback).

## Step 3 — Build
1. Cart drawer + page: qty changes, remove, server-recomputed totals, line warnings when price/stock changed since added.
2. Checkout (auth; guests go to login and return with merged cart; `accounts.require_verified_email` respected): saved address or new one (option to save), governorate drives fee per mode, note, summary, payment method shown as "الدفع نقداً عند الاستلام" only, confirm button disabled while submitting.
3. Actions above; order number from sequence + settings.
4. Success page: number, items, address, COD, delivery note/fee note, what happens next (the shop will call to confirm).
5. Notifications after commit: customer confirmation (order locale, `orders.send_customer_email`), admin database notification + email to `orders.notification_emails`.
6. Playwright AR mobile journey: add two sizes → register → checkout with a new address → success → order visible in account and in `/admin` → staff confirms → completes → marks paid → customer sees it.

## Finish
- Run `security-auditor` on the whole money path; fix every High/Critical.
- `/code-review`. Then show me a diff summary for my review before merge. PROGRESS.md.
