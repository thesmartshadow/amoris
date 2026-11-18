# P07 — Order design (STOP 1, for Ali's approval)

Scope: cart → checkout → `PlaceOrder` → staff transitions → customer/staff cancel, on PostgreSQL 18, Laravel 13.
Everything here reuses what P02–P06 built; new pieces are marked **new**.

| Piece | Status |
|---|---|
| `StockLedger::apply()` (only writer of stock; locks products → variants by id; refuses below zero) | exists (P02) |
| `OrderStock` (deduct / restore once, via `stock_deducted_at` / `stock_restored_at`) | exists (P06) |
| `OrderNumberGenerator::next()` (PostgreSQL sequence `order_number_seq`, prefix/year/padding from settings) | exists (P02) |
| `RulesSnapshot` (stock_deduction, delivery_fee_mode, flat_fee, customer_cancel_until; versioned jsonb) | exists (P02) |
| `TransitionOrder` (= **ConfirmOrder** / prepare / complete / staff cancel), `SetDeliveryFee`, `MarkOrderPaid` | exist (P03) |
| `CancelOrder` (customer) | exists (P06) |
| `OrderPlaced` event → `NotifyStoreOfNewOrder` (bell + queued after-commit email) | exists (P03), made after-commit here |
| `AddToCart`, `MergeGuestCart`, `CurrentCart` | exist (P05/P06) |
| `PlaceOrder`, `Checkout` quote, cart line actions, customer confirmation email, checkout/cart/success pages | **new** |

---

## 1. Global lock order (every write path)

```
carts (the user's one cart)  →  orders (one row)  →  products (id asc)  →  product_variants (id asc)  →  addresses (the user's, id asc)
```

