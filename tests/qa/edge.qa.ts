import { LOCALES, customer, expect, test } from './support/qa';
import {
    addSize,
    fillAddress,
    signIn,
    w,
    waitForInteractive,
} from './support/store';

// UAT ED-05 (session expired at checkout), ED-06 (the connection drops during add to cart) and
// ED-07 (very long names) on every device, Arabic and English. ED-01/02/04/08 change the store
// for everyone (storewide.qa.ts); ED-03 runs with the orders (checkout.qa.ts).

const offlineMessage = {
    ar: /تعذّر الاتصال|لا يوجد اتصال|تحقّق من اتصالك/,
    en: /could not connect|no connection|check your connection/i,
};

for (const locale of LOCALES) {
    const c = w(locale);

    test(`ED-06 the connection drops during add to cart (${locale})`, async ({
        page,
        context,
        qa,
    }) => {
        qa.for(locale);
        await qa.case('ED-06', async () => {
            await page.goto(`/${locale}/products/cardamom-coffee`);
            await waitForInteractive(page);
            await page
                .locator('label', { hasText: new RegExp(`30 ${c.ml}`) })
                .click();
            await context.setOffline(true);
            await page
                .getByRole('button', { name: c.add, exact: true })
                .first()
                .click();
            // a clear message, the button usable again, nothing added
            await expect(
                page.getByText(offlineMessage[locale]).first(),
            ).toBeVisible();
            await expect(
                page.getByRole('button', { name: c.add, exact: true }).first(),
            ).toBeEnabled();
            await expect(page.getByTestId('cart-count')).toHaveCount(0);
            await context.setOffline(false);
            await page
                .getByRole('button', { name: c.add, exact: true })
                .first()
                .click();
            await expect(page.getByTestId('cart-count')).toHaveText('1');
            await page.waitForTimeout(1_000);
            await page.reload();
            await expect(page.getByTestId('cart-count')).toHaveText('1');
        });
    });

    test(`ED-05 the session expired on the checkout page (${locale})`, async ({
        page,
        context,
        qa,
    }) => {
        qa.for(locale);
        qa.allowStatus(419, /\/checkout$/);
        const me = customer(qa.device, locale, 'edge');
        await signIn(page, locale, me);
        await qa.case('ED-05', async () => {
            await page.goto(`/${locale}/products/cardamom-coffee`);
            const badge = page.getByTestId('cart-count');
            const before = (await badge.count())
                ? Number(await badge.innerText())
                : 0;
            await addSize(page, locale, 30, before + 1);
            await page.goto(`/${locale}/checkout`);
            await waitForInteractive(page);
            const fresh = page.getByRole('radio', { name: c.newAddress });
            if (await fresh.count()) {
                await fresh.check();
            }
            await fillAddress(page, locale, { index: 2 }, { save: false });
            // two hours later the server no longer knows the session: its cookie points nowhere
            const cookies = await context.cookies();
            const session = cookies.find((k) => /session/i.test(k.name))!;
            await context.addCookies([
                { ...session, value: 'expired' + session.value.slice(7) },
            ]);
            await page.getByRole('button', { name: c.place }).click();
            await page.waitForLoadState('load');
            await page.waitForTimeout(1_500);
            // a message in the page's language, never Laravel's English «Page Expired»
            await expect(page.getByText(/Page Expired/i)).toHaveCount(0);
            await expect(page.locator('html')).toHaveAttribute('lang', locale);
            const body = await page.locator('main').innerText();
            const told =
                body.includes(
                    locale === 'ar'
                        ? 'حدّث الصفحة وحاول مرة أخرى.'
                        : 'Reload the page and try again.',
                ) ||
                body.includes(locale === 'ar' ? 'انتهت صلاحية' : 'expired') ||
                page.url().endsWith('/login');
            expect(told, `told what happened (at ${page.url()})`).toBe(true);
            if (locale === 'en') {
                expect(body).not.toMatch(/[؀-ۿ]{4,}/);
            }
        });
    });

    test(`ED-07 very long names do not break the page (${locale})`, async ({
        page,
        qa,
    }) => {
        qa.for(locale);
        const me = customer(qa.device, locale, 'acct');
        await signIn(page, locale, me);
        await qa.case('ED-07', async () => {
            const long =
                locale === 'ar'
                    ? 'عنوان طويل جداً جداً '.repeat(6).trim()
                    : 'A really very long address name '.repeat(6).trim();
            await page.goto(`/${locale}/account/addresses/new`);
            await waitForInteractive(page);
            await page
                .getByLabel(
                    locale === 'ar'
                        ? 'اسم العنوان (اختياري)'
                        : 'Address name (optional)',
                )
                .fill(long.slice(0, 40));
            await page.getByLabel(c.recipient).fill(long.slice(0, 120));
            await page.getByLabel(c.phone).fill('07701234567');
            await page.getByLabel(c.governorate).selectOption({ index: 3 });
            await page.getByLabel(c.area).fill(long.slice(0, 120));
            await page.getByLabel(c.line).fill(long);
            await page
                .getByRole('button', {
                    name: locale === 'ar' ? 'احفظ العنوان' : 'Save address',
                })
                .click();
            await page.waitForURL(`**/${locale}/account/addresses`);
            const overflow = await page.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth,
            );
            expect(overflow, 'no sideways scroll').toBeLessThanOrEqual(1);
            // a long perfume name in the cart and on the card
            await page.goto(`/${locale}/products/midnight-vetiver`);
            await waitForInteractive(page);
            const o2 = await page.evaluate(
                () =>
                    document.documentElement.scrollWidth -
                    document.documentElement.clientWidth,
            );
            expect(o2).toBeLessThanOrEqual(1);
            // clean up: the address book has room for the next run
            await page.goto(`/${locale}/account/addresses`);
            await waitForInteractive(page);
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
                await page.waitForTimeout(500);
            }
        });
    });
}
