# Phase 6 — Customer accounts

Read CLAUDE.md, docs/SPEC.md §6, docs/DOMAIN.md §4, §6, §7, docs/PLAN.md P6.

Task: Phase P6 only. Reuse the starter kit's Fortify auth; restyle with the AMORIS design and translate fully (AR/EN, including validation messages and emails). Plan first, wait for approval.

- Register (name, email, password), login, logout, forgot/reset password by email. No OTP, no SMS. Rate limits on login, register, reset.
- Account area: profile (name, email, phone with Iraqi validation/normalization per DOMAIN.md §7), change password, addresses (CRUD, one default, governorate from list), wishlist, orders list, order detail with status and status history, cancel while `new` (calls the CancelOrder action from P7 — if not built yet, stub the button behind a feature flag and note it in PROGRESS.md).
- Guest cart → user cart merge on login and on registration (sum quantities, clamp to stock and max qty). Redirect back to where the user was (e.g. checkout).

Tests: IDOR tests for addresses, orders, wishlist via direct URLs and IDs; default-address uniqueness; cart merge cases; phone normalization (`+9647…`, Arabic-Indic digits). Playwright: register → logout → login in AR on mobile.

Update PROGRESS.md, commit.
