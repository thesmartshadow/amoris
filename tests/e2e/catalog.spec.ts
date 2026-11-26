import { devices, expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P05 catalog on a phone, Arabic and English: the product page's size switch (price and
// availability follow without a reload; a sold-out size is visible but cannot be chosen),
// add to cart → the header count; the listing's filter sheet (live count, URL is the state,
// back button); the search overlay (`/` shortcut, suggestions, results page).
// Data: the local demo catalog (`tuberose-satin`: 30 ml sold out, 50 ml 65,000, 100 ml 113,000).

const phone = devices['Pixel 7'];

const copy = {
    ar: {
        size50: /50 مل/,
        size100: /100 مل/,
        size30: /30 مل/,
        add: 'أضف إلى السلة',
        filter: /تصفية/,
        inStock: 'المتوفر فقط',
        search: 'ابحث عن عطر',
        cart: /السلة/,
    },
    en: {
        size50: /50 ml/,
        size100: /100 ml/,
        size30: /30 ml/,
        add: 'Add to cart',
        filter: /Filter/,
        inStock: 'In stock only',
        search: 'Search perfumes',
        cart: /Cart/,
    },
} as const;

for (const locale of ['ar', 'en'] as const) {
    const c = copy[locale];

    test.describe(`${locale} phone`, () => {
        test.use({
            viewport: phone.viewport,
            deviceScaleFactor: phone.deviceScaleFactor,
            isMobile: true,
            hasTouch: true,
            userAgent: phone.userAgent,
        });

        test('size switch → price and stock follow; sold-out size is disabled; add updates the cart count', async ({
            page,
        }) => {
            const errors: string[] = [];
            page.on('pageerror', (e) => errors.push(e.message));

            await page.goto(`/${locale}/products/tuberose-satin`);
            // P10a gate run 1: a size tapped on the server HTML checks the native radio but
            // React never hears it, so the price stays — tap the hydrated page
            await waitForInteractive(page);
            const radios = page.getByRole('radio');
            await expect(radios).toHaveCount(3);

            // the cheapest available size is chosen first (30 ml is sold out)
            const sold = page.getByRole('radio', { name: c.size30 });
            await expect(sold).toBeDisabled();
            await expect(
                page.getByRole('radio', { name: c.size50 }),
            ).toBeChecked();
            const price = page.locator('main .price').first();
            await expect(price).toContainText('65,000');

            await page.locator('label', { hasText: c.size100 }).click();
            await expect(
                page.getByRole('radio', { name: c.size100 }),
            ).toBeChecked();
            await expect(price).toContainText('113,000');

            // the disabled size cannot be chosen
            await page
                .locator('label', { hasText: c.size30 })
                .click({ force: true });
            await expect(sold).not.toBeChecked();
            await expect(
                page.getByRole('radio', { name: c.size100 }),
            ).toBeChecked();

            // a new visitor has no badge yet (the count shows from 1)
            const badge = page.getByTestId('cart-count');
            const before =
                (await badge.count()) > 0
                    ? Number(await badge.textContent())
                    : 0;
            await page
                .getByRole('button', { name: c.add, exact: true })
                .first()
                .click();
            await expect(page.getByTestId('cart-count')).toHaveText(
                String(before + 1),
            );
            expect(errors).toEqual([]);
        });

        test('filter sheet: live count, apply writes the URL, back restores', async ({
            page,
        }) => {
            await page.goto(`/${locale}/products`);
            // the store's JS starts after the first paint: a tap on server HTML before React has
            // hydrated reaches no handler (P08, support/interactive.ts)
            await waitForInteractive(page);
            const total = await page
                .locator('main p[aria-live="polite"]')
                .first()
                .textContent();

            await page.getByRole('button', { name: c.filter }).click();
            const sheet = page.getByRole('dialog');
            await expect(sheet).toBeVisible();
            await sheet.getByText(c.inStock).click();
            // the live count answers before anything is applied (URL unchanged)
            await expect(page).toHaveURL(new RegExp(`/${locale}/products$`));
            const apply = sheet.locator('button[type="button"]').last();
            await expect(apply).not.toHaveText(/\(30\)|\(٣٠\)/);
            await apply.click();

            await expect(page).toHaveURL(/stock=1/);
            await expect(
                page.locator('main p[aria-live="polite"]').first(),
            ).not.toHaveText(total ?? '');

            await page.goBack();
            await expect(page).toHaveURL(new RegExp(`/${locale}/products$`));
            await expect(
                page.locator('main p[aria-live="polite"]').first(),
            ).toHaveText(total ?? '');
        });
    });
}

test('search: `/` opens the overlay, suggestions appear, Enter opens the results page', async ({
    page,
}) => {
    await page.goto('/ar/products');
    await waitForInteractive(page);
    await page.keyboard.press('/');
    const input = page.getByRole('searchbox', { name: copy.ar.search });
    await expect(input).toBeFocused();
    // spelling variants: «اموريس» without the hamza still finds the house line
    await input.fill('اموريس');
    await expect(
        page
            .getByRole('dialog')
            .getByRole('link', { name: /أموريس/ })
            .first(),
    ).toBeVisible();
    await input.press('Enter');
    await expect(page).toHaveURL(/\/ar\/search\?q=/);
    await expect(page.locator('h1')).toContainText('اموريس');
    await expect(page.locator('#listing-items article').first()).toBeVisible();
});

test('without JavaScript the listing pages through real links', async ({
    browser,
}) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/en/products');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        /\/en\/products$/,
    );
    const next = page.locator('a[rel="next"]');
    await expect(next).toHaveAttribute('href', /page=2/);
    await next.click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('#listing-items article').first()).toBeVisible();
    await context.close();
});

