import type { Page, Request } from '@playwright/test';
import { LOCALES, customer, expect, test } from './support/qa';
import { addSize, emptyCart, w, waitForInteractive } from './support/store';

// P10a-QA: forms sent before the page hydrated, on a slow network (the store's JS held back
// 6 s, as on a weak 4G phone) on every device, Arabic and English. Each submission must be a
// POST whose fields never reach a URL (address bar, history, logs), and the flow must still
// work. Recorded as HY-EARLY-<form>. The `hyd` QA customer.

const HOLD_MS = 6_000;

async function slowScripts(page: Page): Promise<void> {
    await page.route(/\/build\/assets\/.+\.js$/, async (route) => {
        await new Promise((r) => setTimeout(r, HOLD_MS));
        await route.continue().catch(() => undefined);
    });
}

function watchNavigations(page: Page): { method: string; url: string }[] {
    const navigations: { method: string; url: string }[] = [];
    page.on('request', (r: Request) => {
        if (r.isNavigationRequest() && r.frame() === page.mainFrame()) {
            navigations.push({ method: r.method(), url: r.url() });
        }
    });
    return navigations;
}

async function notHydrated(page: Page): Promise<void> {
    expect(
        await page.evaluate(
            () => document.documentElement.dataset.motion ?? null,
        ),
        'still before hydration',
    ).toBeNull();
}

function noFieldInUrl(
    navigations: { method: string; url: string }[],
    values: string[],
): void {
    for (const { url } of navigations) {
        for (const value of values) {
            expect(url, 'a field value in a URL').not.toContain(
                encodeURIComponent(value),
            );
            expect(url).not.toContain(value);
        }
    }
    expect(
        navigations.some((n) => n.method === 'POST'),
        'sent as a POST',
    ).toBe(true);
}

