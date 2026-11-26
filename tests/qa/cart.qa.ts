import { LOCALES, customer, expect, test } from './support/qa';
import {
    addSize,
    amount,
    signIn,
    w,
    waitForInteractive,
} from './support/store';

// UAT CA-01…CA-05 on every device, Arabic and English. Guests, except CA-04 (the guest's cart
// after signing in, a QA customer whose cart scripts/qa/prepare.sh emptied).
// Data: cardamom-coffee 30 ml (restocked to 500 by the prep), velvet-iris 50 ml (1 left).

const priceFormat = {
    ar: /^[0-9,]+ د\.ع$/,
    en: /^IQD [0-9,]+$/,
};

for (const locale of LOCALES) {
    const c = w(locale);
    const name = locale === 'ar' ? 'قهوة بالهيل' : 'Cardamom Coffee';

    test(`CA-01 CA-02 CA-03 CA-05 guest cart (${locale})`, async ({
        page,
        qa,
    }) => {
        qa.for(locale);

        await qa.case('CA-01', async () => {
            // from the product page: a toast and the header count
            await page.goto(`/${locale}/products/cardamom-coffee`);
            await addSize(page, locale, 30, 1);
            await expect(
                page.locator('[data-sonner-toast]').first(),
            ).toBeVisible();
            // from a card: the card's «choose a size» opens the product page (no quick add on
            // store cards, PROGRESS «Later» P07), where the size is added
            await page.goto(`/${locale}/collections/women`);
            await waitForInteractive(page);
            const card = page.locator('main article', {
                has: page.locator('a[href$="/products/velvet-iris"]'),
            });
            await card.locator('h3 a').click();
            await page.waitForURL(/\/products\/velvet-iris$/);
            await addSize(page, locale, 50, 2);
        });

        await qa.case('CA-02', async () => {
            await page.goto(`/${locale}/cart`);
            await waitForInteractive(page);
            const plus = page.getByRole('button', {
                name: locale === 'ar' ? `زِد كمية ${name}` : `Increase ${name}`,
            });
            const minus = page.getByRole('button', {
                name:
                    locale === 'ar' ? `أنقص كمية ${name}` : `Decrease ${name}`,
            });
            const qty = page
                .getByRole('group', {
                    name:
                        locale === 'ar'
                            ? `كمية ${name}`
                            : `Quantity of ${name}`,
                })
                .locator('output');
            // up to the owner's per-line maximum (10), never past it
            for (let i = 1; i < 10; i++) {
                await plus.click();
                await expect(qty).toHaveText(new RegExp(`^${i + 1}$`));
            }
            await expect(plus).toHaveAttribute('aria-disabled', 'true');
            const subtotal = page
                .locator('main dl')
                .filter({
                    has: page.locator('dt', { hasText: c.subtotalCart }),
                })
                .locator('dd');
            const at10 = amount(await subtotal.first().innerText());
            await minus.click();
            await expect(qty).toHaveText(/^9$/);
            await expect
                .poll(async () => amount(await subtotal.first().innerText()))
                .toBe(at10 - 23000);
            // the last unit of velvet-iris: no more than the stock
            const velvet = locale === 'ar' ? 'سوسن مخملي' : 'Velvet Iris';
            await expect(
                page.getByRole('button', {
                    name:
                        locale === 'ar'
                            ? `زِد كمية ${velvet}`
                            : `Increase ${velvet}`,
                }),
            ).toHaveAttribute('aria-disabled', 'true');
        });

        await qa.case('CA-05', async () => {
            const prices = await page
                .locator('main .price:not(output)')
                .allInnerTexts();
            expect(prices.length).toBeGreaterThan(1);
            for (const p of prices) {
                expect(p.trim()).toMatch(priceFormat[locale]);
            }
        });

        await qa.case('CA-03', async () => {
            const remove = page.getByRole('button', {
                name:
                    locale === 'ar'
                        ? /^إزالة .+ من السلة$/
                        : /^Remove .+ from the cart$/,
            });
            await expect(remove).toHaveCount(2);
            await remove.first().click();
            await expect(remove).toHaveCount(1);
            await expect(page.getByTestId('cart-count')).toHaveText(/^\d+$/);
            await remove.first().click();
            await expect(page.getByText(c.empty)).toBeVisible();
            await expect(page.getByTestId('cart-count')).toHaveCount(0);
        });
    });

    test(`CA-04 the guest cart is kept after signing in (${locale})`, async ({
        page,
        qa,
    }) => {
        qa.for(locale);
        await qa.case('CA-04', async () => {
            await page.goto(`/${locale}/products/cardamom-coffee`);
            await addSize(page, locale, 30, 1);
            await signIn(page, locale, customer(qa.device, locale, 'cart'));
            await page.goto(`/${locale}/cart`);
            await waitForInteractive(page);
            await expect(page.getByText(name).first()).toBeVisible();
            await expect(page.getByTestId('cart-count')).toHaveText('1');
            // leave the QA customer's cart empty for the next run
            await page
                .getByRole('button', {
                    name:
                        locale === 'ar'
                            ? /^إزالة .+ من السلة$/
                            : /^Remove .+ from the cart$/,
                })
                .first()
                .click();
            await expect(page.getByText(c.empty)).toBeVisible();
        });
    });
}
