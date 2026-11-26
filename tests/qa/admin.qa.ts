import type { Page } from '@playwright/test';
import { signInAdmin } from '../e2e/support/admin';
import {
    A_TIME,
    adminEntry,
    adminOpenOrder,
    adminOrderAction,
    adminProductUrl,
    adminStock,
    STOCK_RESTORED_AT,
} from '../e2e/support/journey';
import { customer, expect, test, watch } from './support/qa';
import {
    GOV_NO_FEE,
    GOV_WITH_FEE,
    addSize,
    amount,
    fillAddress,
    placeOrder,
    signIn,
    summaryValue,
    w,
    waitForInteractive,
} from './support/store';

// UAT AD-03…AD-10, AD-13, AD-14 as the demo owner in /admin (Arabic), on a desktop (Chrome) and —
// the order cases tagged @phone — on the Android phone. AD-01/AD-02 (sign-in with the code,
// remembered device) and the staff cases are in staff.qa.ts; AD-11/AD-12 change the store for
// everyone and are in storewide.qa.ts. Orders come from the storefront (the `edge` QA customer).

async function shopperOrder(
    page: Page,
    who: { email: string; password: string },
    governorate: string,
): Promise<string> {
    await signIn(page, 'ar', who);
    await page.goto('/ar/products/white-musk');
    const count = Number(
        (await page
            .getByTestId('cart-count')
            .textContent()
            .catch(() => '0')) || 0,
    );
    await addSize(page, 'ar', 100, count + 1);
    await page.goto('/ar/checkout');
    await waitForInteractive(page);
    const fresh = page.getByRole('radio', { name: w('ar').newAddress });
    if (await fresh.count()) {
        await fresh.check();
    }
    await fillAddress(page, 'ar', governorate, { save: false });
    return placeOrder(page, 'ar');
}