- `PlaceOrder`: carts → products → variants → (optional address save: the user's address rows) — the order row is *inserted*, never waited on.
- `SaveAddress` / `DeleteAddress` / `MakeDefaultAddress`: the user's address rows only (no address writer takes product, variant or cart locks, so the address step closes no cycle).
- `TransitionOrder`, `CancelOrder`, `SetDeliveryFee`, `MarkOrderPaid`: orders → (products → variants through `StockLedger`).
- `StockLedger`, `UpdateVariant`, `BulkUpdateProducts`: products → variants (the `product_variants` trigger writes the product row, so the product lock always comes first — P02 rule, already enforced).
- `AddToCart`, cart qty/remove, `MergeGuestCart`: carts only (variants are read, not locked; checkout re-validates under lock).

No path takes these in the other direction, so lock waits cannot form a cycle. Every multi-row lock is `ORDER BY id`.
Every transaction still runs as `DB::transaction(..., attempts: 3)`: Laravel retries a whole attempt only on a deadlock / serialization error; a retried `PlaceOrder` attempt takes a new sequence number (gaps are allowed, DOMAIN §9).

## 2. Isolation level

**READ COMMITTED** (PostgreSQL default) + explicit `SELECT … FOR UPDATE`, re-reading every value a decision depends on *after* its lock is granted.
Why not SERIALIZABLE: every money/stock decision is taken on rows this transaction holds locked, so phantoms cannot change it; the only "does it exist" questions are the idempotency key and the order number, and those are guarded by a unique index and a sequence. SERIALIZABLE would only add retryable failures under load.
Reads that are deliberately *not* locked (documented trade-offs): the brand's `is_active` flag, the governorate row, and settings. A change committed while a placement is in flight is seen or not seen, never half-seen. The fee is still protected by the customer's quote (§5).

## 3. `PlaceOrder` (new): `app/Actions/Orders/PlaceOrder.php`

Input (from `CheckoutRequest`, nothing else is read):
- `idempotency_key` (uuid);
- `address_id` *or* a new address (`recipient_name`, `phone`, `governorate_id`, `area`, `address_line`, `notes`) + `save_address` bool;
- `customer_note` ≤ 500;
- `quote` (the lines fingerprint the page showed) and `delivery_fee_seen` (int|null).

Prices, totals, fees, stock and the user id never come from input. Unknown keys are ignored.

**Before the transaction** (no locks):
1. Auth + `accounts.require_verified_email` (re-checked on POST, not only on GET).
2. Validate the form (address rules shared with `SaveAddress`, phone via `IraqiMobile`); a saved `address_id` is looked up only among the user's own addresses (404 otherwise).
3. Idempotency fast path (§6).

**Transaction:**
1. Lock the user's cart row (`carts … FOR UPDATE`).
2. Idempotency re-check under the cart lock: if an order with this key now exists → return it (§6).
3. Load cart lines (variant id, qty). Empty → error `cart`.
4. Lock `products` of those variants (id asc), then `product_variants` (id asc); re-read `price`, `compare_at_price`, `stock`, `is_active`, product `is_active` / `published_at`, brand `is_active`.
5. Re-validate every line; collect **all** line problems (not just the first) — codes in §8:
   `unavailable` (variant/product/brand off or deleted) · `sold_out` (stock 0) · `insufficient` (qty > stock, carries `max`) · `over_limit` (qty > `commerce.max_qty_per_line` *now*, carries `max`).
6. Price the lines from the locked rows: `unit_price = variant.price`, `line_total = unit_price × qty`, `subtotal = Σ line_total` (asserted in PHP; `order_items_line_total` CHECK in the DB), `discount_total = 0` (no coupons; compare-at savings are shown, not discounted twice).
7. Read the rules **once**: `RulesSnapshot::current()` + governorate → fee (§4). `total = subtotal + (fee ?? 0)` (the `orders_total_consistent` CHECK backs it).
8. Quote check (§5): lines fingerprint and fee must equal what the customer saw → else `quote_changed` with the new numbers.
9. If any problem → throw `CheckoutRejected` (per-line errors) → **rollback; nothing written** (no order, no stock move, cart unchanged).
10. Optional address save (`SaveAddress`, own rows locked; skipped silently at the 20-address limit — the box is hidden then).
11. `number = OrderNumberGenerator::next(now)` (sequence).
12. Insert `orders` with snapshots: `customer_name` / `customer_email` (from the user now), shipping fields + `shipping_governorate_name` {ar,en}, `customer_note`, `locale` (page locale), `rules_snapshot`, `idempotency_key`, `placed_at`, `status=new`, `payment_status=unpaid`.
13. Insert `order_items` with snapshots: product name {ar,en}, brand name {ar,en}, gender, size, sku, unit/compare-at price, qty, line_total, image path (small conversion or null).
14. Insert the first history row: `null → new`, `user_id` = customer.
15. Stock by the snapshotted mode:
    - `on_place` → `OrderStock::deduct($order, OrderPlaced)` → `StockLedger::apply(−qty per variant)` (re-entrant locks, refuses negative), sets `stock_deducted_at`.
    - `on_confirm` → no movement; availability was checked in step 5 under lock.
16. Clear the cart lines (the cart row stays; the user keeps one cart).
17. `OrderPlaced::dispatch($order)` — the event implements **`ShouldDispatchAfterCommit`**: it is queued on the transaction and fires only after the outermost commit; a rollback discards it.

**After commit** (listeners, all queued / after-commit):
- `NotifyStoreOfNewOrder` (exists): bell to active admins with `orders.view`, one email to `orders.notification_emails` (fallback: active owners).
- **new** `SendOrderConfirmation`: customer email in `orders.locale` when `orders.send_customer_email` is on (number, lines, totals, fee note, governorate/area — no phone; DOMAIN §6.10).
- The session's checkout key is forgotten; the response is `303 → /{locale}/checkout/done/{number}`.

Database guards behind the PHP checks: `product_variants_stock_non_negative`, `orders_total_consistent`, `order_items_line_total`, `orders_restore_after_deduct`, unique `orders.idempotency_key`, unique `orders.number`, and the unique `stock_movements (order_id, variant_id, reason)` (one placement/confirmation/cancel movement per line, ever).

## 4. Delivery fee (snapshotted mode)

| `rules_snapshot.delivery_fee_mode` | fee at placement | `delivery_fee` | total | customer sees |
|---|---|---|---|---|
| `per_governorate` | governorate's fee | int | subtotal + fee | the fee |
| `per_governorate`, governorate fee null | — | null | subtotal | «تُحدَّد أجرة التوصيل بالهاتف» + `delivery.checkout_note` |
| `flat` | `flat_fee` (snapshotted) | int (null if the owner left it empty) | subtotal + fee | the fee |
| `on_call` | — | null | subtotal | «تُحدَّد أجرة التوصيل بالهاتف» |

Staff later set an unknown fee with `SetDeliveryFee` (open orders only, total recalculated, history row) — exists. Changing the mode or a governorate's fee after placement never touches existing orders (the fee is stored; the mode is in the snapshot).

## 5. The quote: the customer pays what they saw

The checkout page gets, from the server: lines (current price/qty), the governorate → fee table under the current mode, and `quote` = `sha256` of the canonical `[(variant_id, qty, unit_price)…]` (sorted). The form posts back `quote` and `delivery_fee_seen`.
`PlaceOrder` recomputes both under lock. A mismatch (an admin changed a price or fee, the cart changed in another tab) → rejected with `quote_changed`; the page reloads with the new numbers and a line note «السعر الآن …». A tampered quote can only cause a rejection: the order is always priced from the locked rows.

## 6. Idempotency end to end

1. `GET /checkout` issues `checkout.key` (uuid v4) into the session if none is pending (a reload keeps the same key) and renders it in the form.
2. Submit button: `disabled` + `aria-busy` from the first click until the response (Inertia `processing`); Enter cannot submit twice.
3. `POST /checkout` fast path: if an order with this key exists — same user → `303` to its success page; another user → `422 checkout` «انتهت صلاحية صفحة الطلب، أعد تحميلها» (no detail, logged without PII).
4. Inside the transaction, after the cart lock, the same check is repeated (closes the double-click race: the second request waits on the cart lock, then sees the committed order).
5. If the insert still hits the unique index, PostgreSQL has already aborted that transaction, so the exception is caught **outside** `DB::transaction` (after the rollback) and the replay lookup runs as a fresh statement → step 3 rules. With one cart per user and the cart lock, only a *different* user holding the same key can reach this path.
6. On success the session key is forgotten; the success page is a plain `GET /{locale}/checkout/done/{number}` (looked up among the user's own orders), so refresh = re-render, never a resubmit (POST → redirect → GET).
7. Back button to the checkout form after success: the browser may resubmit the old form with the old key → step 3 → the same success page. A fresh `GET /checkout` finds an empty cart → redirect to the cart with «سلّتك فارغة».
8. A replay with the same key but a different body returns the original order (standard idempotency semantics).

Rate limit `place-order`: 5/min and 30/hour per user (+ 10× per IP ceiling as in P05). Throttled → inline message on the form (P06 renderer, field `checkout`).

## 7. Staff and customer transitions (existing actions, behaviour unchanged except where noted)

- **Confirm** (`TransitionOrder` → `confirm`): lock order → `new → confirmed` allowed? → if snapshot is `on_confirm`: `OrderStock::deduct(OrderConfirmed)` → `StockLedger` locks products → variants, refuses below zero → **`InsufficientStock` rolls the whole confirmation back** (status stays `new`, no history row); Filament shows «المخزون لا يكفي — اتصل بالزبون» (exists in `ViewOrder`). `on_place` orders deduct nothing here.
- **Cancel** (staff `TransitionOrder` / customer `CancelOrder`): lock order → transition allowed (customer: snapshot `customer_cancel_until` too) → never if paid → `OrderStock::restore` only if `stock_deducted_at` set and `stock_restored_at` null → one `OrderCancelled` movement per line (unique index) → history row.
- **SetDeliveryFee**: lock order; open orders only; total = subtotal + fee; history row.
- **MarkOrderPaid**: lock order; idempotent; never for a cancelled order; `paid_at` (CHECK `orders_paid_has_paid_at`).

## 8. Error shape returned to the UI

`PlaceOrder` throws `CheckoutRejected` (extends `ValidationException`) → Inertia `back()` with errors; the page is re-rendered from the database, so line state is always fresh, and the first error is focused.

| error key | when | message (AR / EN), params |
|---|---|---|
| `lines.{variantId}` | per line, code `unavailable` | «لم يعد هذا الحجم متوفراً. احذفه للمتابعة.» |
| `lines.{variantId}` | `sold_out` | «نفد هذا الحجم.» |
| `lines.{variantId}` | `insufficient` (max) | «المتوفر الآن :max فقط.» |
| `lines.{variantId}` | `over_limit` (max) | «الحد الأقصى :max لكل حجم.» |
| `lines.{variantId}` | `price_changed` (from, to) | «تغيّر السعر من :from إلى :to.» |
| `lines` | any line problem | «راجع المنتجات المعلّمة.» (summary, `role=alert`) |
| `cart` | empty cart | «سلّتك فارغة.» |
| `quote` | quote/fee changed | «تغيّرت الأسعار أو أجرة التوصيل. راجع الطلب ثم أكّده.» |
| `checkout` | key of another user / throttled / not verified | generic line |
| address fields | validation | the P06 Arabic messages |

The cart page and drawer show the same codes as *warnings* before checkout (computed live from the DB; `price_changed` compares with **new** `cart_items.price_seen`, stored when a line is added or changed; "OK" clears it). The checkout button is disabled while a blocking line exists.

## 9. Races and how each is closed

| # | Race | Closed by |
|---|---|---|
| 1 | Two customers, last unit, `on_place` | variant (and product) row locks serialize; the second re-reads stock 0 → `sold_out`, rollback. Stock never < 0 (ledger check + CHECK). **Real parallel test.** |
| 2 | Same, `on_confirm` | both orders are accepted (documented trade-off of this mode); the two **confirmations** serialize on product/variant locks; the second fails `InsufficientStock`, stays `new`. **Real parallel test.** |
| 3 | Double click / network retry, same key | cart lock + key re-check under lock + unique index → one order, both responses show it. **Real parallel test.** |
| 4 | Two tabs, two keys, same cart | cart lock: the second finds the cart empty → `cart` error, link to orders; or `quote_changed` if the cart changed. |
| 5 | Back/refresh after success | PRG + replay rule (§6.6–6.7). |
| 6 | Another user replays a key | rejected, no data returned. |
| 7 | Cart edited in another tab mid-checkout | cart row lock serializes; quote mismatch if it changed before the lock. |
| 8 | Admin edits price / deactivates during checkout | before our lock → quote/line error; after → the admin write waits on our product lock (UpdateVariant locks product first). |
| 9 | Owner changes `stock_deduction` / fee mode / cancel policy mid-life | snapshot read once per placement; existing orders follow their snapshot. **Test.** |
| 10 | Governorate fee changed or governorate closed | fee in the quote; closed → address error. |
| 11 | Customer cancel vs staff confirm | order row lock; the second sees the new status and its rule. |
| 12 | Cancel twice (customer, staff, or both) | order lock + `stock_restored_at` + unique `(order, variant, OrderCancelled)` → restored once. **Test.** |
| 13 | Cancel of an order never deducted (`on_confirm`, not confirmed) | `stock_deducted_at` null → no restore. **Test.** |
| 14 | Paid vs cancel | order lock; paid never cancelled, cancelled never paid. |
| 15 | Notification for an order that rolled back | `ShouldDispatchAfterCommit` + after-commit queued mails. **Test.** |
| 16 | Queue worker reads the order before it exists | same: jobs are pushed after commit. |
| 17 | Sign-in merge vs checkout | both lock the cart row. |
| 18 | Guest's two parallel first adds create two carts (P05 Later) | **new**: `cart.add` uses Laravel's session `block()` for guests (Redis lock on the session), so the first add's token is visible to the second. |
| 19 | Settings `max_qty_per_line` lowered after add | `over_limit` at checkout, warning in cart. |
| 20 | Verification turned on mid-checkout | POST re-checks. |
| 21 | Order-number collision after a prefix change | sequence never repeats + unique `orders.number`. |
| 22 | Deadlock between placement and admin stock/variant edits | single lock order (§1) + `attempts: 3` as a safety net. **Parallel test across products.** |

## 10. Tests first (next step, shown failing before the build)

- `tests/Concurrency/*` (**new**, its own testsuite + CI step, never mixed with the `RefreshDatabase` suite): real commits on a **separate database `amoris_test_concurrency`**, migrated + settings-seeded in `beforeAll`, the test's own rows deleted after each test (no global truncation, so the main suite's settings/reference data are never wiped).
  Harness: the parent disconnects DB + Redis **before** `pcntl_fork`; each child `DB::purge()`s and reconnects (and Redis), waits on a barrier (an advisory lock the parent holds, released once all children are blocked on it), runs the action, writes its outcome to a result table, then exits with `posix_kill(getmypid(), SIGKILL)` so no PHPUnit/Laravel shutdown handler closes shared sockets. CI already loads `pcntl` (posix is built in).
  Cases: last unit in `on_place` (exactly one order, stock 0, one movement); two confirmations in `on_confirm`; same key twice (one order); cross-product orders in opposite line order (no deadlock, both succeed).
- `tests/Feature/Checkout/*`: tampered price/total/fee/user_id ignored; inactive product/variant/brand, sold out, insufficient, over limit → no order, no stock change, cart unchanged, per-line errors; quote changed; empty cart; fee for each mode incl. unknown (null fee, total excludes it, success page note); verified-email gate (GET and POST); settings changed after placement (stock mode, fee mode, cancel policy) don't change that order; user B cannot view/cancel/replay A's order; cancel twice → restored once; never-deducted → no restore; paid not cancellable; notifications after commit only and not on rollback; customer email in the order's locale and only when `send_customer_email`; rate limit; snapshots (name/email/shipping/items/rules) stay when the user/product change later; first history row.
- Cart: qty update/remove (own lines only), server totals, price/stock warnings, guest double-first-add.
- Playwright AR phone: add 2 sizes → register → check email → sign in → checkout with a new address → success → order in the account and in `/admin` → staff confirms → completes → marks paid → the customer sees each step.

## 11. Pages (mobile first)

- Cart drawer (Sheet, end side) + `/{locale}/cart`: lines with size, qty stepper (min(stock, max) bound), remove, warnings, server subtotal, «الدفع نقداً عند الاستلام», checkout button in the thumb zone.
- `/{locale}/checkout`: one scrolling page — saved addresses as radio cards (default first) or a new address (+ save), governorate drives the fee line, note, summary, COD only, delivery note, sticky submit in the thumb zone (no layout jump with the keyboard: in flow, not fixed while an input is focused).
- `/{locale}/checkout/done/{number}`: number, items, address, COD, fee or «تُحدَّد بالهاتف», delivery note, "the shop will call you to confirm".

## 12. Open points for Ali

1. **Quote check** (§5): rejecting a submit whose prices/fee changed since the page was shown (customer re-confirms) — recommended; alternative is to place at the new price silently.
2. **On-confirm oversell** stays as designed (DOMAIN §3): two customers can both order the last unit; the second confirmation fails and staff call the customer.
3. **Saving a new address at the 20-address limit**: the checkbox is hidden; the order still goes through.
4. **Step 0 residual**: registration now answers alike, but someone can register an *unused* email with their own password and then sign in — learning that the email had no account (3 tries/min per address keeps it slow). Closing it fully means activation-before-sign-in (verification mandatory for every new account), which conflicts with `accounts.require_verified_email` being optional. Accept the residual, or make activation mandatory?

### Answers (Ali, 2026-11-18)
1. Refuse and re-confirm (signed quote, old → new per line, one tap with the same key).
2. Keep on_confirm; admin «المخزون لا يكفي» badge on new orders whose lines exceed today's stock.
3. At the limit, the new address is used for this order only, with a one-line note.
4. Accept the residual. Pre-account-takeover is closed by the reset through the emailed link: it ends every session and remember-me token, marks the email verified, and (STOP 2, F6) clears the cart and addresses saved while the email was unproven. The 30-day prune (F1) removes only unverified accounts nobody ever used, so a squatter who signed in once stays until the owner resets.
