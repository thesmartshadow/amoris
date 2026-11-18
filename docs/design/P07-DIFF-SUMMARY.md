# P07 — diff summary for review (STOP 2)

Branch `phase/07-checkout`, `59dd375..cc3181c` (main → branch head), 114 files, +5255 / −139 (incl. 28 screenshots).
Design: `docs/design/P07-ORDER-DESIGN.md` (approved with Ali's §12 answers). Not merged.

## 1. Money path — key functions

| File | What it does |
|---|---|
| `app/Actions/Orders/PlaceOrder.php` | `__invoke(User, input)`: verified gate → key (uuid) → replay fast path → cart non-empty → address (own saved one or new, `SaveAddress::rules()`) → `DB::transaction(attempts: 3)` → `place()`. `place()`: lock cart → replay re-check → lock products, then variants (id order) → `CartContents::states()` on locked rows → **all** line problems → rules once (`RulesSnapshot::current()`) → fee (`DeliveryFee`) → `Quote::verify` + `equals` (else `CheckoutRejected::quote(old→new)`) → optional address save (skipped at the limit) → number (sequence) → order + items (snapshots) + history `null→new` → `OrderStock::deduct` if `on_place` → cart emptied → `OrderPlaced` (after commit). `UniqueConstraintViolationException` on `orders_idempotency_key_unique` caught **outside** the transaction → replay. `replay()`: same customer → that order; another → generic refusal. |
| `app/Domain/Checkout/Quote.php` | Signed quote (HMAC-SHA256 over the app key, own prefix, `hash_equals`): governorate, lines `[variant, qty, unit price]`, fee, total. Only compared, never used to price. |
| `app/Domain/Checkout/CheckoutQuotes.php` | `for(User)` = one signed quote per active governorate; `quote()` = the same computation PlaceOrder runs under lock. |
| `app/Domain/Checkout/CartContents.php` | `lines(Cart)`; `states(ids)` = one query: on sale (size, product published, brand active), stock, price; `priced()` canonical order. |
| `app/Domain/Checkout/LineProblem.php` | `unavailable · sold_out · insufficient(max) · over_limit(max) · price_changed(from,to)`; messages AR/EN. |
| `app/Domain/Checkout/DeliveryFee.php` | per_governorate / flat (snapshotted flat fee) / on_call → `null` = confirmed by phone (total excludes it). |
| `app/Domain/Checkout/CheckoutRejected.php` | ValidationException: `lines.{variant}` + `lines`, `quote` (+ `quoteChange` flash), `cart`, `checkout`, address fields. |
| `app/Domain/Checkout/CheckoutPages.php` | props for cart, checkout (quotes per governorate, saved addresses, `addressBookFull`), success page. |
| `app/Http/Controllers/Store/CheckoutController.php` | GET issues the session key (kept until an order is placed), verified gate, empty cart → cart page; POST → 303 to `checkout/done/{number}` (own orders only); a replayed key adds «أُرسل من قبل». |
| `app/Actions/Cart/UpdateCartLine.php` + `Store/CartController.php` | qty (≤ min(stock, limit), refreshes `price_seen`), remove, acknowledge prices; own cart only (404), cart row locked. |
| `app/Domain/Orders/StockShortfall.php` + `OrderResource` | «المخزون لا يكفي» badge on new, not-yet-deducted orders whose lines exceed today's stock (list column + order page, computed at render). |
| `app/Events/OrderPlaced.php` | `ShouldDispatchAfterCommit`. Listeners `NotifyStoreOfNewOrder` (bell + store email) and **new** `SendOrderConfirmation` (order locale, `send_customer_email`) — both queued. |
| `app/Notifications/OrderConfirmationEmail.php` + `mail/orders/*` | number, lines, totals, fee or «تُحدَّد بالهاتف», governorate/area, COD, next steps; no phone. |
| Routes / limits | `cart` page, `cart/items/{variant}` PATCH/DELETE, `cart/acknowledge`, `checkout` GET/POST (`auth:web`, `throttle:place-order` 5/min + 30/h per customer, 50/min per IP), `checkout/done/{number}`; `cart.add` blocks on the session (guest double first add); throttled form → inline error. |
| Migration | `cart_items.price_seen` (display only, CHECK ≥ 0). |

Step 0 / §12.4: `RegisterCustomer` + `RegisterCustomerController` (one answer for new/taken emails, `AccountExistsNotice` ≤ 1/10 min), `ResetUserPassword` marks the email verified (sessions end via AuthenticateSession, Fortify rotates the remember token), `User::prunable()` + daily `model:prune`.

UI: cart drawer (`cart-host`, optional `cartDrawer` prop on open), cart page, checkout page (saved/new address, fee per governorate, quote re-confirm panel, thumb-zone submit, in flow while a field is focused), success page; screens `docs/design/screens/p07/` (390/1440 × AR/EN).

## 2. Tests

Feature (PostgreSQL, RefreshDatabase) — all pass:
- **PlaceOrderTest (11)**: placed + server-priced + snapshotted + cart emptied · on_place deducts once via ledger · on_confirm deducts nothing · tampered price/total/fee/discount/user/status ignored · unavailable line ×6 (inactive size/product/brand, sold out, insufficient, over limit) → nothing written, per-line messages · empty cart · own saved address only · save address / full book · snapshot survives later changes · success page own only (404 for others) · auth + verified gate GET/POST.
- **QuoteAndIdempotencyTest (10)**: price changed → no order, old→new per line + totals, one tap with the same key places it · fee changed · cart changed in another tab · forged body / bad signature / missing quote · other governorate's quote · same key twice → one order · new key after success, empty cart → cart · other customer's key → generic refusal · rate limit inline · replayed key says «already placed», newer items stay in the cart.
- **DeliveryFeeAndRulesTest (7)**: fee per mode ×5 incl. unknown → total excludes it, success page note · staff set the fee later · on_place → on_confirm switch keeps the order's rule · on_confirm → on_place likewise · cancel policy snapshotted · cancel twice → restored once; never deducted → nothing · customer steps list status changes only.
- **OrderNotificationsTest (5)**: bell + store email + customer email in the order locale · `send_customer_email` off · outer transaction rolls back → nothing sent, nothing stored · refused checkout sends nothing · email content without phone.
- **CartTest (7)**, **InsufficientStockBadgeTest (2)**, **AccountTakeoverTest (4)**, **RegistrationTest (10)**.

Real parallel (`tests/Concurrency`, forked processes, own DB `amoris_test_concurrency`, advisory-lock barrier; own CI step):

| Race | Result |
|---|---|
| 6 customers, last unit, on_place | 1 order, stock 0, one `order_placed` movement; 5 × `CheckoutRejected` (sold out under lock) |
| on_confirm: 2 orders for the last unit, 2 confirmations in parallel | both placed; 1 confirmed (stock 0), 1 `InsufficientStock`, stays `new`, not deducted |
| same idempotency key ×4 in parallel | 1 order; all 4 answer with its number |
| 8 orders, same two products in opposite line order | all placed, stock 50 → 42 each, no deadlock |
| customer cancel ‖ staff cancel, same order | 1 cancel; stock restored once; one `order_cancelled` movement |

5/5 pass, 3 consecutive local runs + CI. Mutation check: PlaceOrder's product/variant locks removed → the last-unit test **fails**; restored → passes.

Test-first evidence: the tests were committed before the build (`76f9698`). Today's tests run against the pre-build code (implementation files reset to `76f9698`): **56 failed, 1 passed** in the feature set; **5/5 failed** in the race suite. Most fail at the first missing piece (the `cart_items.price_seen` column the cart helper writes, 47 tests), the rest on missing routes/behaviour. The one that passed before the build: "a password reset signs out every session" (already true from P06's AuthenticateSession + Fortify's remember-token rotation). Note: the first red run in this session was weaker than it looked — the format hook had turned my `sizeOf()` helper into `count()`; fixed, and the run above is the clean one.

E2E (`tests/e2e/checkout.spec.ts`, AR phone): two sizes as a guest → drawer → checkout → login → register → check email → sign in → back at checkout (cart merged) → new address → success (number, refresh = same page, back → empty cart) → order in the account → `/admin` confirm → prepare → complete → mark paid → the customer sees every step + «مدفوع». Full e2e suite 26/26 serially.

Gates: Pint ✓ · PHPStan ✓ · Pest 694 ✓ · race suite 5 ✓ · lint ✓ · types ✓ · build + SSR ✓ · Playwright 26 ✓.

## 3. Reviews

- **/code-review (high)**: 6 findings, 6 fixed (minus stepper above max, per-language separator, double cart load, email alignment, no alert per line, replayed key explained).
- **security-auditor (money path)**: **0 Critical, 0 High**. Lows fixed: F2 retry after a committed order now returns it (not "cart empty"); F3 full address book never fails the order; F4 order listeners queued (a mail failure never 500s a placed order); F5 replay catch matches the key's constraint name. **Needs Ali**: F1, F6 below.

## 4. Needs your decision — resolved

**Ali, 2026-11-18: approved as recommended.** Built before the merge: F1 = prune only accounts unverified and never used (no sign-in via `users.first_signed_in_at`, no orders, addresses or wishlist) + `User::prune()` re-checks under the user row lock; F6 = order confirmation only to verified emails; a reset of an unproven email clears the cart and saved addresses. Consequences and option B: PROGRESS.md decisions log.


1. **F1 (medium) — the 30-day prune vs optional verification.** With `accounts.require_verified_email` off (default), real customers are never asked to verify; one who registers, saves addresses/wishlist and does not order within 30 days is deleted. Options: (a) prune only when verification is required; (b) prune only accounts with no addresses, wishlist or sign-in after registering; (c) send a "confirm or we remove it" email at day 23. Recommended: (b) + re-check "no orders" inside the delete.
2. **F6 (low) — mails to an unproven address.** With verification off, someone can register an email they do not own and order: the order confirmation then goes to that address with text they chose (name, area); and after the real owner resets, the squatter's saved addresses stay. Options: send the customer confirmation only to verified emails; on the reset that proves the email, clear addresses/cart saved before verification. Recommended: both.
3. Not covered on a real phone yet: the "no layout jump with the keyboard" behaviour of the checkout (built in flow; LAN URL on request).
4. Local dev data: my test orders used demo stock; I refilled `tuberose-satin` 50 ml through the ledger (`admin_adjust`, note "local dev: refill after P07 e2e runs"); `customer0@demo.amoris.test` has a throwaway local password.