test('AD-05…AD-09 the owner runs orders @phone', async ({
    page,
    browser,
    qa,
    baseURL,
}) => {
    test.setTimeout(300_000);
    qa.for('ar');
    const shopperContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
    });
    watch(qa, shopperContext, new URL(baseURL!).origin);
    const shop = await shopperContext.newPage();
    const who = customer(qa.device, 'ar', 'edge');

    await signInAdmin(page);
    const known = await shopperOrder(shop, who, GOV_WITH_FEE.ar);
    const pending = await shopperOrder(shop, who, GOV_NO_FEE.ar);

    await qa.case('AD-05', async () => {
        await adminOpenOrder(page, known);
        await adminOrderAction(page, 'تأكيد الطلب');
        await expect(adminEntry(page, 'حالة الطلب')).toHaveText(/مؤكد/);
        await shop.goto(`/ar/account/orders/${known}`);
        await expect(
            shop.locator('ol').getByText('مؤكَّد', { exact: true }),
        ).toBeVisible();
    });

    await qa.case('AD-06', async () => {
        await adminOrderAction(page, 'بدء التجهيز');
        await adminOrderAction(page, 'إكمال الطلب');
        const history = page
            .locator('section, .fi-section')
            .filter({ hasText: 'سجل الطلب' })
            .last();
        for (const step of ['جديد', 'مؤكد', 'قيد التجهيز', 'مكتمل']) {
            await expect(history.getByText(step).first()).toBeVisible();
        }
    });

    await qa.case('AD-07', async () => {
        await adminOpenOrder(page, pending);
        await adminOrderAction(page, 'تحديد أجور التوصيل', {
            label: 'أجور التوصيل',
            value: '7000',
        });
        await expect(
            page.getByText(/أجور التوصيل: .*7,000/).first(),
        ).toBeVisible();
        await shop.goto(`/ar/account/orders/${pending}`);
        await waitForInteractive(shop);
        expect(amount(await summaryValue(shop, 'التوصيل').innerText())).toBe(
            7000,
        );
        const subtotal = amount(
            await summaryValue(shop, 'المجموع الفرعي').innerText(),
        );
        expect(amount(await summaryValue(shop, 'الإجمالي').innerText())).toBe(
            subtotal + 7000,
        );
    });

    await qa.case('AD-08', async () => {
        await adminOpenOrder(page, known);
        await adminOrderAction(page, 'تسجيل استلام المبلغ');
        await expect(page.getByText('مدفوع').first()).toBeVisible();
        await adminOrderAction(
            page,
            'إلغاء تسجيل الدفع',
            { label: 'سبب التصحيح', value: 'فحص QA: تسجيل بالخطأ' },
            { inMenu: true },
        );
        await expect(
            page.getByText(/أُلغي تسجيل الدفع: فحص QA: تسجيل بالخطأ/).first(),
        ).toBeVisible();
        // paid again, as it really was
        await adminOrderAction(page, 'تسجيل استلام المبلغ');
    });

    await qa.case('AD-09', async () => {
        // a confirmed order: staff cancel it, the unit goes back
        await adminOpenOrder(page, pending);
        await adminOrderAction(page, 'تأكيد الطلب');
        await adminOrderAction(
            page,
            'إلغاء الطلب',
            { label: 'سبب الإلغاء', value: 'فحص QA' },
            { inMenu: true },
        );
        await expect(adminEntry(page, STOCK_RESTORED_AT)).toHaveText(A_TIME);
        // a paid order cannot be cancelled: no such action in its menu
        await adminOpenOrder(page, known);
        const menu = page.getByRole('button', {
            name: 'الإجراءات',
            exact: true,
        });
        if (await menu.count()) {
            await menu.click();
            await expect(
                page
                    .locator('.fi-dropdown-panel:visible')
                    .getByText('إلغاء الطلب', { exact: true }),
            ).toHaveCount(0);
            await page.keyboard.press('Escape');
        }
        await expect(
            page.getByRole('button', { name: 'إلغاء الطلب', exact: true }),
        ).toHaveCount(0);
    });

    await qa.case('AD-10', async () => {
        const id = new URL(page.url()).pathname.split('/').pop();
        const print = await page.context().newPage();
        await print.goto(`/admin/orders/${id}/print`);
        await print.emulateMedia({ media: 'print' });
        await expect(print.locator('html')).toHaveAttribute('dir', 'rtl');
        await expect(print.getByText(known).first()).toBeVisible();
        await expect(print.getByText('أموريس للعطور').first()).toBeVisible();
        const body = await print.locator('body').innerText();
        expect(body).toMatch(/الإجمالي/);
        await qa.shot(print, 'AD-10-print');
        await print.close();
    });

    await shopperContext.close();
});

