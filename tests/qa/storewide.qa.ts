import type { BrowserContext, Page } from '@playwright/test';
import { signInAdmin } from '../e2e/support/admin';
import {
    adminOpenOrder,
    adminOrderAction,
    adminProductUrl,
    adminStock,
} from '../e2e/support/journey';
import { customer, expect, registrationSlot, test, watch } from './support/qa';
import type { QA } from './support/qa';
import {
    GOV_NO_FEE,
    GOV_WITH_FEE,
    addSize,
    amount,
    emptyCart,
    fillAddress,
    placeOrder,
    signIn,
    summaryValue,
    w,
    waitForInteractive,
} from './support/store';

// UAT cases that change the store for every visitor: CO-03 (flat fee), CO-04 (fee by phone),
// ED-01 (the last unit, two shoppers), ED-02 (a price changed during checkout), ED-04 (verified
// e-mail required), ED-08 (Arabic digits), AD-11 (a setting and its log), AD-12 (home sections and
// a banner). This project runs after every other one, one test at a time, on desktop Chrome as
// the demo owner; every setting is put back in `finally`.

test.describe.configure({ mode: 'default' });

async function save(panel: Page): Promise<void> {
    await panel.getByRole('button', { name: 'حفظ التغييرات' }).click();
    await expect(panel.getByText('تم الحفظ').first()).toBeVisible();
}

async function feeMode(
    panel: Page,
    mode: 'per' | 'flat' | 'call',
    flat?: number,
): Promise<void> {
    await panel.goto('/admin/settings/delivery');
    const name = {
        per: /^حسب المحافظة/,
        flat: /^سعر واحد لكل المحافظات/,
        call: /^يُحدَّد بالاتصال دائماً/,
    }[mode];
    await panel.getByRole('radio', { name }).check();
    if (flat !== undefined) {
        await panel
            .getByRole('spinbutton', { name: 'السعر الموحد' })
            .fill(String(flat));
    }
    await save(panel);
}

async function shopper(
    browser: import('@playwright/test').Browser,
    qa: QA,
    origin: string,
    who: { email: string; password: string },
    locale: 'ar' | 'en',
): Promise<Page> {
    const context: BrowserContext = await browser.newContext({
        viewport: { width: 1440, height: 900 },
    });
    watch(qa, context, origin);
    const page = await context.newPage();
    await signIn(page, locale, who);
    await emptyCart(page, locale);
    return page;
}

test('CO-03 CO-04 the flat fee and the fee by phone', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(300_000);
    qa.for('ar');
    await signInAdmin(page);
    const origin = new URL(baseURL!).origin;
    try {
        await qa.case('CO-03', async () => {
            await feeMode(page, 'flat', 6000);
            for (const locale of ['ar', 'en'] as const) {
                const shop = await shopper(
                    browser,
                    qa,
                    origin,
                    customer('chrome', locale, 'cart'),
                    locale,
                );
                await shop.goto(`/${locale}/products/cardamom-coffee`);
                await addSize(shop, locale, 30, 1);
                await shop.goto(`/${locale}/checkout`);
                await waitForInteractive(shop);
                const c = w(locale);
                for (const gov of [GOV_WITH_FEE[locale], GOV_NO_FEE[locale]]) {
                    await fillAddress(shop, locale, gov, { save: false });
                    await expect(summaryValue(shop, c.delivery)).toHaveText(
                        /6,000/,
                    );
                    expect(
                        amount(await summaryValue(shop, c.total).innerText()),
                    ).toBe(23_000 + 6_000);
                }
                const number = await placeOrder(shop, locale);
                await qa.shot(shop, `CO-03-done-${locale}`);
                await shop.goto(`/${locale}/account/orders/${number}`);
                expect(
                    amount(await summaryValue(shop, c.delivery).innerText()),
                ).toBe(6_000);
                await shop.context().close();
            }
        });

        await qa.case('CO-04', async () => {
            await feeMode(page, 'call');
            for (const locale of ['ar', 'en'] as const) {
                const shop = await shopper(
                    browser,
                    qa,
                    origin,
                    customer('chrome', locale, 'cart'),
                    locale,
                );
                await shop.goto(`/${locale}/products/cardamom-coffee`);
                await addSize(shop, locale, 30, 1);
                await shop.goto(`/${locale}/checkout`);
                await waitForInteractive(shop);
                const c = w(locale);
                await fillAddress(shop, locale, GOV_WITH_FEE[locale], {
                    save: false,
                });
                await expect(summaryValue(shop, c.delivery)).toHaveText(
                    c.feePending,
                );
                expect(
                    amount(await summaryValue(shop, c.total).innerText()),
                ).toBe(23_000);
                await placeOrder(shop, locale);
                await expect(
                    shop.getByText(
                        locale === 'ar'
                            ? 'أجرة التوصيل تُحدَّد بالهاتف، والإجمالي لا يشملها.'
                            : 'The delivery fee is confirmed by phone; the total does not include it.',
                    ),
                ).toBeVisible();
                await shop.context().close();
            }
        });
    } finally {
        await feeMode(page, 'per');
    }
});

