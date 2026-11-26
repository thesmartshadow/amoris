import type { BrowserContext, Page } from '@playwright/test';
import {
    A_TIME,
    adminEntry,
    adminOpenOrder,
    adminOrderAction,
    STOCK_RESTORED_AT,
} from '../e2e/support/journey';
import { signInAdmin } from '../e2e/support/admin';
import { LOCALES, customer, expect, test, watch } from './support/qa';
import { waitForMail } from './support/mailpit';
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

// UAT CO-01, CO-02, CO-05…CO-10 and OR-01…OR-04 on every device, Arabic and English, with the
// store's default rules (fee per governorate — Baghdad 5,000 set by the prep, Basra unknown —,
// customers cancel while the order is new). CO-03/CO-04 (flat / by phone) change a store-wide
// setting and run in storewide.qa.ts. One QA customer per device and language (`shop`).
// Data: cardamom-coffee 30 ml, 23,000 (500 in stock after the prep).

const PRICE = 23_000;

async function toCheckout(page: Page, locale: 'ar' | 'en', count: number) {
    await page.goto(`/${locale}/products/cardamom-coffee`);
    await addSize(page, locale, 30, count);
    await page.goto(`/${locale}/checkout`);
    await waitForInteractive(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        w(locale).checkout,
    );
}

async function useNewAddress(page: Page, locale: 'ar' | 'en') {
    const radio = page.getByRole('radio', { name: w(locale).newAddress });
    if (await radio.count()) {
        await radio.check();
    }
}

function noArabic(text: string): string[] {
    return text.split('\n').filter((line) => /[؀-ۿ]/.test(line));
}

