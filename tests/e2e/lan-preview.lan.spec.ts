import { devices, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { waitForInteractive } from './support/interactive';
import {
    addSize,
    checkoutSignedIn,
    fillAddress,
    placeOrder,
} from './support/journey';

// P10a-fixes: the core flows over plain HTTP on a LAN address — a page the browser does NOT treat
// as a secure context (no crypto.subtle). Every other project runs on localhost/127.0.0.1, which
// browsers treat as secure, so they could not see that signed-in pages hung there: Inertia's
// history encryption needs crypto.subtle (docs/qa/p10a-fixes/ROOT-CAUSE.md).
// Runs only as the `lan` project, with PLAYWRIGHT_LAN_URL set to the LAN-preview stack
// (scripts/design/lan-serve.sh locally, a second server on the runner's own address in CI).
// The same flows must pass over HTTPS on the real domain at staging (PLAN.md P10b).

const phone = devices['Pixel 7'];
test.use({
    viewport: phone.viewport,
    deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
});

/** Chrome's note that COOP is ignored on an http origin is the only console error allowed. */
const ALLOWED_CONSOLE = /Cross-Origin-Opener-Policy header has been ignored/;

function watch(page: Page): { problems: string[] } {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error' && !ALLOWED_CONSOLE.test(m.text())) {
            problems.push(`console: ${m.text()}`);
        }
    });

    return { problems };
}

/** Taps an account section in the section strip and waits for its page (client-side visit). */
async function openSection(page: Page, name: string, path: RegExp) {
    const nav = page.getByRole('navigation', { name: 'أقسام الحساب' });
    await nav.getByRole('link', { name, exact: true }).click();
    await page.waitForURL(path, { timeout: 10_000 });
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute(
        'aria-current',
        'page',
    );
}

test('lan (plain http): cart → sign in → checkout → account sections → sign out → sign in', async ({
    page,
}) => {
    test.setTimeout(240_000);
    const { problems } = watch(page);

    // the guard: this project proves nothing on a secure origin (localhost, 127.0.0.1, https)
    await page.goto('/ar/products/jasmine-veil');
    expect(
        await page.evaluate(() => window.isSecureContext),
        'PLAYWRIGHT_LAN_URL must be a plain-http LAN address, not localhost or https',
    ).toBe(false);

    // add to cart → checkout → sign in (an Inertia visit that lands on a signed-in page)
    await addSize(page, 'ar', 50, 1);
    await checkoutSignedIn(page, 'ar', 'lan', 'زبون الشبكة المحلية');
    await fillAddress(page, 'ar');
    const number = await placeOrder(page, 'ar');

    // every section of the account, by tapping the strip (client-side visits between signed-in pages)
    await page.goto('/ar/account');
    await waitForInteractive(page);
    await openSection(page, 'طلباتي', /\/ar\/account\/orders$/);
    await expect(
        page.getByRole('link', { name: new RegExp(number) }),
    ).toBeVisible();
    await openSection(page, 'العناوين', /\/ar\/account\/addresses$/);
    await openSection(page, 'المفضلة', /\/ar\/wishlist$/);
    await openSection(page, 'بياناتي', /\/ar\/account\/profile$/);
    await openSection(page, 'نظرة عامة', /\/ar\/account$/);

    // the header's menu sheet (phones): wishlist, account, then sign out from there → home
    const menu = async () => {
        await page.getByRole('button', { name: 'القائمة' }).click();
        return page.getByRole('dialog');
    };
    await (
        await menu()
    )
        .getByRole('link', { name: 'المفضلة', exact: true })
        .click();
    await page.waitForURL(/\/ar\/wishlist$/, { timeout: 10_000 });
    await (
        await menu()
    )
        .getByRole('link', { name: 'الحساب', exact: true })
        .click();
    await page.waitForURL(/\/ar\/account$/, { timeout: 10_000 });
    await (
        await menu()
    )
        .getByRole('button', { name: 'تسجيل الخروج', exact: true })
        .click();
    await page.waitForURL(/\/ar$/, { timeout: 10_000 });

    // sign in from the sign-in page itself → the account, without a refresh
    await page.goto('/ar/login');
    await waitForInteractive(page);
    await page
        .getByLabel('البريد الإلكتروني')
        .fill('e2e-journey-lan@example.test');
    await page
        .getByLabel('كلمة المرور', { exact: true })
        .fill('journey-lan-p10a');
    await page.getByRole('button', { name: 'دخول', exact: true }).click();
    await page.waitForURL(/\/ar\/account$/, { timeout: 10_000 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'زبون الشبكة المحلية',
    );

    // no visible "can't reach the store" toast: the network was fine all along
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    expect(problems).toEqual([]);
});