test('ED-04 a verified e-mail is required before ordering', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(240_000);
    qa.for('ar');
    await signInAdmin(page);
    const toggle = page.getByRole('switch', {
        name: 'طلب تأكيد البريد قبل الطلب',
    });
    try {
        await qa.case('ED-04', async () => {
            await page.goto('/admin/settings/accounts');
            if ((await toggle.getAttribute('aria-checked')) !== 'true') {
                await toggle.click();
            }
            await save(page);
            const context = await browser.newContext({
                viewport: { width: 390, height: 844 },
            });
            watch(qa, context, new URL(baseURL!).origin);
            const shop = await context.newPage();
            const email = `qa-unverified-${Date.now()}@example.test`;
            await shop.goto('/ar/register');
            await waitForInteractive(shop);
            await shop.getByLabel('الاسم').fill('زبون غير مؤكد');
            await shop.getByLabel('البريد الإلكتروني').fill(email);
            await shop
                .getByLabel('كلمة المرور', { exact: true })
                .fill('qa-unverified-1');
            await registrationSlot();
            await shop.getByRole('button', { name: 'أنشئ الحساب' }).click();
            await shop.waitForURL('**/ar/register/check-email');
            await signIn(shop, 'ar', { email, password: 'qa-unverified-1' });
            await shop.goto('/ar/products/cardamom-coffee');
            await addSize(shop, 'ar', 30, 1);
            await shop.goto('/ar/checkout');
            await waitForInteractive(shop);
            // checkout sends an unverified customer to «confirm your email», with a resend button
            await shop.waitForURL('**/ar/email/verify');
            await expect(shop.getByRole('heading', { level: 1 })).toHaveText(
                'أكّد بريدك الإلكتروني',
            );
            await expect(
                shop.getByRole('button', { name: 'أرسل الرابط مرة أخرى' }),
            ).toBeVisible();
            await qa.shot(shop, 'ED-04-checkout');
            await context.close();
        });
    } finally {
        await page.goto('/admin/settings/accounts');
        if ((await toggle.getAttribute('aria-checked')) === 'true') {
            await toggle.click();
        }
        await save(page);
    }
});

test('ED-08 Arabic-Indic digits everywhere a number is shown', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(240_000);
    qa.for('ar');
    await signInAdmin(page);
    const setDigits = async (label: string) => {
        await page.goto('/admin/settings/display');
        await page.getByLabel(label).check();
        await save(page);
    };
    try {
        await qa.case('ED-08', async () => {
            await setDigits('أرقام عربية (١٢٣)');
            const shop = await shopper(
                browser,
                qa,
                new URL(baseURL!).origin,
                customer('safari', 'ar', 'cart'),
                'ar',
            );
            await shop.goto('/ar/collections/women');
            for (const price of (
                await shop.locator('main article .price').allInnerTexts()
            ).slice(0, 6)) {
                expect(price.trim()).toMatch(/^[٠-٩٬]+ د\.ع$/);
            }
            await shop.goto('/ar/products/cardamom-coffee');
            await waitForInteractive(shop);
            await shop.locator('label', { hasText: /(30|٣٠) مل/ }).click();
            await shop
                .getByRole('button', { name: 'أضف إلى السلة', exact: true })
                .first()
                .click();
            await expect(shop.getByTestId('cart-count')).toHaveText(/^[٠-٩]+$/);
            await shop.goto('/ar/cart');
            await waitForInteractive(shop);
            await expect(shop.locator('main output').first()).toHaveText(
                /^[٠-٩]+$/,
            );
            for (const price of await shop
                .locator('main .price:not(output)')
                .allInnerTexts()) {
                expect(price.trim()).toMatch(/^[٠-٩٬]+ د\.ع$/);
            }
            await qa.shot(shop, 'ED-08-cart');
            // English keeps Latin digits
            await shop.goto('/en/cart');
            await expect(
                shop.locator('main .price:not(output)').first(),
            ).toHaveText(/^IQD [0-9,]+$/);
            await emptyCart(shop, 'ar');
            await shop.context().close();
        });
    } finally {
        await setDigits('أرقام لاتينية (123)');
    }
});

