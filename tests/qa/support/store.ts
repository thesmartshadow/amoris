import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { waitForInteractive } from '../../e2e/support/interactive';
import type { Locale } from './qa';

export { waitForInteractive };

// The store's own words (lang/ar.json, lang/en.json) the QA specs read and tap.
const copy = {
    ar: {
        ml: 'مل',
        add: 'أضف إلى السلة',
        cartLink: /السلة/,
        drawer: 'السلة',
        checkout: 'إتمام الطلب',
        email: 'البريد الإلكتروني',
        password: 'كلمة المرور',
        name: 'الاسم',
        signIn: 'دخول',
        signOut: 'تسجيل الخروج',
        register: 'أنشئ الحساب',
        loginFailed: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        throttled: /محاولات كثيرة|طلبات كثيرة/,
        phone: 'رقم موبايل المستلم',
        recipient: 'اسم المستلم',
        governorate: 'المحافظة',
        area: 'المنطقة أو الحي',
        line: 'العنوان وأقرب نقطة دالة',
        saveAddressCheckbox: 'احفظ هذا العنوان في حسابي',
        savedAddresses: 'عناوينك المحفوظة',
        newAddress: 'عنوان جديد',
        place: /أكّد الطلب/,
        doneTitle: 'وصلنا طلبك',
        cod: 'الدفع نقداً عند الاستلام',
        subtotal: 'المجموع الفرعي',
        subtotalCart: 'المجموع',
        delivery: 'التوصيل',
        total: 'الإجمالي',
        feePending: 'تُحدَّد بالهاتف',
        cancel: 'إلغاء الطلب',
        cancelConfirm: 'نعم، ألغِ الطلب',
        cancelRefused: 'لم يعد إلغاء هذا الطلب ممكناً',
        status: { new: 'جديد', confirmed: 'مؤكَّد', cancelled: 'ملغى' },
        empty: 'سلتك فارغة',
        wishAdd: 'أضف إلى المفضلة',
        wishRemove: 'أزل من المفضلة',
        wishEmpty: 'المفضلة فارغة',
        forgot: 'نسيت كلمة المرور؟',
        sendLink: 'أرسل الرابط',
        newPassword: 'كلمة المرور الجديدة',
        savePassword: 'احفظ كلمة المرور',
        currency: 'د.ع',
        men: 'رجالي',
        women: 'نسائي',
        unisex: 'للجنسين',
        search: 'ابحث عن عطر',
        filter: /تصفية/,
        dir: 'rtl',
        other: 'English',
    },
    en: {
        ml: 'ml',
        add: 'Add to cart',
        cartLink: /Cart/,
        drawer: 'Cart',
        checkout: 'Checkout',
        email: 'Email',
        password: 'Password',
        name: 'Name',
        signIn: 'Sign in',
        signOut: 'Sign out',
        register: 'Create account',
        loginFailed: 'The email or password is incorrect.',
        throttled: /Too many/i,
        phone: "Recipient's mobile",
        recipient: "Recipient's name",
        governorate: 'Governorate',
        area: 'Area or district',
        line: 'Street, building and nearest landmark',
        saveAddressCheckbox: 'Save this address to my account',
        savedAddresses: 'Your saved addresses',
        newAddress: 'A new address',
        place: /Place order/,
        doneTitle: 'We received your order',
        cod: 'Cash on delivery',
        subtotal: 'Subtotal',
        subtotalCart: 'Subtotal',
        delivery: 'Delivery',
        total: 'Total',
        feePending: 'Confirmed by phone',
        cancel: 'Cancel order',
        cancelConfirm: 'Yes, cancel it',
        cancelRefused: 'This order can no longer be cancelled',
        status: { new: 'New', confirmed: 'Confirmed', cancelled: 'Cancelled' },
        empty: 'Your cart is empty',
        wishAdd: 'Add to wishlist',
        wishRemove: 'Remove from wishlist',
        wishEmpty: 'Your wishlist is empty',
        forgot: 'Forgot your password?',
        sendLink: 'Send the link',
        newPassword: 'New password',
        savePassword: 'Save password',
        currency: 'IQD',
        men: 'Men',
        women: 'Women',
        unisex: 'Unisex',
        search: 'Search perfumes',
        filter: /Filter/,
        dir: 'ltr',
        other: 'عربي',
    },
} as const;

export function w(locale: Locale) {
    return copy[locale];
}

/** A whole IQD amount from a formatted price ("113,000 IQD", "١١٣٬٠٠٠ د.ع"). */
export function amount(text: string): number {
    const western = text.replace(/[٠-٩]/g, (d) =>
        String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)),
    );
    return Number(western.replace(/[^0-9]/g, ''));
}