test('AD-03 a perfume with three sizes and a photo reaches the store', async ({
    page,
    qa,
}) => {
    test.setTimeout(240_000);
    qa.for('ar');
    const slug = `qa-perfume-${qa.device}-${Date.now().toString(36)}`;
    const name = `عطر الفحص ${Date.now().toString(36)}`;

    await signInAdmin(page);
    await qa.case('AD-03', async () => {
        await page.goto('/admin/products/create');
        await page.getByRole('textbox', { name: 'الاسم*' }).fill(name);
        await page.getByRole('tab', { name: 'الإنجليزية' }).first().click();
        await page
            .getByRole('textbox', { name: /الاسم/ })
            .first()
            .fill(`QA Perfume ${slug}`);
        await page.getByRole('tab', { name: 'العربية' }).first().click();
        await page
            .getByRole('textbox', { name: 'الرابط (بالإنجليزية)*' })
            .fill(slug);
        await page.getByRole('button', { name: 'الماركة*' }).click();
        await page.getByRole('listbox').getByRole('option').first().click();
        await page
            .getByRole('combobox', { name: 'الجنس*' })
            .selectOption({ label: 'نسائي' });
        await page
            .getByRole('combobox', { name: 'التركيز*' })
            .selectOption({ label: 'أو دو بارفان' });
        // a new perfume is a draft until the owner shows it (the «العرض والتمييز» tab)
        await page.getByRole('tab', { name: 'العرض والتمييز' }).click();
        await page.getByRole('switch', { name: 'ظاهر في المتجر' }).click();
        await expect(
            page.getByRole('switch', { name: 'ظاهر في المتجر' }),
        ).toHaveAttribute('aria-checked', 'true');
        await page.getByRole('tab', { name: 'الصور' }).click();
        await page
            .locator('input[type="file"]')
            .first()
            .setInputFiles('docs/brand/bottles/amoris-bottle-women.jpg');
        // FilePond finishes the upload before the form can be saved
        await expect(
            page
                .locator(
                    '.filepond--item[data-filepond-item-state*="complete"], .filepond--file-status-main:has-text("اكتمل")',
                )
                .first(),
        )
            .toBeAttached({ timeout: 60_000 })
            .catch(() => undefined);
        await page.waitForTimeout(1_500);
        await page.getByRole('button', { name: 'إضافة', exact: true }).click();
        await page.waitForURL(/\/admin\/products\/\d+(\/edit)?$/);

        // three sizes, each with its opening stock
        const sizes = page
            .getByRole('tabpanel', { name: 'الأحجام والأسعار' })
            .or(page.locator('.fi-resource-relation-manager').first());
        await sizes.scrollIntoViewIfNeeded();
        for (const [ml, price, stock] of [
            [30, 30000, 4],
            [50, 45000, 6],
            [100, 80000, 2],
        ]) {
            await page
                .getByRole('button', { name: /إضافة حجم|إضافة/ })
                .last()
                .click();
            const modal = page.locator('.fi-modal-window:visible');
            await modal
                .getByRole('spinbutton', { name: 'الحجم (مل)*' })
                .fill(String(ml));
            await modal
                .getByRole('textbox', { name: 'رمز المنتج (SKU)*' })
                .fill(`${slug}-${ml}`.toUpperCase());
            await modal
                .getByRole('spinbutton', { name: 'السعر (د.ع)*' })
                .fill(String(price));
            await modal
                .getByRole('spinbutton', { name: 'الكمية الافتتاحية' })
                .fill(String(stock));
            await modal
                .getByRole('button', { name: 'إضافة', exact: true })
                .click();
            await expect(modal).toHaveCount(0);
        }
        await expect(page.locator('.fi-ta-row')).toHaveCount(3);

        await page.goto(`/ar/products/${slug}`);
        await waitForInteractive(page);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
        await expect(page.getByRole('radio')).toHaveCount(3);
        await page.locator('label', { hasText: /100 مل/ }).click();
        await expect(page.locator('main .price').first()).toContainText(
            '80,000',
        );
        const photo = page
            .locator('[aria-roledescription="slide"] img')
            .first();
        await expect(photo).toBeVisible();
        await expect
            .poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth))
            .toBeGreaterThan(0);
        // the store serves the conversions, never the original upload
        expect(
            await photo.evaluate((i: HTMLImageElement) => i.currentSrc),
        ).not.toMatch(/amoris-bottle-women\.jpg/);
    });
});

