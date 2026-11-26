# AMORIS — QA plan for staging UAT (P10b) and go-live (P10c)

Automated coverage already in place (run before every release): Pest (unit, feature, policies,
IDOR, real-concurrency checkout suite), Playwright journeys (AR + EN, phone + desktop, both stock
modes — `tests/e2e/journeys.spec.ts`), axe (0 findings), CSP (0 violations), Lighthouse (mobile
92–97 / 100 / 100). This plan covers what only people on real devices and networks can judge. The machine run of the same sheet (P10a-QA, `docs/QA-RUN-1.md`) is the baseline the tester starts from.

The tester's sheet is `docs/client/UAT-CHECKLIST-AR.xlsx` (Arabic; cases, device matrix, defect log,
summary with the exit criteria computed). This document is the plan behind it.

## 1. Environment

- **Staging** on the production VPS: `APP_STAGING=true` (basic auth + noindex), production build,
  TLS, real SMTP with SPF/DKIM/DMARC, off-site backups on. Real catalog imported (`--dry-run` clean).
- Test customers use real inboxes (one Gmail, one Outlook/Hotmail) to judge deliverability.
- Orders placed during UAT are cancelled/deleted before go-live (`docs/RUNBOOK.md`).

## 2. Device / browser matrix

| Code | Device | Browser | Network | Languages |
|---|---|---|---|---|
| AND | Ali's Android phone | Chrome | real 4G (not Wi-Fi) + Wi-Fi | AR + EN |
| IOS | an iPhone (iOS 17+) | Safari | real 4G + Wi-Fi | AR + EN |
| DCH | desktop / laptop | Chrome | office broadband | AR + EN |
| DSF | Mac | Safari | broadband | AR + EN |
| DFF | desktop | Firefox | broadband | AR + EN |

Minimum to pass: every case on **AND + IOS in Arabic**; checkout and orders cases on all five in
Arabic and on AND + DCH in English; admin cases on DCH (owner) and AND (owner on the phone).

## 3. Areas and cases (IDs match the sheet)

| Area | Cases | What is judged |
|---|---|---|
| BR — browse & search | BR-01…BR-08 | home (3D or still fallback), collections, filters and sort in the URL, Arabic search variants, product page (sizes, gallery, notes, similar), language switch, RTL |
| CA — cart | CA-01…CA-05 | add, quantity limits, remove, sold-out size, guest cart kept after sign-in |
| AC — account | AC-01…AC-07 | register, e-mail verification, sign in/out, forgotten password, profile + phone, addresses, wishlist, Back after sign-out on a shared phone |
| CO — checkout | CO-01…CO-10 | each delivery-fee mode (per governorate, governorate without a fee, flat, by phone), saved / new address, confirmation page and e-mail, double tap = one order, cash-on-delivery wording |
| OR — customer orders | OR-01…OR-04 | order list and detail, cancel within the policy, cancel refused after confirmation, paid orders never cancellable |
| AD — admin (owner) | AD-01…AD-14 | sign-in with app code, remember device, products + sizes + photos (shown with «ظاهر في المتجر»), stock adjust, order lifecycle, delivery fee on an order, mark / unmark paid, cancel restores stock, print, settings reach the store, home sections / banners / announcement, customers, account log |
| ST — staff | ST-01…ST-05 | set-up code by e-mail, permissions (no settings / money without the grant), owner signs a staff account out everywhere |
| ED — edge cases | ED-01…ED-08 | sold out while in checkout, price changed while in checkout, unknown delivery fee, unverified e-mail (when required), session expired (419), slow / offline network, very long names, Arabic-digit setting |
| EM — e-mail | EM-01…EM-06 | order confirmation, new-order alert to the store, verification, password reset, admin set-up code, the order e-mail in the customer's language (no e-mail is sent on a status change — not in the spec) — **inbox, not spam**, in Gmail and Outlook, correct language |
| PF — performance (real 4G) | PF-01…PF-04 | home first content, product page, menu / filter sheet taps feel instant, 3D phone telemetry ×3 (P08/P09 open item) |

## 4. Severity

| Level | Arabic | Meaning | Examples |
|---|---|---|---|
| **Blocker** | حاجبة | a customer cannot order, money / stock / data is wrong, a security hole, the admin cannot run orders | checkout fails, wrong total, stock goes negative, another customer's order visible |
| **Major** | كبيرة | a main flow works only with a workaround, or looks broken to customers | e-mail lands in spam, wrong delivery fee shown, an Arabic page in English, a layout broken on iPhone |
| **Minor** | صغيرة | cosmetic or rare, does not stop anyone | spacing, a translation wording, an icon direction |

## 5. Exit criteria (go-live, P10c)

1. **Zero open blockers** anywhere.
2. **Zero open majors in checkout (CO), customer orders (OR) and admin orders (AD-05…AD-09)**;
   other majors have an owner-approved plan (date or "after launch").
3. Every case run on AND + IOS in Arabic; CO/OR on all five browsers in Arabic.
4. Every EM case: **inbox, not spam**, in both Gmail and Outlook.
5. PF: on real 4G, the home page shows content in ≤ 3 s and the product page in ≤ 2.5 s (median
   of 3), taps answer without a visible delay; 3D telemetry ×3 recorded.
6. A restore from the real bucket done once on the server (`docs/RUNBOOK.md` §8).
7. Owner sign-off on the summary sheet.

The summary sheet computes 1–3 from the case results and the defect log.

## 6. Process

1. Two sessions with the owner's tester (≈ 1 hour each): customer flows, then admin flows.
2. Results go into the sheet (✓ / ✗ / — per device and language); every ✗ becomes a row in the
   defect log with steps, device, a screenshot and a severity.
3. Fixes ship as normal releases (`scripts/deploy/deploy.sh`); the case is re-run on the device
   that failed; the defect is closed by the tester, not the developer.
4. When the exit criteria hold: owner signs; P10c switches STAGING off.
