import { readFileSync } from 'node:fs';
import { devices, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// P07 on an Arabic phone, end to end: add two sizes as a guest → the cart drawer → checkout asks
// for an account → register → check email → sign in → back at checkout with the cart merged →
// a new address → place the order → success page → the order in the account → staff confirm,
// prepare, complete and mark it paid in /admin → the customer sees each step.
// Data: the local demo catalog (`tuberose-satin`: 50 ml and 100 ml in stock) and the demo owner
// written by AdminDemoSeeder to storage/playwright/admin-demo.json.

const phone = devices['Pixel 7'];
const shots = 'storage/playwright/screens/p07';

function demoOwner(): { email: string; password: string } {
    return JSON.parse(
        readFileSync('storage/playwright/admin-demo.json', 'utf8'),
    ) as {
        email: string;
        password: string;
    };
}

async function addSize(page: Page, size: RegExp, expected: number) {
    // the size control is a styled radio: its label takes the tap (as in catalog.spec.ts)
    await page.locator('label', { hasText: size }).click();
    await expect(page.getByRole('radio', { name: size })).toBeChecked();
    await page
        .getByRole('button', { name: 'أضف إلى السلة', exact: true })
        .first()
        .click();
    await expect(page.getByTestId('cart-count')).toHaveText(String(expected));
}

test.setTimeout(120_000);

test('ar phone: two sizes → register → checkout → success → staff confirm, complete, mark paid → the customer sees it', async ({
    browser,
}) => {
    const context = await browser.newContext({
        viewport: phone.viewport,
        deviceScaleFactor: phone.deviceScaleFactor,
        isMobile: true,
        hasTouch: true,
        userAgent: phone.userAgent,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const email = `e2e-order-${Date.now()}@example.test`;
    const password = `e2e-${Math.random().toString(36).slice(2, 12)}`;

    // 1. a guest adds two sizes
    await page.goto('/ar/products/tuberose-satin');
    await addSize(page, /50 مل/, 1);
    await addSize(page, /100 مل/, 2);

    // 2. the drawer lists both; checkout asks for an account
    await page
        .getByRole('link', { name: /السلة/ })
        .first()
        .click();
    const drawer = page.getByRole('dialog', { name: 'السلة' });
    await expect(drawer.locator('li')).toHaveCount(2);
    await page.screenshot({ path: `${shots}/drawer-ar-390.png` });
    await drawer.getByRole('link', { name: 'إتمام الطلب' }).click();
    await page.waitForURL('**/ar/login');

    // 3. register → the same "check your email" page for anyone → sign in → back at checkout
    await page.getByRole('link', { name: 'أنشئ حساباً' }).click();
    await page.getByLabel('الاسم').fill('زبون الطلب');
    await page.getByLabel('البريد الإلكتروني').fill(email);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
    await page.waitForURL('**/ar/register/check-email');
    await page.getByRole('link', { name: 'سجّل الدخول' }).click();
    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'دخول' }).click();
    await page.waitForURL('**/ar/checkout');

    // 4. a new address; the governorate gives the delivery line and the total
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'إتمام الطلب',
    );
    await expect(page.getByLabel('اسم المستلم')).toHaveValue('زبون الطلب');
    await page.getByLabel('رقم موبايل المستلم').fill('07701234567');
    await page.getByLabel('المحافظة').selectOption({ index: 1 });
    await page.getByLabel('المنطقة أو الحي').fill('الحلة');
    await page
        .getByLabel('العنوان وأقرب نقطة دالة')
        .fill('شارع ٤٠، قرب مول BDC');
    await page
        .getByLabel('ملاحظة على الطلب (اختياري)')
        .fill('اتصلوا قبل الوصول');
    await expect(page.getByText('الدفع نقداً عند الاستلام').first()).toBeVisible();
    await page.screenshot({
        path: `${shots}/checkout-ar-390.png`,
        fullPage: true,
    });

    const submit = page.getByRole('button', { name: /أكّد الطلب/ });
    await submit.click();
    await page.waitForURL(/\/ar\/checkout\/done\//);
    const number = (await page.locator('main bdi').first().innerText()).trim();
    expect(number).toMatch(/^[A-Z]+-\d{4}-\d+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'وصلنا طلبك',
    );
    await expect(
        page.getByText('سنتصل بك لتأكيد الطلب وموعد التوصيل.'),
    ).toBeVisible();
    await page.screenshot({ path: `${shots}/done-ar-390.png`, fullPage: true });

    // a refresh shows the same page; back to checkout finds an empty cart
    await page.reload();
    await expect(page.locator('main bdi').first()).toHaveText(number);
    await page.goto('/ar/checkout');
    await page.waitForURL('**/ar/cart');

    // 5. the order in the account
    await page.goto('/ar/account/orders');
    await expect(
        page.getByRole('link', { name: new RegExp(number) }),
    ).toBeVisible();

    // 6. staff: confirm → prepare → complete → mark paid
    const admin = await browser.newContext();
    const panel = await admin.newPage();
    await panel.goto('/admin/login');
    await panel.locator('input[type="email"]').fill(demoOwner().email);
    await panel.locator('input[type="password"]').fill(demoOwner().password);
    await panel.locator('button[type="submit"]').click();
    await panel.waitForURL('**/admin');
    await panel.goto('/admin/orders');
    await panel.getByRole('link', { name: number }).first().click();
    for (const action of [
        'تأكيد الطلب',
        'بدء التجهيز',
        'إكمال الطلب',
        'تسجيل استلام المبلغ',
    ]) {
        await panel.getByRole('button', { name: action }).first().click();
        // Filament's confirmation modal: a form window with «إلغاء» / «تأكيد»
        const modal = panel.locator('.fi-modal-window:visible');
        await modal.getByRole('button', { name: 'تأكيد', exact: true }).click();
        await expect(modal).toHaveCount(0);
    }
    await expect(panel.getByText('مدفوع').first()).toBeVisible();
    await admin.close();

    // 7. the customer sees every step and the payment
    await page.goto('/ar/account/orders');
    await page.getByRole('link', { name: new RegExp(number) }).click();
    for (const step of ['جديد', 'مؤكَّد', 'قيد التجهيز', 'تم التسليم']) {
        await expect(
            page.locator('ol').getByText(step, { exact: true }),
        ).toBeVisible();
    }
    await expect(
        page.getByText('مدفوع', { exact: false }).first(),
    ).toBeVisible();
    await page.screenshot({
        path: `${shots}/order-paid-ar-390.png`,
        fullPage: true,
    });

    expect(errors).toEqual([]);
    await context.close();
});