test('AD-04 a stock change with its reason shows in the store and the ledger', async ({
    page,
    qa,
}) => {
    test.setTimeout(180_000);
    qa.for('ar');
    await signInAdmin(page);
    await qa.case('AD-04', async () => {
        const url = await adminProductUrl(page, 'سوسن مخملي');
        const before = await adminStock(page, url, 50);
        const row = page.locator('.fi-ta-row').filter({
            has: page.locator('.fi-ta-cell-size-ml', {
                hasText: /^\s*50 مل\s*$/,
            }),
        });
        await row.getByRole('button', { name: 'تعديل المخزون' }).click();
        const modal = page.locator('.fi-modal-window:visible');
        await modal.getByLabel('التغيير في الكمية').fill('3');
        const reason = modal.getByLabel('السبب');
        if ((await reason.evaluate((e) => e.tagName)) === 'SELECT') {
            await reason.selectOption({ index: 1 });
        } else {
            await reason.click();
            await page.getByRole('option').first().click();
        }
        await modal.getByLabel('ملاحظة').fill('فحص QA: وصلت شحنة');
        await modal
            .getByRole('button', { name: /^(تأكيد|إرسال|حفظ|تعديل المخزون)$/ })
            .click();
        await expect(modal).toHaveCount(0);
        expect(await adminStock(page, url, 50)).toBe(before + 3);
        await page
            .getByRole('tab', { name: 'سجل المخزون' })
            .click()
            .catch(() => undefined);
        await expect(page.getByText('فحص QA: وصلت شحنة').first()).toBeVisible();
        // put it back (the sizes tab again: the ledger tab hid it)
        await page
            .getByRole('tab', { name: 'الأحجام والأسعار' })
            .click()
            .catch(() => undefined);
        await row.getByRole('button', { name: 'تعديل المخزون' }).click();
        await modal.getByLabel('التغيير في الكمية').fill('-3');
        if (
            (await modal.getByLabel('السبب').evaluate((e) => e.tagName)) ===
            'SELECT'
        ) {
            await modal.getByLabel('السبب').selectOption({ index: 2 });
        } else {
            await modal.getByLabel('السبب').click();
            await page.getByRole('option').first().click();
        }
        await modal.getByLabel('ملاحظة').fill('فحص QA: إرجاع');
        await modal
            .getByRole('button', { name: /^(تأكيد|إرسال|حفظ|تعديل المخزون)$/ })
            .click();
        await expect(modal).toHaveCount(0);
        expect(await adminStock(page, url, 50)).toBe(before);
        await page.goto('/ar/products/velvet-iris');
        await expect(page.getByRole('radio', { name: /50 مل/ })).toBeEnabled();
    });
});

test('AD-13 customers and their addresses, sensitive data read-only', async ({
    page,
    qa,
}) => {
    qa.for('ar');
    await signInAdmin(page);
    await qa.case('AD-13', async () => {
        await page.goto('/admin/customers');
        await page
            .getByRole('searchbox', { name: 'بحث', exact: true })
            .fill('qa-shop-chrome-ar');
        const row = page
            .locator('.fi-ta-row')
            .filter({ hasText: 'qa-shop-chrome-ar' });
        await expect(row).toHaveCount(1);
        await row.locator('a').first().click();
        await page.waitForURL(/\/admin\/customers\/\d+$/);
        await expect(
            page.getByText('qa-shop-chrome-ar@example.test').first(),
        ).toBeVisible();
        await expect(page.getByText('العناوين').first()).toBeVisible();
        // no edit page, no editable e-mail or password
        await expect(page.getByRole('link', { name: 'تعديل' })).toHaveCount(0);
        await expect(
            page.locator('input[type="email"], input[type="password"]'),
        ).toHaveCount(0);
        const edit = await page.request.get(page.url() + '/edit');
        expect(edit.status()).toBe(404);
    });
});

test('AD-14 the account log shows sign-ins and security changes', async ({
    page,
    qa,
}) => {
    qa.for('ar');
    await signInAdmin(page);
    await qa.case('AD-14', async () => {
        await page.goto('/admin/admins/audit');
        await expect(
            page.getByRole('heading', {
                level: 1,
                name: 'سجل تغييرات الحسابات',
            }),
        ).toBeVisible();
        await expect(page.locator('.fi-ta-row').first()).toBeVisible();
        const text = await page.locator('main').innerText();
        expect(text).toMatch(
            /دخول|تسجيل الدخول|تفعيل تطبيق المصادقة|إنشاء الحساب/,
        );
    });
});
