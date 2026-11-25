import { expect, test } from '@playwright/test';

// P10a: the store's JS starts after the first paint, so on a slow phone a form can be sent before
// React has hydrated it — a native submission. The forms had no method, so that was a GET to the
// same page with every named field in the URL (P10a probe: GET /ar/login?email=…&password=…):
// in the address bar, the history and any log of full URLs. Each store form now names its own
// route with method="post", so the early submit is an ordinary POST that the server handles
// (Laravel 13 PreventRequestForgery accepts `Sec-Fetch-Site: same-origin` without a token; a
// browser that does not send it gets a 419) and nothing it carries reaches a URL. JavaScript off
// stands in for "not hydrated yet". No registration here: the store allows 3 a minute per address
// and accounts/checkout/a11y register. The signed-in forms (checkout, address book) are checked
// in journeys.spec and accounts.spec.

test.use({ javaScriptEnabled: false });

// a fresh address per test: the store throttles sign-ins and reset links per e-mail (5 a minute,
// 1 a minute, a failure cap an hour), so a fixed one is refused (429) on the next run
const nobody = () =>
    `nobody-early-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;

const forms: { path: string; fields: () => Record<string, string> }[] = [
    {
        path: '/ar/login',
        fields: () => ({ email: nobody(), password: 'typed-early-1' }),
    },
    {
        path: '/en/login',
        fields: () => ({ email: nobody(), password: 'typed-early-2' }),
    },
    // no account has this address: no reset e-mail is sent
    { path: '/ar/forgot-password', fields: () => ({ email: nobody() }) },
];

for (const { path, fields: make } of forms) {
    test(`${path}: sent before hydration it is a POST and no field reaches a URL`, async ({
        page,
    }) => {
        const fields = make();
        const navigations: { method: string; url: string }[] = [];
        const statuses: number[] = [];
        page.on('request', (r) => {
            if (r.isNavigationRequest()) {
                navigations.push({ method: r.method(), url: r.url() });
            }
        });
        page.on('response', (r) => {
            if (r.request().isNavigationRequest()) {
                statuses.push(r.status());
            }
        });
        await page.goto(path);
        for (const [name, value] of Object.entries(fields)) {
            await page.locator(`input[name="${name}"]`).fill(value);
        }
        await page.locator('form button[type="submit"]').click();
        await page.waitForLoadState('load');

        // the page, the POST, then wherever the server sends the visitor back
        expect(navigations.length).toBeGreaterThanOrEqual(2);
        expect(navigations[1].method).toBe('POST');
        expect(new URL(navigations[1].url).pathname).toBe(path);
        // handled, not refused: a redirect back with the outcome (a 419 would be a refusal)
        expect(statuses[1]).toBe(302);
        for (const { url } of navigations) {
            expect(new URL(url).search).toBe('');
            for (const value of Object.values(fields)) {
                expect(url).not.toContain(encodeURIComponent(value));
            }
        }
    });
}
