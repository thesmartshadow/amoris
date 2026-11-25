import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P04 storefront shell: SSR content without JavaScript, no hydration errors, the language
// switch keeping path + query, brand error pages with real status codes, the card's sold-out
// row and whole-card link, the phone menu, and the intro for first vs returning visitors.

/** React hydration problems: dev text ("hydrat…") or production minified errors #418/#423/#425 */
const HYDRATION = /hydrat|Minified React error #(418|423|425)/i;

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the server-rendered home carries the real content', async ({
        page,
    }) => {
        await page.goto('/ar');
        await expect(page.locator('h1').first()).toHaveText(
            'عطور أصلية من دور عالمية، في بابل',
        );
        // real products from the database, not fixtures
        await expect(
            page.locator('[data-section] article').first(),
        ).toBeVisible();
        await expect(page.locator('footer')).toContainText('07726230304');
        await expect(
            page.locator('link[rel="alternate"][hreflang="en"]'),
        ).toHaveAttribute('href', /\/en$/);
    });
});

for (const locale of ['ar', 'en'] as const) {
    test(`${locale} home and collection hydrate without errors`, async ({
        page,
    }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => {
            if (m.type() === 'error' || HYDRATION.test(m.text())) {
                errors.push(m.text());
            }
        });
        await page.goto(`/${locale}`);
        await page.waitForLoadState('networkidle');
        await page.goto(`/${locale}/collections/women`);
        await page.waitForLoadState('networkidle');
        // dev-only noise from the Vite dev server's cross-origin worker is not a page error
        expect(errors.filter((e) => !e.includes('preloader.worker'))).toEqual(
            [],
        );
    });
}

test('the language switch keeps the path and the query', async ({ page }) => {
    await page.goto('/ar/collections/women?ref=switch');
    // P10a: the known CI flake (P09 main run: passed only on its retry) — the switch is an Inertia
    // link once hydrated and a plain page load before; tap the hydrated page, like the other specs
    await waitForInteractive(page);
    await page
        .locator('header')
        .getByRole('link', { name: /^English/ })
        .click();
    await expect(page).toHaveURL(/\/en\/collections\/women\?ref=switch$/);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('unknown pages answer 404 with the brand page, in the URL locale', async ({
    page,
}) => {
    const response = await page.goto('/en/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('This page does not exist');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('a sold-out card keeps its row, and the whole card opens the product', async ({
    page,
}) => {
    // the sample catalog has sold-out products; find one in a collection
    let found = false;
    for (const gender of ['men', 'women', 'unisex']) {
        await page.goto(`/en/collections/${gender}`);
        const soldOut = page
            .locator('article')
            .filter({ has: page.locator('h3') })
            .filter({ hasText: 'Sold out' });
        if ((await soldOut.count()) === 0) {
            continue;
        }
        found = true;
        const card = soldOut.first();
        // the bar's row stays (grid aligned), labelled, and offers no size choice
        await expect(card.getByText('Sold out').first()).toBeVisible();
        await expect(
            card.getByRole('link', { name: /Choose a size/ }),
        ).toHaveCount(0);
        // the name's link covers the card (after:inset-0): clicking the frame opens the product
        // — once the page runs (a click during hydration waits for its section to hydrate)
        await waitForInteractive(page);
        const href = await card.locator('h3 a').getAttribute('href');
        await card.scrollIntoViewIfNeeded();
        const box = await card.boundingBox();
        await page.mouse.click(
            box!.x + box!.width / 2,
            box!.y + box!.height * 0.3,
        );
        // the visit (+ its bottle View Transition): generous for a saturated machine
        await expect(page).toHaveURL(href!, { timeout: 20_000 });
        break;
    }
    expect(found).toBe(true);
});

test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('the menu sheet lists every store link; one cart icon only', async ({
        page,
    }) => {
        await page.goto('/ar');
        await expect(page.locator('[data-cart-target]')).toHaveCount(1);
        // the JS starts after the first paint; tap once the page is interactive
        await waitForInteractive(page);
        await page.getByRole('button', { name: 'القائمة' }).click();
        const sheet = page.getByRole('dialog', { name: 'القائمة' });
        for (const name of ['رجالي', 'نسائي', 'للجنسين', 'بحث', 'English']) {
            await expect(
                sheet.getByRole('link', { name, exact: true }),
            ).toBeVisible();
        }
    });
});

test('first visit: the S0 cover with a skip; a returning visitor gets no cover', async ({
    browser,
}) => {
    const context = await browser.newContext({
        reducedMotion: 'no-preference',
    });
    const page = await context.newPage();
    // the cover is painted with the first frame and lifts by itself once the page runs: look
    // from the first paint (commit), not after `load`, which a busy machine can push past it
    await page.goto('/ar', { waitUntil: 'commit' });
    const cover = page.locator('[data-night-cover]');
    await expect(cover).toBeVisible();
    await expect(
        cover.getByRole('button', { name: 'تخطَّ المقدمة' }),
    ).toBeVisible();
    // the cover lifts by itself (film or LOW monogram draw); a CSS failsafe at 6 s at worst —
    // 6 s of rendered frames: on a machine saturated by parallel workers with software WebGL
    // the main thread can stall for seconds (P08 stress run), so the wait is generous
    await expect(cover).toBeHidden({ timeout: 30_000 });

    // returning: no S0 cover on the next visit
    await page.reload();
    await expect(cover).toBeHidden();
    await context.close();
});
