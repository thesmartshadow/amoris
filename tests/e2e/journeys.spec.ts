import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { signInAdmin } from './support/admin';
import { waitForInteractive } from './support/interactive';
import {
    A_TIME,
    adminEntry,
    adminOpenOrder,
    adminOrderAction,
    adminProductUrl,
    adminStock,
    addSize,
    amount,
    cancelOwnOrder,
    checkoutSignedIn,
    expectFeePendingAtCheckout,
    fillAddress,
    openOwnOrder,
    placeOrder,
    shopperContext,
    STOCK_RESTORED_AT,
    STOCK_RULE,
    STOCK_TAKEN_AT,
    summaryValue,
    words,
} from './support/journey';

// P10a launch journeys — with checkout.spec.ts (Arabic phone, a new customer to a paid order) they
// cover Arabic and English, phone and desktop, both stock rules and the unknown delivery fee:
//   1. en desktop, stock taken when the order is placed: fee unknown → staff set it → the
//      customer sees the new total → the customer cancels → the unit comes back
//   2. ar desktop, stock taken when staff confirm: nothing taken at placement → staff set the
//      fee and confirm → taken → staff cancel → back
//   3. en phone, stock taken when staff confirm: the customer cancels before → nothing taken,
//      nothing added back
// The stock rule is a store-wide owner setting, so this file runs in its own Playwright project
// after every other spec, one test at a time (playwright.config.ts), and puts the rule back.
// Every journey is stock-neutral and signs in as its own customer (support/journey.ts), so the
// file can run again and again. Data: the local demo catalog — Vanilla Smoke 100 ml, Jasmine
// Veil 50 ml, Cardamom Coffee 30 ml (no other spec orders them).

test.describe.configure({ mode: 'serial', timeout: 240_000 });

let admin: BrowserContext;
let panel: Page;

async function setStockRule(rule: 'عند الطلب' | 'عند التأكيد'): Promise<void> {
    await panel.goto('/admin/settings/commerce');
    // the option's name is its label followed by its description
    await panel.getByRole('radio', { name: new RegExp(`^${rule} `) }).check();
    await panel.getByRole('button', { name: 'حفظ التغييرات' }).click();
    await expect(panel.getByText('تم الحفظ').first()).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
    admin = await browser.newContext();
    panel = await admin.newPage();
    await signInAdmin(panel);
    // the store default; a run stopped half-way never leaves the next one on the other rule
    await setStockRule('عند الطلب');
});

test.afterAll(async () => {
    await admin.close();
});

test('en desktop · stock taken at placement · fee unknown → set by staff → new total → the customer cancels → stock back', async ({
    browser,
}) => {
    const w = words('en');
    const FEE = 5000;

    const product = await adminProductUrl(panel, 'دخان الفانيليا');
    const before = await adminStock(panel, product, 100);
    expect(before).toBeGreaterThan(0);

    const context = await shopperContext(browser, 'desktop');
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/en/products/vanilla-smoke');
    await addSize(page, 'en', 100, 1);
    await checkoutSignedIn(page, 'en', 'en-desktop', 'Journey Customer');
    await fillAddress(page, 'en');
    const subtotal = await expectFeePendingAtCheckout(page, 'en');
    const number = await placeOrder(page, 'en');

    // on placement: one unit taken, recorded on the order with the rule it was placed under
    expect(await adminStock(panel, product, 100)).toBe(before - 1);
    await adminOpenOrder(panel, number);
    await expect(adminEntry(panel, STOCK_RULE)).toHaveText('عند الطلب');
    await expect(adminEntry(panel, STOCK_TAKEN_AT)).toHaveText(A_TIME);

    // the customer's order says the fee comes later; staff set it; the total follows
    await openOwnOrder(page, 'en', number);
    await expect(summaryValue(page, w.delivery)).toHaveText(w.deliveryPending);
    await adminOrderAction(panel, 'تحديد أجور التوصيل', {
        label: 'أجور التوصيل',
        value: String(FEE),
    });
    await page.reload();
    await waitForInteractive(page);
    await expect(summaryValue(page, w.delivery)).not.toHaveText(
        w.deliveryPending,
    );
    expect(amount(await summaryValue(page, w.delivery).innerText())).toBe(FEE);
    expect(amount(await summaryValue(page, w.total).innerText())).toBe(
        subtotal + FEE,
    );

    // the customer cancels while it is new: the unit goes back
    await cancelOwnOrder(page, 'en');
    expect(await adminStock(panel, product, 100)).toBe(before);
    await adminOpenOrder(panel, number);
    await expect(adminEntry(panel, STOCK_RESTORED_AT)).toHaveText(A_TIME);

    expect(errors).toEqual([]);
    await context.close();
});

