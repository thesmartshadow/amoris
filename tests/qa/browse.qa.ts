import { LOCALES, expect, test } from './support/qa';
import { amount, w, waitForInteractive } from './support/store';

// UAT BR-01…BR-08 on every device, Arabic and English. Data: the local demo catalog
// (tuberose-satin: 30 ml sold out, 50 ml 65,000, 100 ml 113,000; three gender collections).

for (const locale of LOCALES) {
    const c = w(locale);

    test.describe(`${locale} browse`, () => {
        test(`BR-01 home (${locale})`, async ({ page, qa }) => {
            qa.for(locale);
            await qa.case('BR-01', async () => {
                await page.goto(`/${locale}`);
                await waitForInteractive(page);
                await expect(page.locator('html')).toHaveAttribute(
                    'dir',
                    c.dir,
                );
                await expect(page.locator('html')).toHaveAttribute(
                    'lang',
                    locale,
                );
                // products with prices reach the page whatever the 3D tier
                await expect(page.locator('main .price').first()).toBeVisible();
                // the 3D scene or its still: the decided tier is on <html>, no broken image
                const tier = await page.evaluate(() => ({
                    night: document.documentElement.dataset.night ?? null,
                    canvas: document.querySelectorAll(
                        '[data-night-canvas] canvas',
                    ).length,
                    broken: [...document.images].filter(
                        (i) =>
                            i.complete && i.currentSrc && i.naturalWidth === 0,
                    ).length,
                }));
                expect(tier.broken).toBe(0);
                await page.evaluate(() => window.scrollBy(0, 2500));
                await page.waitForTimeout(600);
            });
        });

        test(`BR-02 collections (${locale})`, async ({ page, qa }) => {
            qa.for(locale);
            await qa.case('BR-02', async () => {
                for (const gender of ['men', 'women', 'unisex'] as const) {
                    await page.goto(`/${locale}/collections/${gender}`);
                    const cards = page.locator('main article');
                    await expect(cards.first()).toBeVisible();
                    // the collection's own colour field
                    await expect(
                        page.locator(`[data-gender="${gender}"]`).first(),
                    ).toBeAttached();
                    const price = await page
                        .locator('main article .price')
                        .first()
                        .innerText();
                    expect(price).toContain(c.currency);
                    expect(price).not.toMatch(/[.,]\d{1,2}\b(?!\d)/); // whole dinars
                    expect(amount(price)).toBeGreaterThan(0);
                }
            });
        });

        test(`BR-03 filter + sort survive the link (${locale})`, async ({
            page,
            browser,
            qa,
        }) => {
            qa.for(locale);
            await qa.case('BR-03', async () => {
                await page.goto(`/${locale}/products`);
                await waitForInteractive(page);
                await page
                    .getByRole('button', { name: c.filter })
                    .first()
                    .click();
                const sheet = page.getByRole('dialog');
                await expect(sheet).toBeVisible();
                const brands = sheet.getByRole('group', {
                    name: locale === 'ar' ? 'العلامة التجارية' : 'Brand',
                });
                await brands.getByRole('checkbox').nth(1).click();
                await sheet
                    .getByLabel(locale === 'ar' ? 'إلى' : 'To', { exact: true })
                    .fill('100000');
                await sheet.locator('button[type="button"]').last().click();
                await expect(page).toHaveURL(/brand/);
                await expect(page).toHaveURL(/max=100000/);
                await waitForInteractive(page);

                await page
                    .getByRole('combobox', {
                        name: locale === 'ar' ? /الترتيب/ : /Sort by/,
                    })
                    .click();
                await page
                    .getByRole('option', {
                        name:
                            locale === 'ar'
                                ? 'السعر: من الأقل'
                                : 'Price: low to high',
                    })
                    .click();
                await expect(page).toHaveURL(/sort=price_asc/);

                const prices = await page
                    .locator('#listing-items article')
                    .evaluateAll((cards) =>
                        cards.map(
                            (card) =>
                                card.querySelector('.price')?.textContent ?? '',
                        ),
                    );
                const values = prices.map(amount).filter((n) => n > 0);
                expect(values.length).toBeGreaterThan(0);
                expect(values.every((v) => v <= 100000)).toBe(true);
                expect([...values].sort((a, b) => a - b)).toEqual(values);
                const count = await page
                    .locator('main p[aria-live="polite"]')
                    .first()
                    .innerText();
                const first = await page
                    .locator('#listing-items article h3')
                    .first()
                    .innerText();

                // the link alone, in a fresh window, shows the same result
                const url = page.url();
                const other = await browser.newContext();
                const fresh = await other.newPage();
                await fresh.goto(url);
                await expect(
                    fresh.locator('main p[aria-live="polite"]').first(),
                ).toHaveText(count);
                await expect(
                    fresh.locator('#listing-items article h3').first(),
                ).toHaveText(first);
                await other.close();
            });
        });

        test(`BR-04 search spelling variants (${locale})`, async ({
            page,
            qa,
        }) => {
            qa.for(locale);
            const terms =
                locale === 'ar'
                    ? [
                          ['عود', true],
                          ['عطور', false],
                          ['أموريس', true],
                          ['اموريس', true],
                          ['أمير', false],
                          ['امير', false],
                      ]
                    : [
                          ['oud', true],
                          ['perfume', false],
                          ['amoris', true],
                          ['AMORIS', true],
                      ];
            const found: Record<string, number> = {};
            await qa.case('BR-04', async () => {
                for (const [q, mustFind] of terms as [string, boolean][]) {
                    await page.goto(
                        `/${locale}/search?q=${encodeURIComponent(q)}`,
                    );
                    await expect(page.locator('h1')).toContainText(q);
                    const n = await page
                        .locator('#listing-items article')
                        .count();
                    found[q] = n;
                    if (mustFind) {
                        expect(n, `results for ${q}`).toBeGreaterThan(0);
                    } else if (n === 0) {
                        await expect(
                            page
                                .getByText(
                                    locale === 'ar'
                                        ? /لم نجد|لا توجد/
                                        : /Nothing/,
                                )
                                .first(),
                        ).toBeVisible();
                    }
                }
                if (locale === 'ar') {
                    expect(found['اموريس']).toBe(found['أموريس']);
                    expect(found['امير']).toBe(found['أمير']);
                }
            });
        });

        test(`BR-05 product page: sizes, gallery, notes, similar (${locale})`, async ({
            page,
            qa,
        }) => {
            qa.for(locale);
            await qa.case('BR-05', async () => {
                await page.goto(`/${locale}/products/tuberose-satin`);
                await waitForInteractive(page);
                const price = page.locator('main .price').first();
                await expect(
                    page.getByRole('radio', { name: new RegExp(`50 ${c.ml}`) }),
                ).toBeChecked();
                await expect(price).toContainText('65,000');
                await page
                    .locator('label', { hasText: new RegExp(`100 ${c.ml}`) })
                    .click();
                await expect(price).toContainText('113,000');
                // the gallery and the notes (the demo's multi-size perfumes have neither: amoris-femme)
                await page.goto(`/${locale}/products/amoris-femme`);
                await waitForInteractive(page);
                const third = page.getByRole('button', {
                    name: locale === 'ar' ? 'عرض الصورة 3' : 'Show image 3',
                });
                await third.click();
                await expect(third).toHaveAttribute('aria-current', 'true');
                await expect(
                    page
                        .getByText(
                            locale === 'ar' ? 'النفحات العليا' : 'Top notes',
                        )
                        .first(),
                ).toBeVisible();
                const similar = page.getByRole('heading', {
                    name: locale === 'ar' ? 'عطور مشابهة' : 'You may also like',
                });
                await similar.scrollIntoViewIfNeeded();
                await expect(similar).toBeVisible();
            });
        });

        test(`BR-06 a sold-out size cannot be added (${locale})`, async ({
            page,
            qa,
        }) => {
            qa.for(locale);
            await qa.case('BR-06', async () => {
                await page.goto(`/${locale}/products/tuberose-satin`);
                await waitForInteractive(page);
                const sold = page.getByRole('radio', {
                    name: new RegExp(`30 ${c.ml}`),
                });
                await expect(sold).toBeDisabled();
                await page
                    .locator('label', { hasText: new RegExp(`30 ${c.ml}`) })
                    .click({ force: true });
                await expect(sold).not.toBeChecked();
                // every size sold out: the add button is not offered
                await page.goto(`/${locale}/products/citrus-breeze`);
                await waitForInteractive(page);
                await expect(
                    page.getByText(
                        locale === 'ar'
                            ? 'كل الأحجام نفدت حاليًا.'
                            : 'Every size is sold out right now.',
                    ),
                ).toBeVisible();
                const add = page.getByRole('button', {
                    name: c.add,
                    exact: true,
                });
                if (await add.count()) {
                    await expect(add.first()).toBeDisabled();
                }
            });
        });

        test(`BR-07 language switch keeps the page (${locale})`, async ({
            page,
            qa,
        }) => {
            qa.for(locale);
            const other = locale === 'ar' ? 'en' : 'ar';
            await qa.case('BR-07', async () => {
                for (const path of [
                    'products/taif-rose',
                    'collections/women',
                    'products?sort=price_desc',
                ]) {
                    await page.goto(`/${locale}/${path}`);
                    await waitForInteractive(page);
                    const switchTo = page
                        .getByRole('link', {
                            name:
                                locale === 'ar'
                                    ? /^English/
                                    : /^(عربي|العربية)/,
                        })
                        .filter({ visible: true });
                    if ((await switchTo.count()) === 0) {
                        // phones: the switch sits in the menu
                        await page
                            .getByRole('button', {
                                name: locale === 'ar' ? 'القائمة' : 'Menu',
                            })
                            .click();
                    }
                    await switchTo.first().click();
                    await page.waitForURL(
                        new RegExp(`/${other}/${path.replace('?', '\\?')}$`),
                    );
                    await expect(page.locator('html')).toHaveAttribute(
                        'dir',
                        other === 'ar' ? 'rtl' : 'ltr',
                    );
                    await expect(page.locator('html')).toHaveAttribute(
                        'lang',
                        other,
                    );
                }
            });
        });

        test(`BR-08 menu, policies, contact and footer links (${locale})`, async ({
            page,
            request,
            qa,
        }) => {
            qa.for(locale);
            await qa.case('BR-08', async () => {
                await page.goto(`/${locale}`);
                await waitForInteractive(page);
                const menu = page.getByRole('button', {
                    name: locale === 'ar' ? 'القائمة' : 'Menu',
                });
                if (await menu.isVisible()) {
                    await menu.click();
                    const sheet = page.getByRole('dialog');
                    await expect(
                        sheet.getByRole('link', { name: c.men }).first(),
                    ).toBeVisible();
                    await expect(
                        sheet.getByRole('link', { name: c.women }).first(),
                    ).toBeVisible();
                    await page.keyboard.press('Escape');
                    await expect(sheet).toBeHidden();
                }
                const footer = page.locator('footer');
                await footer.scrollIntoViewIfNeeded();
                const hrefs = await footer
                    .locator('a[href]')
                    .evaluateAll((as) =>
                        as.map((a) => (a as HTMLAnchorElement).href),
                    );
                const internal = [
                    ...new Set(
                        hrefs.filter((h) =>
                            h.startsWith(new URL(page.url()).origin),
                        ),
                    ),
                ];
                expect(
                    internal.filter((h) => /\/policies\//.test(h)).length,
                ).toBeGreaterThanOrEqual(3);
                for (const href of internal) {
                    const res = await request.get(href);
                    expect(res.status(), href).toBe(200);
                }
                // a phone link and an address
                const tel = hrefs.find((h) => h.startsWith('tel:'));
                expect(tel, 'a tel: link in the footer').toBeTruthy();
                expect(tel!.replace(/\D/g, '')).toMatch(/^(964|0)?7\d{9}$/);
                await page.goto(
                    `/${locale}/policies/${internal.find((h) => /policies/.test(h))!.split('/policies/')[1]}`,
                );
                await expect(page.locator('h1')).toBeVisible();
            });
        });
    });
}
