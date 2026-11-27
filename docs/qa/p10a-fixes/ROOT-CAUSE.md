# P10a-fixes #1 — sign-in and navigation dead on the LAN URL: root cause

**Reported (Ali, hands-on, http://192.168.0.120:8080, lan-serve.sh production build):** tapping
"sign in" does nothing until a refresh; client-side navigation slow / "as if offline"; the account
links (overview, orders, addresses, wishlist, profile, sign out) do nothing on tap.

## Root cause

The P09 route middleware `Inertia\Middleware\EncryptHistory` (commit `df78abe`, audit S10) asks
the browser to encrypt the history entry of every signed-in page (checkout, account, wishlist).
Inertia encrypts with `window.crypto.subtle`. Browsers expose `crypto.subtle` only in a **secure
context**: HTTPS, `localhost` or `127.0.0.1`. `http://192.168.0.120:8080` is not one. Every earlier
automated run used localhost or 127.0.0.1, so none of them could see this.

In Inertia 3.11 (`@inertiajs/core` `src/history.ts`, `getPageData`), the rejection from
`encryptHistory()` is never passed on to the promise the history queue is waiting on:

```js
return new Promise((resolve) => {
  return page2.encryptHistory ? encryptHistory(pageWithClonedProps).then(resolve) : resolve(pageWithClonedProps);
});
```

So the queue's promise never settles. The rejection surfaces once as an uncaught "Unable to
encrypt history". After that, every later history operation in the tab waits forever behind it:
the account links, guest pages and sign-out. A full reload starts a new queue. That is why a
refresh "fixes" it, until the next signed-in page.

## Evidence (named runs, `evidence/`)

| Run | Host | What it shows |
|---|---|---|
| `run1-lan-ip-first-pass.log` | 192.168.0.120 | `POST /ar/login` → **302** → `GET /ar/account` (X-Inertia) → **200**, then `Encryption is not supported in this environment. SSL is required.` + pageerror `Unable to encrypt history`; URL stays `/ar/login`. The account links' XHRs return **200** but the URL never changes. |
| `run2-lan-ip.log` | 192.168.0.120 | the same; account → home link: no navigation after 8 s; `isSecureContext false`, `crypto.subtle undefined` |
| `run2-localhost-control.log` | localhost | **control**: same script, same build, same stack. Sign-in lands on `/ar/account`; orders → addresses → wishlist each navigate; account → home in **83 ms**; `isSecureContext true`, `subtle object` |
| `run3-lan-ip-toast-recorder.log` | 192.168.0.120 | a MutationObserver recording every toast: **no toast** during the whole failing run |
| `toastctl.cjs.txt` (positive control script) | 192.168.0.120 | dispatching `inertia:networkError` shows `TOAST-SHOWN تعذّر الاتصال بالمتجر…`, so the recorder sees toasts |
| `run4-lan-spec-RED-before-fix.log` | 192.168.0.120 | the new `lan` e2e project fails before the fix: stuck on `/ar/login` after signing in |
| `run5-lan-spec-GREEN-after-fix.log` | 192.168.0.120 | the same spec passes with the LAN-preview profile (9 s) |

The `/ar/collections/men` probe in run 2 timed out on **both** hosts. That was a selector
problem in the probe script (a hidden link), not a symptom, and is not used as evidence.

## Hypotheses rejected (with the line that rules each out)

- **Secure session/remember cookies not stored:** run1 `COOKIES` shows every cookie
  `"secure":false`, stored for `192.168.0.120`. The stack runs `APP_ENV=local`
  (`session.secure` false). The login POST was authenticated: the next XHR got the account page.
- **CSP connect-src blocking Inertia XHR:** CSP is `connect-src 'self'`, which matches the LAN
  origin. No `requestfailed` event and no CSP violation appeared in any run.
- **upgrade-insecure-requests / HSTS:** neither header was sent (`LOGIN HEADERS` in run1). Both
  are emitted only when `app()->isProduction() && $request->isSecure()`.
- **Trusted hosts/proxies, absolute URLs from APP_URL:** every redirect `Location` is
  `http://192.168.0.120:8080/...` (request host), and lan-serve.sh already fails on any
  `localhost` in the HTML.
- **Network-error toast masking it:** it did not fire (run3 plus the positive control). The
  failure was silent: one uncaught page error, then a hang.

## Fix

- `App\Http\Middleware\EncryptSignedInHistory` replaces `EncryptHistory` on both signed-in
  route groups. It encrypts unless `amoris.security.lan_preview` is on.
- `amoris.security.lan_preview` = `AMORIS_LAN_PREVIEW && APP_ENV !== 'production'`, so it is
  **always false in production** (`ProductionConfigTest`). Production over HTTPS keeps every P09
  protection unchanged: encrypted history, Secure cookies, HSTS, upgrade-insecure-requests and
  the CSP.
- The LAN-preview profile is `compose.lan.yaml`, applied only by `scripts/design/lan-serve.sh`.
  The script fails if the profile is not active. `docker compose up -d app` returns to the
  normal stack.
- The network-error toast (`use-network-error-toast.ts`) now speaks only for a real transport
  failure (`ERR_NETWORK`). Inertia also routes errors thrown while *handling a successful
  response* into `networkError`. Those are now logged and left uncancelled, so a
  misconfiguration can never read as "check your connection".
- The `lan` e2e project (`tests/e2e/lan-preview.lan.spec.ts`) runs the core flows on a
  plain-http LAN address and first asserts `isSecureContext === false`. CI runs it against a
  second server on the runner's own address with the profile. The main suite stays on 127.0.0.1
  with encryption on.
- Staging (PLAN.md P10b): the same flows must pass over HTTPS on the real domain with history
  encryption on.

## Sibling sweep (code assuming a secure context)

`grep -rn "crypto.randomUUID|crypto.subtle|navigator.clipboard|navigator.share|serviceWorker|navigator.storage|getRandomValues" resources/js`
finds only `components/night/perf/telemetry.ts:12`, which already avoids `randomUUID` for this
exact reason. Nothing else in the store's code needs a secure context.