test.describe('stock taken when staff confirm', () => {
    test.beforeAll(async () => {
        await setStockRule('عند التأكيد');
    });

    test.afterAll(async () => {
        await setStockRule('عند الطلب');
    });

    test('ar desktop · stock taken at confirmation · fee set by staff → confirm takes it → staff cancel → stock back', async ({
        browser,
    }) => {
        const w = words('ar');
        const FEE = 7000;
        const product = await adminProductUrl(panel, 'وشاح الياسمين');
        const before = await adminStock(panel, product, 50);
        expect(before).toBeGreaterThan(0);

        const context = await shopperContext(browser, 'desktop');
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto('/ar/products/jasmine-veil');
        await addSize(page, 'ar', 50, 1);
        await checkoutSignedIn(page, 'ar', 'ar-desktop', 'زبون التأكيد');
        await fillAddress(page, 'ar');
        const subtotal = await expectFeePendingAtCheckout(page, 'ar');
        const number = await placeOrder(page, 'ar');

        // placed: nothing taken yet, and the order keeps the rule it was placed under
        expect(await adminStock(panel, product, 50)).toBe(before);
        await adminOpenOrder(panel, number);
        await expect(adminEntry(panel, STOCK_RULE)).toHaveText('عند التأكيد');
        await expect(adminEntry(panel, STOCK_TAKEN_AT)).toHaveText('—');

        // staff set the fee, then confirm: now the unit is taken
        await adminOrderAction(panel, 'تحديد أجور التوصيل', {
            label: 'أجور التوصيل',
            value: String(FEE),
        });
        await adminOrderAction(panel, 'تأكيد الطلب');
        await expect(adminEntry(panel, STOCK_TAKEN_AT)).toHaveText(A_TIME);
        expect(await adminStock(panel, product, 50)).toBe(before - 1);

        // the customer sees the confirmation, the fee and the new total
        await openOwnOrder(page, 'ar', number);
        await expect(
            page.locator('ol').getByText(w.status.confirmed, { exact: true }),
        ).toBeVisible();
        expect(amount(await summaryValue(page, w.delivery).innerText())).toBe(
            FEE,
        );
        expect(amount(await summaryValue(page, w.total).innerText())).toBe(
            subtotal + FEE,
        );

        // staff cancel (a reason is required): the unit goes back
        await adminOpenOrder(panel, number);
        await adminOrderAction(
            panel,
            'إلغاء الطلب',
            { label: 'سبب الإلغاء', value: 'اختبار الرحلة: الزبون اعتذر' },
            { inMenu: true },
        );
        await expect(adminEntry(panel, STOCK_RESTORED_AT)).toHaveText(A_TIME);
        expect(await adminStock(panel, product, 50)).toBe(before);
        await page.reload();
        await waitForInteractive(page);
        await expect(
            page.locator('ol').getByText(w.status.cancelled, { exact: true }),
        ).toBeVisible();

        expect(errors).toEqual([]);
        await context.close();
    });

    test('en phone · stock taken at confirmation · the customer cancels before it → nothing taken, nothing added back', async ({
        browser,
    }) => {
        const product = await adminProductUrl(panel, 'قهوة بالهيل');
        const before = await adminStock(panel, product, 30);
        expect(before).toBeGreaterThan(0);

        const context = await shopperContext(browser, 'phone');
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto('/en/products/cardamom-coffee');
        await addSize(page, 'en', 30, 1);
        await checkoutSignedIn(page, 'en', 'en-phone', 'Phone Customer');
        await fillAddress(page, 'en');
        await expectFeePendingAtCheckout(page, 'en');
        const number = await placeOrder(page, 'en');

        expect(await adminStock(panel, product, 30)).toBe(before);

        await openOwnOrder(page, 'en', number);
        await cancelOwnOrder(page, 'en');

        // never taken, so never "returned": the count is exactly where it was
        expect(await adminStock(panel, product, 30)).toBe(before);
        await adminOpenOrder(panel, number);
        await expect(adminEntry(panel, STOCK_TAKEN_AT)).toHaveText('—');
        await expect(adminEntry(panel, STOCK_RESTORED_AT)).toHaveText('—');

        expect(errors).toEqual([]);
        await context.close();
    });
});

// P10a-QA D-5: a governorate chosen on checkout before the page hydrated (a slow phone) was reset
// by React's hydration to «Choose a governorate», leaving «Place order» disabled without a word.
// The app script is held until the address is filled into the server-rendered form. No order is
// placed (the journey customer's cart is emptied again): stock-neutral like the journeys.
test('en desktop · a governorate chosen before hydration is kept and the order can be placed', async ({
    browser,
}) => {
    const context = await shopperContext(browser, 'desktop');
    const page = await context.newPage();
    const w = words('en');
    await page.goto('/en/products/vanilla-smoke');
    await addSize(page, 'en', 100, 1);
    // the journeys' own customer (registered on a fresh database, as J1 does)
    await checkoutSignedIn(page, 'en', 'en-desktop', 'Journey Customer');

    let release: () => void = () => undefined;
    const chosen = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/build\/assets\/app-[^/]+\.js$/, async (route) => {
        await chosen;
        await route.continue();
    });
    await page.goto('/en/checkout', { waitUntil: 'commit' });
    const governorate = page.locator('select[name="governorate_id"]');
    await governorate.selectOption({ index: 2 });
    const picked = await governorate.inputValue();
    release();
    await waitForInteractive(page);

    await expect(governorate).toHaveValue(picked);
    await expect(summaryValue(page, w.delivery)).toHaveText(w.feePending);
    await page.getByLabel(w.phone).fill('07701234567');
    await page.getByLabel(w.area).fill('Karrada');
    await page.getByLabel(w.line).fill('Street 62, near the square');
    await expect(page.getByRole('button', { name: w.place })).toBeEnabled();

    // stock-neutral: no order, the cart emptied again
    await page.goto('/en/cart');
    await waitForInteractive(page);
    await page
        .getByRole('button', { name: /^Remove .+ from the cart$/ })
        .first()
        .click();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await context.close();
});
