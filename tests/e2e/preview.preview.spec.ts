import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { totp } from './support/admin';
import { waitForInteractive } from './support/interactive';
import {
    addSize,
    adminOpenOrder,
    adminOrderAction,
    words,
} from './support/journey';

// The client preview on Render (docs/PREVIEW-RENDER.md), run with playwright.preview.config.ts:
// the gate, the HTTPS headers, the banner, the client's customer placing an order with the saved
// address, and the client's owner signing in with the authenticator code and confirming it.
// Secrets come from PREVIEW_ENV_FILE (the private credentials file) and are never printed.

const file = (
    process.env.PREVIEW_ENV_FILE ?? '~/.config/amoris/preview-credentials.env'
).replace(/^~/, homedir());
const env = Object.fromEntries(
    readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => /^[A-Z_]+=/.test(line))
        .map((line) => [
            line.slice(0, line.indexOf('=')),
            line.slice(line.indexOf('=') + 1),
        ]),
) as Record<string, string>;
const BANNER = 'نسخة معاينة — البيانات للعرض فقط';
/** Chrome notes these on its own; anything else in the console fails a flow */
const ALLOWED_CONSOLE =
    /Cross-Origin-Opener-Policy header has been ignored|favicon/;

test.use({
    httpCredentials: {
        username: env.STAGING_USER,
        password: env.STAGING_PASSWORD,
    },
});

function consoleErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error' && !ALLOWED_CONSOLE.test(m.text())) {
            errors.push(m.text());
        }
    });
    return errors;
}

test('private, out of search engines, HTTPS headers on; /up open for the health check', async ({
    baseURL,
}) => {
    const get = (path: string, auth = false) =>
        fetch(new URL(path, baseURL), {
            redirect: 'manual',
            headers: auth
                ? {
                      Authorization: `Basic ${Buffer.from(`${env.STAGING_USER}:${env.STAGING_PASSWORD}`).toString('base64')}`,
                  }
                : {},
        });
    expect((await get('/ar')).status).toBe(401);
    expect((await get('/admin/login')).status).toBe(401);
    expect((await get('/favicon.ico')).status).toBe(401);
    expect((await get('/up')).status).toBe(200);

    const home = await get('/ar', true);
    expect(home.status).toBe(200);
    expect(home.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(home.headers.get('content-security-policy')).toContain(
        "'strict-dynamic'",
    );
    if (baseURL?.startsWith('https://')) {
        expect(home.headers.get('strict-transport-security')).toContain(
            'max-age=31536000',
        );
        expect(home.headers.get('content-security-policy')).toContain(
            'upgrade-insecure-requests',
        );
        expect(
            home.headers
                .getSetCookie()
                .every((cookie) => /; secure/i.test(cookie)),
        ).toBe(true);
    }
    expect(await (await get('/robots.txt', true)).text()).toContain(
        'Disallow: /',
    );
});

test('the client customer: banner, AMORIS bottle, saved address, order placed, in «My orders»', async ({
    page,
}) => {
    const errors = consoleErrors(page);
    const w = words('ar');

    await page.goto('/ar');
    await expect(page.getByTestId('preview-banner')).toHaveText(BANNER);
    await page.goto('/en');
    await expect(page.getByTestId('preview-banner')).toHaveText(
        'Preview copy — data for display only',
    );

    await page.goto('/ar/login');
    await waitForInteractive(page);
    await page.getByLabel(w.email).fill(env.PREVIEW_CUSTOMER_EMAIL);
    await page
        .getByLabel(w.password, { exact: true })
        .fill(env.PREVIEW_CUSTOMER_PASSWORD);
    await page.getByRole('button', { name: w.signIn, exact: true }).click();
    await page.waitForURL(/\/ar\/account/);

    await page.goto('/ar/products/amoris-femme');
    await addSize(page, 'ar', 50, 1);
    await page.goto('/ar/checkout');
    await waitForInteractive(page);
    await expect(
        page.getByRole('heading', { level: 1, name: w.checkout }),
    ).toBeVisible();
    await page.getByRole('button', { name: w.place }).click();
    await page.waitForURL(/\/ar\/checkout\/done\//);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        w.doneTitle,
    );
    const number = (await page.locator('main bdi').first().innerText()).trim();
    expect(number).toMatch(/^[A-Z]+-\d{4}-\d+$/);

    await page.goto('/ar/account/orders');
    await waitForInteractive(page);
    await expect(
        page.getByRole('link', { name: new RegExp(number) }),
    ).toBeVisible();
    // the two seeded orders and the new one
    await expect(
        page.getByRole('link', { name: /[A-Z]+-\d{4}-\d+/ }),
    ).toHaveCount(3);
    test.info().annotations.push({ type: 'order', description: number });
    expect(errors).toEqual([]);
});

test('the client owner: password + authenticator code, banner, demo orders in every status, confirms the new order', async ({
    page,
}) => {
    const errors = consoleErrors(page);

    await page.goto('/admin/login');
    await expect(page.getByTestId('preview-banner')).toContainText(BANNER);
    await page.locator('input[type="email"]').fill(env.PREVIEW_OWNER_EMAIL);
    await page
        .locator('input[type="password"]')
        .fill(env.PREVIEW_OWNER_PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.locator('input[autocomplete="one-time-code"]').click();
    await page.keyboard.type(totp(env.PREVIEW_OWNER_TOTP_SECRET));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });
    await expect(page.getByTestId('preview-banner')).toContainText(BANNER);

    await page.goto('/admin/orders');
    const table = page.locator('.fi-ta-table');
    for (const status of ['جديد', 'مؤكد', 'قيد التجهيز', 'مكتمل', 'ملغي']) {
        await expect(
            table.getByText(status, { exact: true }).first(),
        ).toBeVisible();
    }

    // the newest «new» order (the customer flow's, or a seeded one) → confirmed
    const newest = table.locator('tbody tr', { hasText: 'جديد' }).first();
    const number =
        (await newest.innerText()).match(/[A-Z]+-\d{4}-\d+/)?.[0] ?? '';
    expect(number).not.toBe('');
    await adminOpenOrder(page, number);
    await adminOrderAction(page, 'تأكيد الطلب');
    await expect(
        page.locator('.fi-badge', { hasText: 'مؤكد' }).first(),
    ).toBeVisible();
    expect(errors).toEqual([]);
});
