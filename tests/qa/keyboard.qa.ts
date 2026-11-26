import type { Locator, Page } from '@playwright/test';
import { LOCALES, customer, expect, test } from './support/qa';
import { emptyCart, signIn, w, waitForInteractive } from './support/store';

// P10a-QA: the whole purchase with the keyboard only (Tab, arrows, Enter, Space) on the desktop
// browsers, Arabic and English: a size, add to cart, the cart drawer, checkout, a new address,
// place the order. Every stop must be reachable by Tab and show a visible focus ring. Phones
// have no keyboard (skipped). Recorded as KB-CHECKOUT. The `kbd` QA customer.

/** Tabs (forwards) until `target` has focus; fails after `max` presses. */
async function tabTo(
    page: Page,
    target: Locator,
    max = 120,
    key: 'Tab' | 'Shift+Tab' = 'Tab',
): Promise<void> {
    for (let i = 0; i < max; i++) {
        if (
            await target
                .evaluate((el) => el === document.activeElement)
                .catch(() => false)
        ) {
            // a visible focus indicator (outline or ring) on the focused element
            const ring = await target.evaluate((el) => {
                const s = getComputedStyle(el);
                const box = getComputedStyle(el.closest('label') ?? el);
                return (
                    (s.outlineStyle !== 'none' &&
                        parseFloat(s.outlineWidth) > 0) ||
                    s.boxShadow !== 'none' ||
                    (box.outlineStyle !== 'none' &&
                        parseFloat(box.outlineWidth) > 0)
                );
            });
            expect(
                ring,
                `focus ring on ${await target.evaluate((el) => el.outerHTML.slice(0, 80))}`,
            ).toBe(true);
            return;
        }
        await page.keyboard.press(key);
    }
    throw new Error(`never reached by Tab: ${String(target)}`);
}

for (const locale of LOCALES) {
    const c = w(locale);

    test(`KB-CHECKOUT keyboard only (${locale})`, async ({ page, qa }) => {
        test.skip(
            qa.device === 'android' || qa.device === 'iphone',
            'no keyboard on phones',
        );
        test.setTimeout(240_000);
        qa.for(locale);
        await signIn(page, locale, customer(qa.device, locale, 'kbd'));
        await emptyCart(page, locale);

        await qa.case('KB-CHECKOUT', async () => {
            await page.goto(`/${locale}/products/cardamom-coffee`);
            await waitForInteractive(page);
            // the size: the checked radio takes Tab, arrows move within the group
            const checked = page.getByRole('radio', { checked: true });
            await tabTo(page, checked);
            await expect(
                page.getByRole('radio', { name: new RegExp(`30 ${c.ml}`) }),
            ).toBeChecked();
            const add = page
                .getByRole('button', { name: c.add, exact: true })
                .first();
            await tabTo(page, add);
            await page.keyboard.press('Enter');
            await expect(page.getByTestId('cart-count')).toHaveText('1');

            // the header cart opens the drawer; checkout from it
            const cart = page.getByRole('link', { name: c.cartLink }).first();
            // back up to the header's cart link
            await tabTo(page, cart, 120, 'Shift+Tab');
            await page.keyboard.press('Enter');
            const drawer = page.getByRole('dialog', { name: c.drawer });
            await expect(drawer).toBeVisible();
            const toCheckout = drawer.getByRole('link', { name: c.checkout });
            await tabTo(page, toCheckout, 30);
            await page.keyboard.press('Enter');
            await page.waitForURL(`**/${locale}/checkout`);
            await waitForInteractive(page);

            // a new address, field by field
            const fresh = page.getByRole('radio', { name: c.newAddress });
            if (await fresh.count()) {
                await tabTo(
                    page,
                    page.getByRole('radio', { checked: true }).first(),
                );
                await page.keyboard.press('ArrowDown');
                await expect(fresh).toBeChecked();
            }
            await tabTo(page, page.getByLabel(c.phone));
            await page.keyboard.type('07701234567');
            await tabTo(page, page.getByLabel(c.governorate), 5);
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('ArrowDown');
            await expect(page.getByLabel(c.governorate)).not.toHaveValue('');
            await tabTo(page, page.getByLabel(c.area), 5);
            await page.keyboard.type(locale === 'ar' ? 'المنصور' : 'Mansour');
            await tabTo(page, page.getByLabel(c.line), 5);
            await page.keyboard.type(locale === 'ar' ? 'شارع ١٤' : 'Street 14');
            const keep = page.getByRole('checkbox', {
                name: c.saveAddressCheckbox,
            });
            if ((await keep.count()) && (await keep.isChecked())) {
                await tabTo(page, keep, 10);
                await page.keyboard.press('Space');
                await expect(keep).not.toBeChecked();
            }
            const place = page.getByRole('button', { name: c.place });
            await tabTo(page, place, 40);
            await page.keyboard.press('Enter');
            await page.waitForURL(new RegExp(`/${locale}/checkout/done/`));
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(
                c.doneTitle,
            );
        });
    });
}