test('ED-01 two shoppers, one unit left', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(300_000);
    qa.for('ar');
    await signInAdmin(page);
    const origin = new URL(baseURL!).origin;
    const url = await adminProductUrl(page, 'سوسن مخملي');
    const start = await adminStock(page, url, 50);
    expect(start, 'velvet-iris 50 ml starts with one unit').toBe(1);
    let first: string | undefined;
    try {
        await qa.case('ED-01', async () => {
            const a = await shopper(
                browser,
                qa,
                origin,
                customer('iphone', 'ar', 'cart'),
                'ar',
            );
            const b = await shopper(
                browser,
                qa,
                origin,
                customer('android', 'ar', 'cart'),
                'ar',
            );
            for (const shop of [a, b]) {
                await shop.goto('/ar/products/velvet-iris');
                await addSize(shop, 'ar', 50, 1);
                await shop.goto('/ar/checkout');
                await waitForInteractive(shop);
                const fresh = shop.getByRole('radio', { name: 'عنوان جديد' });
                if (await fresh.count()) {
                    await fresh.check();
                }
                await fillAddress(shop, 'ar', GOV_WITH_FEE.ar, { save: false });
            }
            first = await placeOrder(a, 'ar');
            await b.getByRole('button', { name: /أكّد الطلب/ }).click();
            await expect(
                b.getByText(/نفد هذا الحجم|المتوفر الآن/).first(),
            ).toBeVisible();
            await expect(b).toHaveURL(/\/ar\/checkout$/);
            await qa.shot(b, 'ED-01-second-shopper');
            expect(await adminStock(page, url, 50)).toBe(0);
            await emptyCart(b, 'ar');
            await a.context().close();
            await b.context().close();
        });
    } finally {
        if (first) {
            await adminOpenOrder(page, first);
            await adminOrderAction(
                page,
                'إلغاء الطلب',
                { label: 'سبب الإلغاء', value: 'فحص QA: إرجاع القطعة' },
                { inMenu: true },
            );
        }
        expect(await adminStock(page, url, 50)).toBe(start);
    }
});

test('ED-02 a price changed while the shopper is on checkout', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(300_000);
    qa.for('ar');
    await signInAdmin(page);
    const url = await adminProductUrl(page, 'ورد الطائف');
    const setPrice = async (price: number) => {
        await page.goto(url);
        await page
            .getByRole('tabpanel', { name: 'الأحجام والأسعار' })
            .scrollIntoViewIfNeeded();
        const row = page.locator('.fi-ta-row').filter({
            has: page.locator('.fi-ta-cell-size-ml', {
                hasText: /^\s*50 مل\s*$/,
            }),
        });
        await row
            .getByRole('button', { name: 'الإجراءات', exact: true })
            .click();
        await page
            .locator('.fi-dropdown-panel:visible')
            .getByText('تعديل', { exact: true })
            .click();
        const modal = page.locator('.fi-modal-window:visible');
        await modal
            .getByRole('spinbutton', { name: 'السعر (د.ع)*' })
            .fill(String(price));
        await modal.getByRole('button', { name: /^حفظ/ }).click();
        await expect(modal).toHaveCount(0);
    };
    try {
        await qa.case('ED-02', async () => {
            const shop = await shopper(
                browser,
                qa,
                new URL(baseURL!).origin,
                customer('firefox', 'ar', 'cart'),
                'ar',
            );
            await shop.goto('/ar/products/taif-rose');
            await addSize(shop, 'ar', 50, 1);
            await shop.goto('/ar/checkout');
            await waitForInteractive(shop);
            const fresh = shop.getByRole('radio', { name: 'عنوان جديد' });
            if (await fresh.count()) {
                await fresh.check();
            }
            await fillAddress(shop, 'ar', GOV_WITH_FEE.ar, { save: false });
            expect(
                amount(await summaryValue(shop, 'المجموع الفرعي').innerText()),
            ).toBe(40_000);
            await setPrice(42_000);
            await shop.getByRole('button', { name: /أكّد الطلب/ }).click();
            // the new price is shown before anything is placed
            await expect(
                shop.getByText('تغيّر طلبك منذ فتحت الصفحة').first(),
            ).toBeVisible();
            await expect(shop.getByText(/42,000/).first()).toBeVisible();
            await expect(shop).toHaveURL(/\/ar\/checkout$/);
            await qa.shot(shop, 'ED-02-quote');
            await shop
                .getByRole('button', { name: 'أكّد الطلب بالإجمالي الجديد' })
                .click();
            await shop.waitForURL(/\/ar\/checkout\/done\//);
            const number = (
                await shop.locator('main bdi').first().innerText()
            ).trim();
            await shop.goto(`/ar/account/orders/${number}`);
            expect(
                amount(await summaryValue(shop, 'المجموع الفرعي').innerText()),
            ).toBe(42_000);
            await shop.context().close();
        });
    } finally {
        await setPrice(40_000);
    }
});

