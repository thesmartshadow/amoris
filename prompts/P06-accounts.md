<!--
MODEL: sonnet   EFFORT: high
START:  /model sonnet   then   /effort high
MODE:   Plan mode first
SKILLS: amoris-ui · AGENT: security-auditor (IDOR pass at the end)
BRANCH: phase/06-accounts
-->

# P06 — Customer accounts

Read `CLAUDE.md`, `docs/SPEC.md` §6, `docs/DOMAIN.md` §4, §6, §7, §9 (accounts, orders), `docs/PLAN.md` P06. Load `amoris-ui`.

Reuse the starter kit's Fortify auth — restyle it in the AMORIS design and translate everything (pages, validation messages, emails). No OTP, no SMS.

## Plan first, then build
- Register (name, email, password), login, logout, forgot/reset by email; rate limits on login/register/reset; password rules sensible (not hostile). Respect `accounts.require_verified_email` (verification flow exists but only gates checkout when on).
- Account area: profile (name, email, phone via `IraqiPhone`), change password, addresses (CRUD, one default, governorate select, recipient name/phone may differ from account), wishlist, orders list, order detail (snapshot data, status + history, payment status), cancel button shown and allowed per `orders.customer_cancel_until` (calls `CancelOrder`; if P07 not merged yet, wire to an interface and complete in P07 — note in PROGRESS.md).
- Guest cart → user cart merge on login and registration (sum quantities, clamp to stock and max qty, tell the user if something was reduced). Return to the intended page (e.g. checkout).
- Transactional emails (verify, reset, later order emails) share one branded, bilingual, accessible email layout.

## Tests
IDOR via direct URLs and IDs for addresses, orders, wishlist; default address uniqueness; phone normalization (`+9647…`, `9647…`, Arabic-Indic digits, spaces); merge cases (overlap, exceeding stock, inactive variant); cancel policy for each setting value. Playwright AR mobile: register → logout → login → add address.

## Finish
`security-auditor` focused on account routes. Fix. PROGRESS.md, commit.
