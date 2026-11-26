import { devices, expect } from '@playwright/test';
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test';
import { waitForInteractive } from './interactive';

// P10a launch journeys: a shopper (AR or EN, phone or desktop) from the product page to an order
// in the account, and the staff side of the same order in /admin (Arabic). Every step that
// follows a full page load waits for hydration first (waitForInteractive): a tap on server HTML
// before React has hydrated does nothing, which is what made the older journeys flaky.

export type Locale = 'ar' | 'en';
export type Device = 'phone' | 'desktop';

const phone = devices['Pixel 7'];

const copy = {
    ar: {
        ml: 'مل',
        addToCart: 'أضف إلى السلة',
        cartLink: /السلة/,
        drawer: 'السلة',
        checkout: 'إتمام الطلب',
        toRegister: 'أنشئ حساباً',
        name: 'الاسم',
        email: 'البريد الإلكتروني',
        password: 'كلمة المرور',
        register: 'أنشئ الحساب',
        toSignIn: 'سجّل الدخول',
        signIn: 'دخول',
        loginFailed: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        saveAddress: 'احفظ هذا العنوان في حسابي',
        phone: 'رقم موبايل المستلم',
        governorate: 'المحافظة',
        area: 'المنطقة أو الحي',
        line: 'العنوان وأقرب نقطة دالة',
        place: /أكّد الطلب/,
        doneTitle: 'وصلنا طلبك',
        subtotal: 'المجموع الفرعي',
        delivery: 'التوصيل',
        total: 'الإجمالي',
        feePending: 'تُحدَّد بالهاتف',
        feePendingNote:
            'أجرة التوصيل إلى محافظتك تُحدَّد بالهاتف عند تأكيد الطلب، والإجمالي لا يشملها.',
        doneFeePending: 'أجرة التوصيل تُحدَّد بالهاتف، والإجمالي لا يشملها.',
        deliveryPending: 'يُحدَّد عند تأكيد الطلب',
        cancel: 'إلغاء الطلب',
        cancelConfirm: 'نعم، ألغِ الطلب',
        status: {
            new: 'جديد',
            confirmed: 'مؤكَّد',
            cancelled: 'ملغى',
        },
    },
    en: {
        ml: 'ml',
        addToCart: 'Add to cart',
        cartLink: /Cart/,
        drawer: 'Cart',
        checkout: 'Checkout',
        toRegister: 'Create one',
        name: 'Name',
        email: 'Email',
        password: 'Password',
        register: 'Create account',
        toSignIn: 'Sign in',
        signIn: 'Sign in',
        loginFailed: 'The email or password is incorrect.',
        saveAddress: 'Save this address to my account',
        phone: "Recipient's mobile",
        governorate: 'Governorate',
        area: 'Area or district',
        line: 'Street, building and nearest landmark',
        place: /Place order/,
        doneTitle: 'We received your order',
        subtotal: 'Subtotal',
        delivery: 'Delivery',
        total: 'Total',
        feePending: 'Confirmed by phone',
        feePendingNote:
            'The delivery fee to your governorate is confirmed by phone when we confirm the order; the total does not include it.',
        doneFeePending:
            'The delivery fee is confirmed by phone; the total does not include it.',
        deliveryPending: 'Set when the order is confirmed',
        cancel: 'Cancel order',
        cancelConfirm: 'Yes, cancel it',
        status: {
            new: 'New',
            confirmed: 'Confirmed',
            cancelled: 'Cancelled',
        },
    },
} as const;

export function words(locale: Locale) {
    return copy[locale];
}

export async function shopperContext(
    browser: Browser,
    device: Device,
): Promise<BrowserContext> {
    return device === 'phone'
        ? browser.newContext({
              viewport: phone.viewport,
              deviceScaleFactor: phone.deviceScaleFactor,
              isMobile: true,
              hasTouch: true,
              userAgent: phone.userAgent,
          })
        : browser.newContext({ viewport: { width: 1440, height: 900 } });
}

/** A whole IQD amount from a formatted price ("113,000 IQD", "١١٣٬٠٠٠ د.ع"). */
export function amount(text: string): number {
    const western = text.replace(/[٠-٩]/g, (d) =>
        String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)),
    );
    return Number(western.replace(/[^0-9]/g, ''));
}

/** The value (<dd>) of a summary row (<dt>label</dt>) on checkout or the account order page. */
export function summaryValue(page: Page, label: string): Locator {
    return page
        .locator('dl > div')
        .filter({
            has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }),
        })
        .locator('dd');
}

/** The product page: pick a size and add it; the header count shows the new number of items. */
export async function addSize(
    page: Page,
    locale: Locale,
    sizeMl: number,
    expectedCount: number,
): Promise<void> {
    const w = words(locale);
    const size = new RegExp(`${sizeMl} ${w.ml}`);
    await waitForInteractive(page);
    // the size control is a styled radio: its label takes the tap (as in catalog.spec.ts)
    await page.locator('label', { hasText: size }).click();
    await expect(page.getByRole('radio', { name: size })).toBeChecked();
    await page
        .getByRole('button', { name: w.addToCart, exact: true })
        .first()
        .click();
    await expect(page.getByTestId('cart-count')).toHaveText(
        String(expectedCount),
    );
}