test('gallery in Arabic: a thumbnail brings its slide into view (RTL scroll), keys move on', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ar/products/amoris-femme');
    // the store's JS starts after the first paint: a tap on server HTML before React has
    // hydrated reaches no handler (P08, support/interactive.ts)
    await waitForInteractive(page);
    const slides = page.locator('[aria-roledescription="slide"]');
    await expect(slides).toHaveCount(3);
    await page.getByRole('button', { name: 'عرض الصورة 3' }).click();
    await expect(
        page.getByRole('button', { name: 'عرض الصورة 3' }),
    ).toHaveAttribute('aria-current', 'true');
    // the third slide is the one inside the track's box now
    await expect
        .poll(async () =>
            slides.nth(2).evaluate((el) => {
                const track = el.parentElement!.getBoundingClientRect();
                const box = el.getBoundingClientRect();

                return Math.abs(box.left - track.left) < 2;
            }),
        )
        .toBe(true);
    await expect(
        page.locator('[aria-live="polite"]', { hasText: 'الصورة 3 من 3' }),
    ).toHaveCount(1);
});

test('card → product runs a View Transition; the bottle keeps its name across the pages', async ({
    page,
}) => {
    await page.addInitScript(() => {
        const w = window as unknown as { __vt: number };
        w.__vt = 0;
        const original = document.startViewTransition?.bind(document);
        if (original) {
            document.startViewTransition = ((cb: () => void) => {
                w.__vt++;

                return original(cb);
            }) as typeof document.startViewTransition;
        }
    });
    await page.goto('/en/products');
    // the View Transition is the app's, not the browser's: tap the hydrated page
    await waitForInteractive(page);
    const link = page.locator('#listing-items article h3 a').nth(1);
    const href = await link.getAttribute('href');
    await link.click();
    await page.waitForURL(href!);
    expect(
        await page.evaluate(() => (window as unknown as { __vt: number }).__vt),
    ).toBe(1);
    const named = page.locator(
        '[aria-roledescription="slide"] [style*="view-transition-name"]',
    );
    await expect(named).toHaveCount(1);
});

// P10a-QA D-3: a phone losing its connection while adding to the cart was told nothing (and the
// page threw an uncaught "Network error"); now a message in the page's language, nothing added,
// and the next tap once online adds exactly one
for (const [locale, message, add] of [
    [
        'ar',
        'تعذّر الاتصال بالمتجر. تحقّق من اتصالك بالإنترنت ثم حاول مرة أخرى.',
        'أضف إلى السلة',
    ],
    [
        'en',
        'Could not connect to the store. Check your connection and try again.',
        'Add to cart',
    ],
] as const) {
    test(`${locale}: add to cart offline says so, adds nothing; online it adds one`, async ({
        page,
        context,
    }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`/${locale}/products/white-musk`);
        await waitForInteractive(page);
        // the idle prefetches (search overlay) are done before the connection drops
        await page.waitForLoadState('networkidle');
        const button = page
            .getByRole('button', { name: add, exact: true })
            .first();
        await context.setOffline(true);
        await button.click();
        await expect(page.getByText(message)).toBeVisible();
        await expect(button).toBeEnabled();
        await expect(page.getByTestId('cart-count')).toHaveCount(0);
        await context.setOffline(false);
        await button.click();
        await expect(page.getByTestId('cart-count')).toHaveText('1');
        expect(errors).toEqual([]);
    });
}

// P10a-QA D-7: a size tapped before the page hydrated stayed checked in the page while the store
// kept the first size — the old size went to the cart and tapping the new one again fired
// nothing. The app script is held until the tap.
test('a size tapped before hydration is the size added to the cart', async ({
    page,
}) => {
    let release: () => void = () => undefined;
    const tapped = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/build\/assets\/app-[^/]+\.js$/, async (route) => {
        await tapped;
        await route.continue();
    });
    await page.goto('/ar/products/tuberose-satin', { waitUntil: 'commit' });
    await page.locator('label', { hasText: /100 مل/ }).click();
    release();
    await waitForInteractive(page);

    await expect(page.locator('main .price').first()).toContainText('113,000');
    await page
        .getByRole('button', { name: 'أضف إلى السلة', exact: true })
        .first()
        .click();
    await expect(page.getByTestId('cart-count')).toHaveText('1');
    await page.goto('/ar/cart');
    await expect(page.locator('main li').first()).toContainText('100 مل');
});
