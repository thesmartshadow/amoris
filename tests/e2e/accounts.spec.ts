import { devices, expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P06 on an Arabic phone: register → check email → sign in → sign out → sign in → add an address → heart a perfume →
// the wishlist → remove it there. Plus the P06 step 0 fixes on the demo catalog: the phone
// collection header (≤ 40 % of the screen), one "sold out" per card, the digit-aware discount,
// and gender-coloured primary buttons.
// Data: the local demo catalog (`taif-rose` women + discounted, `desert-dusk` sold out).

const phone = devices['Pixel 7'];

test.use({
    viewport: phone.viewport,
    deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
});

test('ar phone: register → sign out → sign in → address → wishlist', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const email = `e2e-${Date.now()}@example.test`;
    const password = `e2e-${Math.random().toString(36).slice(2, 12)}`;

    // register: no confirmation field; the password can be shown (after hydration: the
    // show/hide button is JavaScript)
    await page.goto('/ar/register');
    await waitForInteractive(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByLabel('الاسم').fill('زبون التجربة');
    await page.getByLabel('البريد الإلكتروني').fill(email);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await expect(page.locator('input[name=password]')).toHaveAttribute(
        'type',
        'password',
    );
    await page.getByRole('button', { name: 'إظهار كلمة المرور' }).click();
    await expect(page.locator('input[name=password]')).toHaveAttribute(
        'type',
        'text',
    );
    await expect(page.locator('input[name=password_confirmation]')).toHaveCount(
        0,
    );
    await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
    // the same "check your email" answer for any email (no account enumeration), then sign in
    // with the email prefilled
    await page.waitForURL('**/ar/register/check-email');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'تحقّق من بريدك',
    );
    await page.getByRole('link', { name: 'سجّل الدخول' }).click();
    await page.waitForURL('**/ar/login');
    await expect(page.getByLabel('البريد الإلكتروني')).toHaveValue(email);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'دخول' }).click();
    await page.waitForURL('**/ar/account');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'زبون التجربة',
    );

    // sign out (the overview's button on phones) → home
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
    await page.waitForURL(/\/ar$/);

    // a wrong password: an Arabic message on the field, focus moved to it
    await page.goto('/ar/login');
    await waitForInteractive(page);
    await page.getByLabel('البريد الإلكتروني').fill(email);
    await page
        .getByLabel('كلمة المرور', { exact: true })
        .fill('not-the-password');
    await page.getByRole('button', { name: 'دخول' }).click();
    await expect(
        page.getByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.'),
    ).toBeVisible();
    await expect(page.locator('input[name=email]')).toBeFocused();

    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'دخول' }).click();
    await page.waitForURL('**/ar/account');

    // add an address (recipient prefilled with the account name; phone in Arabic-Indic digits)
    await page.goto('/ar/account/addresses/new');
    await waitForInteractive(page);
    // P10a: before hydration a submit is a native POST, never a GET carrying the address
    await expect(page.locator('main form')).toHaveAttribute('method', 'post');
    await expect(page.getByLabel('اسم المستلم')).toHaveValue('زبون التجربة');
    await expect(page.getByLabel('رقم موبايل المستلم')).toHaveAttribute(
        'inputmode',
        'tel',
    );
    await page.getByLabel('رقم موبايل المستلم').fill('٠٧٧٠١٢٣٤٥٦٧');
    await page.getByLabel('المحافظة').selectOption({ index: 1 });
    await page.getByLabel('المنطقة أو الحي').fill('الحلة');
    await page
        .getByLabel('العنوان وأقرب نقطة دالة')
        .fill('شارع ٤٠، قرب مول BDC');
    await page.getByRole('button', { name: 'احفظ العنوان' }).click();
    await page.waitForURL('**/ar/account/addresses');
    await expect(page.getByRole('status')).toContainText('حُفظ العنوان.');
    await expect(page.locator('address')).toContainText('07701234567');
    await expect(page.getByText('الافتراضي', { exact: true })).toBeVisible();

    // heart a perfume on its page, find it in the wishlist, remove it there
    await page.goto('/ar/products/taif-rose');
    // the store's JS starts after the first paint: a tap on server HTML before React has
    // hydrated reaches no handler (P08, support/interactive.ts)
    await waitForInteractive(page);
    const heart = page.getByRole('button', { name: 'أضف إلى المفضلة' });
    await heart.click();
    await expect(
        page.getByRole('button', { name: 'أزل من المفضلة' }),
    ).toBeVisible();
    await page.goto('/ar/wishlist');
    await waitForInteractive(page);
    const cards = page.locator('main ul > li article');
    await expect(cards).toHaveCount(1);
    await cards
        .first()
        .getByRole('button', { name: /^أزل .+ من المفضلة$/ })
        .click();
    await expect(cards).toHaveCount(0);
    await expect(page.getByText('المفضلة فارغة')).toBeVisible();

    expect(errors).toEqual([]);
});

test('ar phone: step 0 — collection header, one sold-out label, discount, gender buttons', async ({
    page,
}) => {
    // the collection header leaves room for products in the first screen
    await page.goto('/ar/collections/men');
    const header = page.locator('main header').first();
    const box = await header.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(phone.viewport.height * 0.4);

    // a sold-out card says so once (visible), a discount reads «وفّر 20%» or «وفّر ٢٠٪»
    await page.goto('/ar/brands/dar-al-oud');
    const sold = page
        .locator('article', {
            has: page.locator('a[href$="/products/desert-dusk"]'),
        })
        .first();
    await sold.scrollIntoViewIfNeeded();
    // seen by sighted visitors: rendered, larger than a screen-reader-only 1 px box
    const visibleSoldOut = await sold
        .getByText('نفد', { exact: true })
        .evaluateAll(
            (els) =>
                els.filter((el) => {
                    const r = el.getBoundingClientRect();
                    return (
                        r.width > 2 && r.height > 2 && !el.closest('.sr-only')
                    );
                }).length,
        );
    expect(visibleSoldOut).toBe(1);

    await page.goto('/ar/products/taif-rose');
    await expect(page.getByText(/وفّر (\d+%|[٠-٩]+٪)/).first()).toBeVisible();
    await expect(page.getByText(/٪\d|%[٠-٩]/)).toHaveCount(0);

    // primary fills follow the gender field (women = wine)
    const add = page.getByRole('button', { name: 'أضف إلى السلة' }).first();
    const fill = await add.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
    );
    const wine = await page.evaluate(() => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--wine-900)';
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
    });
    expect(fill).toBe(wine);
});
