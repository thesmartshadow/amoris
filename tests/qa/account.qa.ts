import { LOCALES, expect, registrationSlot, test } from './support/qa';
import { link, waitForMail } from './support/mailpit';
import {
    respectingLimits,
    signIn,
    w,
    waitForInteractive,
} from './support/store';

// UAT AC-01…AC-07 on every device, Arabic and English: one new customer per device and language
// (10 registrations a run: the store allows 3 a minute and 20 an hour per address, so a refused
// attempt waits and tries again — the limit is never raised). The e-mails are read in Mailpit.

const subjects = {
    ar: { verify: /^أكّد بريدك الإلكتروني$/, reset: /^تغيير كلمة المرور$/ },
    en: { verify: /^Confirm your email$/, reset: /^Reset your password$/ },
};

for (const locale of LOCALES) {
    const c = w(locale);

    test(`AC-01…AC-07 a new customer (${locale})`, async ({
        page,
        qa,
        browserName,
    }) => {
        test.setTimeout(300_000);
        qa.for(locale);
        const email = `qa-new-${qa.device}-${locale}-${Date.now()}@example.test`;
        let password = `qa-${Math.random().toString(36).slice(2, 12)}`;
        const started = new Date(Date.now() - 2_000);

        await qa.case('AC-01', async () => {
            await page.goto(`/${locale}/register`);
            await waitForInteractive(page);
            // a mistake first: the message is in the page's language, on the field. Every try
            // counts against the 20-an-hour registration limit, so only on three devices
            await page
                .getByLabel(c.name)
                .fill(locale === 'ar' ? 'زبونة جديدة' : 'New Shopper');
            if (['android', 'iphone', 'chrome'].includes(qa.device)) {
                await page
                    .getByLabel(c.name)
                    .fill(locale === 'ar' ? 'زبونة جديدة' : 'New Shopper');
                await page.getByLabel(c.email).fill(email);
                await page
                    .getByLabel(c.password, { exact: true })
                    .fill('short');
                await registrationSlot();
                await page.getByRole('button', { name: c.register }).click();
                const invalid = page
                    .locator('main input[aria-invalid="true"]')
                    .first();
                await expect(invalid).toBeVisible();
                await expect(invalid).toBeFocused();
                const error = page.locator(
                    `[id="${await invalid.getAttribute('aria-describedby')}"]`,
                );
                await expect(error).toBeVisible();
                const message = await error.innerText();
                if (locale === 'ar') {
                    expect(message).toMatch(/[؀-ۿ]/);
                } else {
                    expect(message).not.toMatch(/[؀-ۿ]/);
                }
            }
            await respectingLimits(page, locale, async () => {
                await page.getByLabel(c.email).fill(email);
                await page
                    .getByLabel(c.password, { exact: true })
                    .fill(password);
                await registrationSlot();
                await page.getByRole('button', { name: c.register }).click();
                await expect(
                    page
                        .getByText(c.throttled)
                        .first()
                        .or(
                            page.getByRole('heading', {
                                level: 1,
                                name:
                                    locale === 'ar'
                                        ? 'تحقّق من بريدك'
                                        : 'Check your email',
                            }),
                        ),
                ).toBeVisible();
            });
            await page.waitForURL(`**/${locale}/register/check-email`);
        });

        await qa.case('AC-02', async () => {
            const mail = await waitForMail(email, subjects[locale].verify, {
                after: started,
            });
            expect(mail.HTML).toMatch(new RegExp(`<html[^>]*lang="${locale}"`));
            const verify = link(mail, /verify/);
            await signIn(page, locale, { email, password });
            await page.goto(verify);
            await expect(
                page.getByText(
                    locale === 'ar'
                        ? 'تم تأكيد بريدك الإلكتروني.'
                        : 'Your email is confirmed.',
                ),
            ).toBeVisible();
            await page.goto(`/${locale}/account`);
            await expect(
                page.getByText(
                    locale === 'ar'
                        ? 'لم تؤكّد بريدك الإلكتروني بعد.'
                        : 'Your email is not confirmed yet.',
                ),
            ).toHaveCount(0);
        });

        await qa.case('AC-03', async () => {
            await page.goto(`/${locale}/account`);
            await waitForInteractive(page);
            await page
                .getByRole('button', { name: c.signOut })
                .filter({ visible: true })
                .first()
                .click();
            await page.waitForURL(new RegExp(`/${locale}$`));
            await page.goto(`/${locale}/login`);
            await waitForInteractive(page);
            await page.getByLabel(c.email).fill(email);
            await page
                .getByLabel(c.password, { exact: true })
                .fill('not-the-password');
            await page
                .getByRole('button', { name: c.signIn, exact: true })
                .click();
            await expect(page.getByText(c.loginFailed)).toBeVisible();
            await page.getByLabel(c.password, { exact: true }).fill(password);
            await page
                .getByRole('button', { name: c.signIn, exact: true })
                .click();
            await page.waitForURL(`**/${locale}/account`);
        });

        await qa.case('AC-04', async () => {
            await page
                .getByRole('button', { name: c.signOut })
                .filter({ visible: true })
                .first()
                .click();
            await page.waitForURL(new RegExp(`/${locale}$`));
            await page.goto(`/${locale}/login`);
            await waitForInteractive(page);
            await page.getByRole('link', { name: c.forgot }).click();
            await page.waitForURL(`**/${locale}/forgot-password`);
            // the client-side visit swaps the page after the URL changes: the new heading first
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(
                locale === 'ar' ? 'نسيت كلمة المرور' : 'Forgot your password',
            );
            await waitForInteractive(page);
            const asked = new Date(Date.now() - 2_000);
            await page.getByLabel(c.email).fill(email);
            await page.getByRole('button', { name: c.sendLink }).click();
            await expect(
                page
                    .getByRole('status')
                    .or(page.locator('main [role="alert"]'))
                    .first(),
            ).toBeVisible();
            const mail = await waitForMail(email, subjects[locale].reset, {
                after: asked,
            });
            const reset = link(mail, /reset-password/);
            await page.goto(reset);
            await waitForInteractive(page);
            password = `qa-new-${Math.random().toString(36).slice(2, 12)}`;
            await page
                .getByLabel(c.newPassword, { exact: true })
                .fill(password);
            await page.getByRole('button', { name: c.savePassword }).click();
            await page.waitForURL(
                (u) => !u.pathname.includes('reset-password'),
            );
            // the new password works; the link works once only
            await signIn(page, locale, { email, password });
            await page.goto(reset);
            await waitForInteractive(page);
            if (page.url().includes('reset-password')) {
                await page
                    .getByLabel(c.newPassword, { exact: true })
                    .fill(`${password}-again`);
                await page
                    .getByRole('button', { name: c.savePassword })
                    .click();
                await expect(
                    page.locator('main input[aria-invalid="true"]').first(),
                ).toBeVisible();
            }
        });

        await qa.case('AC-05', async () => {
            await signIn(page, locale, { email, password });
            await page.goto(`/${locale}/account/profile`);
            await waitForInteractive(page);
            const newName = locale === 'ar' ? 'زبونة معدّلة' : 'Edited Shopper';
            await page.getByLabel(c.name, { exact: true }).fill(newName);
            await page
                .getByLabel(
                    locale === 'ar'
                        ? 'رقم الموبايل (اختياري)'
                        : 'Mobile (optional)',
                )
                .fill('07801234567');
            await page
                .getByRole('button', {
                    name: locale === 'ar' ? 'احفظ البيانات' : 'Save details',
                })
                .click();
            await expect(
                page.getByText(
                    locale === 'ar'
                        ? 'حُفظت بياناتك.'
                        : 'Your details are saved.',
                ),
            ).toBeVisible();
            await page.reload();
            await expect(page.getByLabel(c.name, { exact: true })).toHaveValue(
                newName,
            );

            for (const place of [
                locale === 'ar' ? 'البيت' : 'Home',
                locale === 'ar' ? 'العمل' : 'Work',
            ]) {
                await page.goto(`/${locale}/account/addresses/new`);
                await waitForInteractive(page);
                await page
                    .getByLabel(
                        locale === 'ar'
                            ? 'اسم العنوان (اختياري)'
                            : 'Address name (optional)',
                    )
                    .fill(place);
                await page.getByLabel(c.phone).fill('07701234567');
                await page.getByLabel(c.governorate).selectOption({ index: 1 });
                await page
                    .getByLabel(c.area)
                    .fill(locale === 'ar' ? 'المنصور' : 'Mansour');
                await page
                    .getByLabel(c.line)
                    .fill(
                        locale === 'ar' ? 'شارع ١٤ رمضان' : '14 Ramadan Street',
                    );
                await page
                    .getByRole('button', {
                        name: locale === 'ar' ? 'احفظ العنوان' : 'Save address',
                    })
                    .click();
                await page.waitForURL(`**/${locale}/account/addresses`);
            }
            const cards = page.locator('main li', {
                has: page.locator('address'),
            });
            await expect(cards).toHaveCount(2);
            const work = cards.filter({
                hasText: locale === 'ar' ? 'العمل' : 'Work',
            });
            await work
                .getByRole('button', {
                    name: locale === 'ar' ? 'اجعله الافتراضي' : 'Make default',
                })
                .click();
            await expect(
                work.getByText(locale === 'ar' ? 'الافتراضي' : 'Default', {
                    exact: true,
                }),
            ).toBeVisible();
            const home = cards.filter({
                hasText: locale === 'ar' ? 'البيت' : 'Home',
            });
            await home
                .getByRole('button', {
                    name: locale === 'ar' ? 'حذف' : 'Delete',
                })
                .click();
            await page
                .getByRole('dialog')
                .getByRole('button', {
                    name: locale === 'ar' ? 'احذف العنوان' : 'Delete address',
                })
                .click();
            await expect(cards).toHaveCount(1);
            await page.reload();
            await expect(cards).toHaveCount(1);
            await expect(cards.first()).toContainText(
                locale === 'ar' ? 'العمل' : 'Work',
            );
        });

        await qa.case('AC-06', async () => {
            for (const slug of ['taif-rose', 'white-musk']) {
                await page.goto(`/${locale}/products/${slug}`);
                await waitForInteractive(page);
                await page.getByRole('button', { name: c.wishAdd }).click();
                await expect(
                    page.getByRole('button', { name: c.wishRemove }),
                ).toBeVisible();
            }
            await page.goto(`/${locale}/wishlist`);
            await waitForInteractive(page);
            const cards = page.locator('main ul > li article');
            await expect(cards).toHaveCount(2);
            await cards
                .first()
                .getByRole('button', {
                    name:
                        locale === 'ar'
                            ? /^أزل .+ من المفضلة$/
                            : /^Remove .+ from wishlist$/,
                })
                .click();
            await expect(cards).toHaveCount(1);
            await page.reload();
            await expect(cards).toHaveCount(1);
        });

        await qa.case(
            'AC-07',
            async () => {
                await page.goto(`/${locale}/account/addresses`);
                await waitForInteractive(page);
                await page.goto(`/${locale}/account`);
                await waitForInteractive(page);
                await page
                    .getByRole('button', { name: c.signOut })
                    .filter({ visible: true })
                    .first()
                    .click();
                await page.waitForURL(new RegExp(`/${locale}$`));
                // Back on a shared phone: the account pages are not shown again (from the
                // browser's cache or its back-forward cache)
                await page.goBack();
                await page.waitForLoadState('load');
                await expect(page.locator('address')).toHaveCount(0);
                await expect(
                    page.getByText(
                        locale === 'ar' ? 'زبونة معدّلة' : 'Edited Shopper',
                    ),
                ).toHaveCount(0);
                await page.goBack();
                await page.waitForLoadState('load');
                await expect(page.locator('address')).toHaveCount(0);
            },
            { note: `engine: ${browserName}` },
        );
    });
}