export function summaryValue(page: Page, label: string) {
    return page
        .locator('dl > div')
        .filter({
            has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }),
        })
        .locator('dd');
}

/** Waits out a limiter's refusal (never raises a limit): tries `attempt` until it is not throttled. */
export async function respectingLimits(
    page: Page,
    locale: Locale,
    attempt: () => Promise<void>,
    tries = 5,
): Promise<void> {
    for (let i = 0; i < tries; i++) {
        await attempt();
        const throttled = page.getByText(w(locale).throttled).first();
        if (!(await throttled.isVisible().catch(() => false))) {
            return;
        }
        await page.waitForTimeout(25_000);
    }
    throw new Error('still throttled after waiting');
}

/** Signs a customer in through /{locale}/login and lands on `then` (default the account). */
export async function signIn(
    page: Page,
    locale: Locale,
    who: { email: string; password: string },
): Promise<void> {
    const c = w(locale);
    await respectingLimits(page, locale, async () => {
        await page.goto(`/${locale}/login`);
        await waitForInteractive(page);
        if (!new URL(page.url()).pathname.endsWith('/login')) {
            return; // already signed in (the login page sends a customer on)
        }
        await page.getByLabel(c.email).fill(who.email);
        await page.getByLabel(c.password, { exact: true }).fill(who.password);
        await page.getByRole('button', { name: c.signIn, exact: true }).click();
        await expect(
            page.getByText(c.throttled).first().or(page.locator('h1').first()),
        ).toBeVisible();
        await page
            .waitForURL((u) => !u.pathname.endsWith('/login'), {
                timeout: 10_000,
            })
            .catch(() => undefined);
    });
    await expect(page).not.toHaveURL(/\/login$/);
}

/** Product page: choose a size by its ml and add it; the header count becomes `expected`. */
export async function addSize(
    page: Page,
    locale: Locale,
    sizeMl: number,
    expected: number,
): Promise<void> {
    const c = w(locale);
    const size = new RegExp(`${sizeMl} ${c.ml}`);
    await waitForInteractive(page);
    await page.locator('label', { hasText: size }).click();
    await expect(page.getByRole('radio', { name: size })).toBeChecked();
    await page
        .getByRole('button', { name: c.add, exact: true })
        .first()
        .click();
    await expect(page.getByTestId('cart-count')).toHaveText(String(expected));
}

/** Empties the signed-in shopper's cart through the cart page (leftovers of an earlier run). */
export async function emptyCart(page: Page, locale: Locale): Promise<void> {
    await page.goto(`/${locale}/cart`);
    await waitForInteractive(page);
    const remove = page.getByRole('button', {
        name:
            locale === 'ar'
                ? /^إزالة .+ من السلة$/
                : /^Remove .+ from the cart$/,
    });
    for (let i = 0; i < 12 && (await remove.count()) > 0; i++) {
        await remove.first().click();
        await page.waitForTimeout(400);
    }
    await expect(page.getByText(w(locale).empty)).toBeVisible();
}

/** Fills a new delivery address on checkout (or the address form). */
export async function fillAddress(
    page: Page,
    locale: Locale,
    governorate: string | { index: number },
    { save }: { save?: boolean } = {},
): Promise<void> {
    const c = w(locale);
    await page.getByLabel(c.phone).fill('07701234567');
    await page
        .getByLabel(c.governorate)
        .selectOption(
            typeof governorate === 'string'
                ? { label: governorate }
                : governorate,
        );
    await page.getByLabel(c.area).fill(locale === 'ar' ? 'الكرادة' : 'Karrada');
    await page
        .getByLabel(c.line)
        .fill(
            locale === 'ar'
                ? 'شارع ٦٢، قرب الساحة'
                : 'Street 62, near the square',
        );
    const box = page.getByRole('checkbox', { name: c.saveAddressCheckbox });
    if (save !== undefined && (await box.count()) > 0) {
        await box.setChecked(save);
    }
}

/** Place the order on checkout; returns its number from the success page. */
export async function placeOrder(page: Page, locale: Locale): Promise<string> {
    const c = w(locale);
    await page.getByRole('button', { name: c.place }).click();
    await page.waitForURL(new RegExp(`/${locale}/checkout/done/`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        c.doneTitle,
    );
    const number = (await page.locator('main bdi').first().innerText()).trim();
    expect(number).toMatch(/^[A-Z]+-\d{4}-\d+$/);
    return number;
}

export const GOV_WITH_FEE = { ar: 'بغداد', en: 'Baghdad', fee: 5000 };
export const GOV_NO_FEE = { ar: 'البصرة', en: 'Basra' };