for (const locale of LOCALES) {
    const c = w(locale);

    test(`forms sent before hydration on a slow network (${locale})`, async ({
        page,
        qa,
    }) => {
        test.setTimeout(300_000);
        qa.for(locale);
        const me = customer(qa.device, locale, 'hyd');

        await qa.case('HY-EARLY-login', async () => {
            await slowScripts(page);
            const navigations = watchNavigations(page);
            await page.goto(`/${locale}/login`, {
                waitUntil: 'domcontentloaded',
            });
            await page.locator('input[name="email"]').fill(me.email);
            await page.locator('input[name="password"]').fill(me.password);
            await notHydrated(page);
            await page.locator('main form button[type="submit"]').click();
            await page.waitForURL(`**/${locale}/account`, { timeout: 30_000 });
            noFieldInUrl(navigations, [me.email, me.password]);
            await page.unroute(/\/build\/assets\/.+\.js$/);
        });

        await qa.case('HY-EARLY-address', async () => {
            await slowScripts(page);
            const navigations = watchNavigations(page);
            await page.goto(`/${locale}/account/addresses/new`, {
                waitUntil: 'domcontentloaded',
            });
            const line =
                locale === 'ar'
                    ? 'شارع الفحص المبكر ٩'
                    : 'Early check street 9';
            await page.locator('input[name="phone"]').fill('07701234567');
            await page
                .locator('select[name="governorate_id"]')
                .selectOption({ index: 1 });
            await page
                .locator('input[name="area"]')
                .fill(locale === 'ar' ? 'الحلة' : 'Hilla');
            await page
                .locator(
                    'input[name="address_line"], textarea[name="address_line"]',
                )
                .first()
                .fill(line);
            await notHydrated(page);
            await page
                .locator('main form button[type="submit"]')
                .first()
                .click();
            await page.waitForURL(`**/${locale}/account/addresses`, {
                timeout: 30_000,
            });
            noFieldInUrl(navigations, ['07701234567', line]);
            await page.unroute(/\/build\/assets\/.+\.js$/);
            await page.reload();
            await waitForInteractive(page);
            await expect(
                page.locator('main address', { hasText: line }),
            ).toHaveCount(1);
            // leave the address book empty for the next run
            const del = page.getByRole('button', {
                name: locale === 'ar' ? 'حذف' : 'Delete',
            });
            while ((await del.count()) > 0) {
                await del.first().click();
                await page
                    .getByRole('dialog')
                    .getByRole('button', {
                        name:
                            locale === 'ar' ? 'احذف العنوان' : 'Delete address',
                    })
                    .click();
                await page.waitForTimeout(400);
            }
        });

        await qa.case('HY-EARLY-profile', async () => {
            await slowScripts(page);
            const navigations = watchNavigations(page);
            await page.goto(`/${locale}/account/profile`, {
                waitUntil: 'domcontentloaded',
            });
            const name =
                locale === 'ar'
                    ? `زبون مبكر ${qa.device}`
                    : `Early ${qa.device}`;
            await page
                .locator('main form')
                .first()
                .locator('input[name="name"]')
                .fill(name);
            await notHydrated(page);
            await page
                .locator('main form')
                .first()
                .locator('button[type="submit"]')
                .click();
            await page.waitForLoadState('load');
            noFieldInUrl(navigations, [name]);
            await page.unroute(/\/build\/assets\/.+\.js$/);
            await page.goto(`/${locale}/account/profile`);
            await expect(
                page.locator('input[name="name"]').first(),
            ).toHaveValue(name);
        });

        await qa.case('HY-EARLY-checkout', async () => {
            await emptyCart(page, locale);
            await page.goto(`/${locale}/products/cardamom-coffee`);
            await addSize(page, locale, 30, 1);
            await slowScripts(page);
            const navigations = watchNavigations(page);
            await page.goto(`/${locale}/checkout`, {
                waitUntil: 'domcontentloaded',
            });
            await page.locator('input[name="phone"]').fill('07701234567');
            await page
                .locator('select[name="governorate_id"]')
                .selectOption({ index: 1 });
            await page
                .locator('input[name="area"]')
                .fill(locale === 'ar' ? 'الحلة' : 'Hilla');
            await page
                .locator(
                    'input[name="address_line"], textarea[name="address_line"]',
                )
                .first()
                .fill('QA early checkout 1');
            await notHydrated(page);
            // checkout's place-order button is disabled in the server HTML (its idempotency key
            // and the quote live in the page's state): an early tap sends nothing
            const place = page.getByRole('button', { name: c.place });
            await expect(place).toBeDisabled();
            await place.click({ force: true }).catch(() => undefined);
            await page.waitForTimeout(500);
            expect(navigations.filter((n) => n.method === 'POST')).toEqual([]);
            for (const { url } of navigations) {
                expect(url).not.toContain('07701234567');
            }
            // once the JS arrives, what was typed is kept and the order goes through
            await page.unroute(/\/build\/assets\/.+\.js$/);
            await waitForInteractive(page);
            await expect(page.locator('input[name="phone"]')).toHaveValue(
                '07701234567',
            );
            await expect(place).toBeEnabled();
            await place.click();
            await page.waitForURL(new RegExp(`/${locale}/checkout/done/`));
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(
                c.doneTitle,
            );
            await emptyCart(page, locale);
        });

        await qa.case('HY-EARLY-forgot', async () => {
            await page.context().clearCookies();
            await slowScripts(page);
            const navigations = watchNavigations(page);
            const nobody = `nobody-early-${qa.device}-${Date.now()}@example.test`;
            await page.goto(`/${locale}/forgot-password`, {
                waitUntil: 'domcontentloaded',
            });
            await page.locator('input[name="email"]').fill(nobody);
            await notHydrated(page);
            await page.locator('main form button[type="submit"]').click();
            await page.waitForLoadState('load');
            noFieldInUrl(navigations, [nobody]);
            await page.unroute(/\/build\/assets\/.+\.js$/);
            await waitForInteractive(page);
            await expect(page).toHaveURL(
                new RegExp(`/${locale}/forgot-password$`),
            );
        });
    });
}