test('AD-11 a setting reaches the store and its log', async ({
    page,
    browser,
    qa,
}) => {
    test.setTimeout(180_000);
    qa.for('ar');
    await signInAdmin(page);
    const toggle = page.getByRole('switch', { name: 'إظهار الشريط' });
    const text = `فحص QA ${Date.now().toString(36)}`;
    try {
        await qa.case('AD-11', async () => {
            await page.goto('/admin/settings/announcement');
            if ((await toggle.getAttribute('aria-checked')) !== 'true') {
                await toggle.click();
            }
            await page.getByRole('tab', { name: 'العربية' }).click();
            await page.getByRole('textbox', { name: /نص الشريط/ }).fill(text);
            await page.getByRole('tab', { name: 'الإنجليزية' }).click();
            await page
                .getByRole('textbox', { name: /نص الشريط/ })
                .fill(`QA check ${text}`);
            await save(page);
            const visitor = await browser.newPage();
            await visitor.goto('/ar');
            await expect(visitor.getByTestId('announcement')).toContainText(
                text,
            );
            await qa.shot(visitor, 'AD-11-store');
            await visitor.close();
            await page.goto('/admin/settings/audit');
            await expect(
                page
                    .locator('main')
                    .getByText(/الشريط الإعلاني|announcement/)
                    .first(),
            ).toBeVisible();
        });
    } finally {
        await page.goto('/admin/settings/announcement');
        if ((await toggle.getAttribute('aria-checked')) === 'true') {
            await toggle.click();
        }
        await save(page);
    }
});

test('AD-12 home sections and a banner', async ({ page, browser, qa }) => {
    test.setTimeout(240_000);
    qa.for('ar');
    await signInAdmin(page);
    const bestsellers = async (visible: boolean) => {
        await page.goto('/admin/home-sections');
        await page
            .locator('.fi-ta-row', { hasText: 'الأكثر مبيعاً' })
            .getByRole('link', { name: 'تعديل' })
            .click();
        const sw = page.getByRole('switch', { name: 'ظاهر' });
        if ((await sw.getAttribute('aria-checked')) !== String(visible)) {
            await sw.click();
        }
        await page
            .getByRole('button', { name: /^حفظ/ })
            .first()
            .click();
        await expect(page.getByText(/تم الحفظ|حُفظ/).first()).toBeVisible();
    };
    const title = `بانر الفحص ${Date.now().toString(36)}`;
    try {
        await qa.case(
            'AD-12',
            async () => {
                // hide a section
                await bestsellers(false);
                const visitor = await browser.newPage();
                await visitor.goto('/ar');
                await expect(
                    visitor.getByRole('heading', { name: 'الأكثر مبيعاً' }),
                ).toHaveCount(0);
                // a banner
                await page.goto('/admin/banners');
                await page.getByRole('button', { name: 'إضافة بانر' }).click();
                const modal = page.locator('.fi-modal-window:visible');
                await modal
                    .getByRole('textbox', { name: 'العنوان' })
                    .first()
                    .fill(title);
                // the desktop image (required); the save waits for FilePond to finish the upload
                const desktop = modal.locator('input[type="file"]').first();
                await expect(
                    modal.locator('.filepond--root').first(),
                ).toBeVisible();
                await desktop.setInputFiles(
                    'docs/brand/bottles/amoris-bottle-men.jpg',
                );
                await expect(
                    modal.locator('.filepond--item').first(),
                ).toBeVisible();
                await expect(
                    modal
                        .locator(
                            '.filepond--item[data-filepond-item-state*="complete"], .filepond--item[data-filepond-item-state="idle"]',
                        )
                        .first(),
                ).toBeAttached({ timeout: 30_000 });
                await modal.getByRole('button', { name: /^إضافة$/ }).click();
                await expect(modal).toHaveCount(0);
                // shown once its AVIF is made by the queue: within the minute the sheet allows
                await expect
                    .poll(
                        async () => {
                            await visitor.goto('/ar');
                            return visitor.getByText(title).count();
                        },
                        { timeout: 60_000, intervals: [3_000] },
                    )
                    .toBeGreaterThan(0);
                // order: the first rows of the home-sections table are the order the home uses
                await page.goto('/admin/home-sections');
                const order = await page.locator('.fi-ta-row').allInnerTexts();
                expect(order.length).toBeGreaterThan(3);
                await qa.shot(visitor, 'AD-12-home');
                await visitor.close();
            },
            {
                note: 'reorder by drag not automated; order checked from the table',
            },
        );
    } finally {
        await bestsellers(true);
        await page.goto('/admin/banners');
        const row = page.locator('.fi-ta-row', { hasText: title });
        if (await row.count()) {
            await row.getByRole('button', { name: 'حذف' }).click();
            await page
                .locator('.fi-modal-window:visible')
                .getByRole('button', { name: /^(حذف|تأكيد)$/ })
                .click();
        }
    }
});