/**
 * Cart drawer → checkout → (signed out) the sign-in page → sign in as this journey's own customer
 * → back at checkout with the cart. Registration is covered by checkout.spec, accounts.spec and
 * a11y.spec; the store allows 3 registrations a minute and 20 an hour per address, so a journey
 * registers its customer only the first time on a database (CI's fresh one), and signs in after.
 */
export async function checkoutSignedIn(
    page: Page,
    locale: Locale,
    who: string,
    name: string,
): Promise<void> {
    const w = words(locale);
    const email = `e2e-journey-${who}@example.test`;
    const password = `journey-${who}-p10a`;

    await page.getByRole('link', { name: w.cartLink }).first().click();
    const drawer = page.getByRole('dialog', { name: w.drawer });
    await expect(drawer.locator('li')).toHaveCount(1);
    await drawer.getByRole('link', { name: w.checkout }).click();
    await page.waitForURL(`**/${locale}/login`);
    await waitForInteractive(page);

    await page.getByLabel(w.email).fill(email);
    await page.getByLabel(w.password, { exact: true }).fill(password);
    await page.getByRole('button', { name: w.signIn, exact: true }).click();
    const atCheckout = page.getByRole('heading', {
        level: 1,
        name: w.checkout,
    });
    const unknown = page.getByText(w.loginFailed);
    await expect(atCheckout.or(unknown)).toBeVisible();

    if (await unknown.isVisible()) {
        // first run on this database: create the journey's customer, then sign in
        await page.getByRole('link', { name: w.toRegister }).click();
        await page.waitForURL(`**/${locale}/register`);
        await page.getByLabel(w.name).fill(name);
        await page.getByLabel(w.email).fill(email);
        await page.getByLabel(w.password, { exact: true }).fill(password);
        // the store allows 3 registrations a minute per address and the specs before the journeys
        // register too (a fast local run fits them all in one minute): a refusal waits the minute
        // out and tries again — the limit is never raised (P10a-QA)
        const sent = page.waitForURL(`**/${locale}/register/check-email`);
        for (let attempt = 0; attempt < 3; attempt++) {
            await page.getByRole('button', { name: w.register }).click();
            const done = await Promise.race([
                sent.then(() => true),
                page.waitForTimeout(10_000).then(() => false),
            ]);
            if (done) {
                break;
            }
            await page.waitForTimeout(61_000);
        }
        await sent;
        await page.getByRole('link', { name: w.toSignIn, exact: true }).click();
        await page.waitForURL(`**/${locale}/login`);
        await page.getByLabel(w.password, { exact: true }).fill(password);
        await page.getByRole('button', { name: w.signIn, exact: true }).click();
    }
    await page.waitForURL(`**/${locale}/checkout`);
    await waitForInteractive(page);
}

/** A new address in a governorate whose fee is not set (every demo governorate). */
export async function fillAddress(page: Page, locale: Locale): Promise<void> {
    const w = words(locale);
    await page.getByLabel(w.phone).fill('07701234567');
    await page.getByLabel(w.governorate).selectOption({ index: 2 });
    await page.getByLabel(w.area).fill(locale === 'ar' ? 'الكرادة' : 'Karrada');
    await page
        .getByLabel(w.line)
        .fill(
            locale === 'ar'
                ? 'شارع ٦٢، قرب الساحة'
                : 'Street 62, near the square',
        );
    // for this order only: the journey's customer keeps an empty address book across runs
    await page.getByRole('checkbox', { name: w.saveAddress }).uncheck();
}

/** Checkout with the fee unknown: the summary says so and the total is the subtotal. */
export async function expectFeePendingAtCheckout(
    page: Page,
    locale: Locale,
): Promise<number> {
    const w = words(locale);
    await expect(summaryValue(page, w.delivery)).toHaveText(w.feePending);
    await expect(page.getByText(w.feePendingNote)).toBeVisible();
    const subtotal = amount(await summaryValue(page, w.subtotal).innerText());
    expect(subtotal).toBeGreaterThan(0);
    expect(amount(await summaryValue(page, w.total).innerText())).toBe(
        subtotal,
    );
    return subtotal;
}