for (const locale of LOCALES) {
    const c = w(locale);

    test(`CO + OR: three orders, emails, cancel rules (${locale})`, async ({
        page,
        browser,
        qa,
        baseURL,
    }) => {
        test.setTimeout(360_000);
        qa.for(locale);
        const me = customer(qa.device, locale, 'shop');
        let admin: BrowserContext | undefined;
        let panel: Page | undefined;
        const openPanel = async (): Promise<Page> => {
            if (!panel) {
                admin = await browser.newContext({
                    viewport: { width: 1440, height: 900 },
                });
                watch(qa, admin, new URL(baseURL!).origin);
                panel = await admin.newPage();
                await signInAdmin(panel);
            }
            return panel;
        };
        const started = new Date(Date.now() - 2_000);
        const numbers: {
            feeKnown?: string;
            saved?: string;
            feePending?: string;
        } = {};

        await signIn(page, locale, me);

        await qa.case('CO-01', async () => {
            await toCheckout(page, locale, 1);
            await useNewAddress(page, locale);
            await fillAddress(page, locale, GOV_WITH_FEE[locale], {
                save: true,
            });
            await expect(summaryValue(page, c.delivery)).toHaveText(
                new RegExp('5,000'),
            );
            expect(
                amount(await summaryValue(page, c.subtotal).innerText()),
            ).toBe(PRICE);
            expect(amount(await summaryValue(page, c.total).innerText())).toBe(
                PRICE + GOV_WITH_FEE.fee,
            );
            numbers.feeKnown = await placeOrder(page, locale);
        });

        await qa.case('CO-06', async () => {
            await expect(page.locator('main bdi').first()).toHaveText(
                numbers.feeKnown!,
            );
            await expect(page.getByText(c.cod).first()).toBeVisible();
            await page.reload();
            await expect(page.locator('main bdi').first()).toHaveText(
                numbers.feeKnown!,
            );
        });

        if (locale === 'en') {
            await qa.case('CO-10', async () => {
                const lines = noArabic(await page.locator('main').innerText());
                expect(
                    lines,
                    'Arabic text on the English success page',
                ).toEqual([]);
            });
        }

        await qa.case('CO-07', async () => {
            const mail = await waitForMail(
                me.email,
                locale === 'ar'
                    ? new RegExp(`^وصلنا طلبك ${numbers.feeKnown}$`)
                    : new RegExp(
                          `^We received your order ${numbers.feeKnown}$`,
                      ),
                { after: started, timeout: 60_000 },
            );
            expect(mail.HTML).toMatch(new RegExp(`<html[^>]*lang="${locale}"`));
            expect(mail.HTML).toMatch(new RegExp(`dir="${c.dir}"`));
            const text = mail.Text.replace(/[٠-٩]/g, (d) =>
                String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)),
            );
            expect(text).toContain('23,000');
            expect(text).toContain('5,000');
            expect(text).toContain('28,000');
            expect(text).not.toMatch(/07701234567/); // no phone number in the e-mail (DOMAIN §6.10)
            if (locale === 'en') {
                expect(
                    noArabic(mail.Text).filter((l) => !/أموريس/.test(l)),
                ).toEqual([]);
            }
        });

        await qa.case('CO-05', async () => {
            // the address saved with the first order is offered and used
            await toCheckout(page, locale, 1);
            const saved = page
                .getByRole('radio')
                .filter({ hasNot: page.getByText(c.newAddress) });
            await expect(
                page.getByRole('radio', {
                    name: new RegExp(locale === 'ar' ? 'الكرادة' : 'Karrada'),
                }),
            ).toBeChecked();
            await expect(summaryValue(page, c.delivery)).toHaveText(/5,000/);
            expect(await saved.count()).toBeGreaterThan(0);
            numbers.saved = await placeOrder(page, locale);
            await page.goto(`/${locale}/account/addresses`);
            await expect(page.locator('main address')).toHaveCount(1);
        });

        await qa.case('CO-09', async () => {
            await toCheckout(page, locale, 1);
            await useNewAddress(page, locale);
            await fillAddress(page, locale, GOV_NO_FEE[locale], {
                save: false,
            });
            await page.getByLabel(c.phone).fill('0123');
            await page.getByRole('button', { name: c.place }).click();
            const phone = page.getByLabel(c.phone);
            await expect(phone).toHaveAttribute('aria-invalid', 'true');
            await expect(phone).toBeFocused();
            const note = page.locator(
                `[id="${await phone.getAttribute('aria-describedby')}"]`,
            );
            await expect(note).toBeVisible();
            if (locale === 'ar') {
                expect(await note.innerText()).toMatch(/[؀-ۿ]/);
            }
            await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));
            // empty: the browser's own required check or the server's message, never an order
            await phone.fill('');
            await page.getByRole('button', { name: c.place }).click();
            await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));
        });

        await qa.case('CO-02', async () => {
            await page.getByLabel(c.phone).fill('07701234567');
            await expect(summaryValue(page, c.delivery)).toHaveText(
                c.feePending,
            );
            const subtotal = amount(
                await summaryValue(page, c.subtotal).innerText(),
            );
            expect(amount(await summaryValue(page, c.total).innerText())).toBe(
                subtotal,
            );
        });

        await qa.case('CO-08', async () => {
            // the account overview counts the customer's orders: «كل الطلبات (N)»
            const ordersCount = async (): Promise<number> => {
                const probe = await page.context().newPage();
                await probe.goto(`/${locale}/account`);
                const text = await probe
                    .getByRole('link', {
                        name: locale === 'ar' ? /كل الطلبات/ : /All orders/,
                    })
                    .innerText();
                await probe.close();
                return amount(text);
            };
            const before = await ordersCount();
            await page.getByRole('button', { name: c.place }).dblclick();
            await page.waitForURL(new RegExp(`/${locale}/checkout/done/`));
            numbers.feePending = (
                await page.locator('main bdi').first().innerText()
            ).trim();
            await page.waitForTimeout(1_500);
            expect(await ordersCount()).toBe(before + 1);
            await page.goto(`/${locale}/account/orders`);
            await waitForInteractive(page);
        });

        await qa.case('ED-03', async () => {
            // unknown fee: the success page, the e-mail and the admin all say «by phone»
            await page.goto(`/${locale}/checkout/done/${numbers.feePending}`);
            await expect(
                page.getByText(
                    locale === 'ar'
                        ? 'أجرة التوصيل تُحدَّد بالهاتف، والإجمالي لا يشملها.'
                        : 'The delivery fee is confirmed by phone; the total does not include it.',
                ),
            ).toBeVisible();
            const mail = await waitForMail(
                me.email,
                new RegExp(`${numbers.feePending}$`),
                { after: started, timeout: 60_000 },
            );
            expect(mail.Text).toContain(c.feePending);
            const p = await openPanel();
            await adminOpenOrder(p, numbers.feePending!);
            await expect(adminEntry(p, 'أجور التوصيل')).toContainText(
                'تُحدَّد بالاتصال',
            );
            await page.goto(`/${locale}/account/orders`);
            await waitForInteractive(page);
        });

        await qa.case('OR-01', async () => {
            for (const number of [
                numbers.feeKnown!,
                numbers.saved!,
                numbers.feePending!,
            ]) {
                const row = page.locator('main li', { hasText: number });
                await expect(row).toContainText(c.status.new);
            }
        });

        await qa.case('OR-02', async () => {
            await page
                .getByRole('link', { name: new RegExp(numbers.feeKnown!) })
                .click();
            await expect(page.getByRole('heading', { level: 1 })).toContainText(
                numbers.feeKnown!,
            );
            expect(
                amount(await summaryValue(page, c.subtotal).innerText()),
            ).toBe(PRICE);
            expect(
                amount(await summaryValue(page, c.delivery).innerText()),
            ).toBe(GOV_WITH_FEE.fee);
            expect(amount(await summaryValue(page, c.total).innerText())).toBe(
                PRICE + GOV_WITH_FEE.fee,
            );
            await expect(page.locator('main address')).toContainText(
                GOV_WITH_FEE[locale],
            );
        });

        await qa.case('OR-03', async () => {
            await page.goto(`/${locale}/account/orders/${numbers.feePending}`);
            await waitForInteractive(page);
            await page
                .getByRole('button', { name: c.cancel, exact: true })
                .click();
            await page
                .getByRole('dialog')
                .getByRole('button', { name: c.cancelConfirm })
                .click();
            await expect(
                page
                    .locator('ol')
                    .getByText(c.status.cancelled, { exact: true }),
            ).toBeVisible();
            // the unit went back to stock: the order's ledger says when (staff view)
            const p = await openPanel();
            await adminOpenOrder(p, numbers.feePending!);
            await expect(adminEntry(p, STOCK_RESTORED_AT)).toHaveText(A_TIME);
        });

        await qa.case('OR-04', async () => {
            const p = await openPanel();
            // confirmed: no cancel for the customer
            await adminOpenOrder(p, numbers.saved!);
            await adminOrderAction(p, 'تأكيد الطلب');
            // paid: confirmed → prepared → completed → paid
            await adminOpenOrder(p, numbers.feeKnown!);
            for (const action of [
                'تأكيد الطلب',
                'بدء التجهيز',
                'إكمال الطلب',
                'تسجيل استلام المبلغ',
            ]) {
                await adminOrderAction(p, action);
            }
            for (const number of [numbers.saved!, numbers.feeKnown!]) {
                await page.goto(`/${locale}/account/orders/${number}`);
                await waitForInteractive(page);
                await expect(
                    page.getByRole('heading', { level: 1 }),
                ).toContainText(number);
                await expect(
                    page.getByRole('button', { name: c.cancel, exact: true }),
                ).toHaveCount(0);
            }
            // and a cancel sent anyway (an old tab) is refused with a message
            const xsrf = (await page.context().cookies()).find(
                (k) => k.name === 'XSRF-TOKEN',
            )!.value;
            await page.request.post(
                `/${locale}/account/orders/${numbers.saved}/cancel`,
                {
                    headers: {
                        'X-XSRF-TOKEN': decodeURIComponent(xsrf),
                        Referer: `${baseURL}/${locale}/account/orders/${numbers.saved}`,
                    },
                    maxRedirects: 0,
                },
            );
            await page.goto(`/${locale}/account/orders/${numbers.saved}`);
            await expect(page.getByText(c.cancelRefused)).toBeVisible();
            await expect(
                page
                    .locator('ol')
                    .getByText(c.status.confirmed, { exact: true }),
            ).toBeVisible();
        });

        await admin?.close();
    });
}