/** Place the order; returns its number from the success page. */
export async function placeOrder(page: Page, locale: Locale): Promise<string> {
    const w = words(locale);
    // P10a: before hydration a submit is a native POST, never a GET carrying name/phone/address
    await expect(
        page.locator('form', {
            has: page.getByRole('button', { name: w.place }),
        }),
    ).toHaveAttribute('method', 'post');
    await page.getByRole('button', { name: w.place }).click();
    await page.waitForURL(new RegExp(`/${locale}/checkout/done/`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        w.doneTitle,
    );
    await expect(page.getByText(w.doneFeePending)).toBeVisible();
    const number = (await page.locator('main bdi').first().innerText()).trim();
    expect(number).toMatch(/^[A-Z]+-\d{4}-\d+$/);
    return number;
}

/** The shopper's own order page (account → orders → this order). */
export async function openOwnOrder(
    page: Page,
    locale: Locale,
    number: string,
): Promise<void> {
    await page.goto(`/${locale}/account/orders`);
    await waitForInteractive(page);
    await page.getByRole('link', { name: new RegExp(number) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(number);
}

/** The shopper cancels their own order (allowed while it is new). */
export async function cancelOwnOrder(
    page: Page,
    locale: Locale,
): Promise<void> {
    const w = words(locale);
    // callers may have just reloaded the page (CI run 45617398368: the tap landed on the server
    // HTML after a reload, the dialog never opened) — tap the hydrated page
    await waitForInteractive(page);
    await page.getByRole('button', { name: w.cancel, exact: true }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: w.cancelConfirm })
        .click();
    await expect(
        page.locator('ol').getByText(w.status.cancelled, { exact: true }),
    ).toBeVisible();
}

// ── staff side (/admin, Arabic) ─────────────────────────────────────────────────────────────

/**
 * Opens the record whose row shows `text`, found with the table's own search box (Livewire,
 * debounced): every row left must show it before one is opened. A `?tableSearch=` link is not
 * read by these tables — it only seemed to work while the record was on the first page.
 */
async function adminOpenFromTable(
    panel: Page,
    listUrl: string,
    text: string,
): Promise<void> {
    await panel.goto(listUrl);
    await panel.getByRole('searchbox', { name: 'بحث', exact: true }).fill(text);
    const rows = panel.locator('.fi-ta-row');
    await expect(rows.filter({ hasNotText: text })).toHaveCount(0);
    await expect(rows.filter({ hasText: text })).not.toHaveCount(0);
    await rows.filter({ hasText: text }).first().locator('a').first().click();
}

/** The admin page of a product, found by its Arabic name; returns its URL. */
export async function adminProductUrl(
    panel: Page,
    name: string,
): Promise<string> {
    await adminOpenFromTable(panel, '/admin/products', name);
    await panel.waitForURL(/\/admin\/products\/\d+$/);
    return panel.url();
}

/** Stock of one size, read from the product's variants table in /admin. */
export async function adminStock(
    panel: Page,
    productUrl: string,
    sizeMl: number,
): Promise<number> {
    await panel.goto(productUrl);
    // relation managers load lazily when they scroll into view (Livewire lazy + x-intersect)
    await panel
        .getByRole('tabpanel', { name: 'الأحجام والأسعار' })
        .scrollIntoViewIfNeeded();
    const row = panel.locator('.fi-ta-row').filter({
        has: panel.locator('.fi-ta-cell-size-ml', {
            hasText: new RegExp(`^\\s*${sizeMl} مل\\s*$`),
        }),
    });
    await expect(row).toHaveCount(1);
    return amount(await row.locator('.fi-ta-cell-stock').innerText());
}

export async function adminOpenOrder(
    panel: Page,
    number: string,
): Promise<void> {
    await adminOpenFromTable(panel, '/admin/orders', number);
    await panel.waitForURL(/\/admin\/orders\/\d+$/);
}

/** The value of an entry ("خُصم المخزون في", "خصم المخزون", …) on the admin order page. */
export function adminEntry(panel: Page, label: string): Locator {
    return panel
        .locator('.fi-in-entry')
        .filter({
            has: panel.locator('.fi-in-entry-label', {
                hasText: new RegExp(`^\\s*${label}\\s*$`),
            }),
        })
        .locator('.fi-in-entry-content');
}

export const STOCK_TAKEN_AT = 'خُصم المخزون في';
export const STOCK_RESTORED_AT = 'أُعيد المخزون في';
export const STOCK_RULE = 'خصم المخزون';
export const A_TIME = /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/;

/**
 * An order action in /admin; a modal (confirmation or form) is filled and confirmed. Cancel,
 * print and "unmark paid" sit in the page's «الإجراءات» menu (`inMenu`).
 */
export async function adminOrderAction(
    panel: Page,
    action: string,
    fill?: { label: string; value: string },
    { inMenu = false }: { inMenu?: boolean } = {},
): Promise<void> {
    // a wrong label or a missing button fails in 15 s, not at the test's 4 minutes
    const quick = { timeout: 15_000 };
    if (inMenu) {
        await panel
            .getByRole('button', { name: 'الإجراءات', exact: true })
            .click(quick);
        await panel
            .locator('.fi-dropdown-panel:visible')
            .getByText(action, { exact: true })
            .click(quick);
    } else {
        await panel
            .getByRole('button', { name: action, exact: true })
            .first()
            .click(quick);
    }
    const modal = panel.locator('.fi-modal-window:visible');
    if (fill) {
        await modal.getByLabel(fill.label).fill(fill.value, quick);
    }
    await modal.getByRole('button', { name: /^(تأكيد|إرسال)$/ }).click(quick);
    await expect(modal).toHaveCount(0, quick);
}
