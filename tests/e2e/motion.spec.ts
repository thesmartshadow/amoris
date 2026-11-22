import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P08 motion consistency (DESIGN §10, lib/motion): the add-to-cart flight lands before the
// count ticks; plain shop navigations crossfade (View Transition), the 3D home does not; and
// with reduced motion neither the flight nor any page transition runs.

/** Records every fixed, aria-hidden copy added to <body> (the flight) and every page transition. */
async function instrument(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const w = window as unknown as { flights: number; transitions: number };
        w.flights = 0;
        w.transitions = 0;
        const start = document.startViewTransition?.bind(document);
        if (start) {
            document.startViewTransition = ((cb: () => void) => {
                w.transitions++;

                return start(cb);
            }) as typeof document.startViewTransition;
        }
        new MutationObserver((records) => {
            for (const r of records) {
                for (const n of r.addedNodes) {
                    if (
                        n instanceof Element &&
                        n.getAttribute('aria-hidden') === 'true' &&
                        (n as HTMLElement).style.position === 'fixed'
                    ) {
                        w.flights++;
                    }
                }
            }
        }).observe(document, { childList: true, subtree: true });
    });
}

const counters = (page: Page) =>
    page.evaluate(() => {
        const w = window as unknown as { flights: number; transitions: number };

        return { flights: w.flights, transitions: w.transitions };
    });

async function openProduct(browser: Browser, reduced: boolean) {
    const context = await browser.newContext({
        reducedMotion: reduced ? 'reduce' : 'no-preference',
        viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await instrument(page);
    await page.goto('/ar/products/tuberose-satin');
    await waitForInteractive(page);

    return { context, page };
}

for (const reduced of [false, true]) {
    test(`add to cart ${reduced ? 'with reduced motion: no flight, the count at once' : 'flies the bottle, then the count ticks'}`, async ({
        browser,
    }) => {
        const { context, page } = await openProduct(browser, reduced);
        await page
            .getByRole('button', { name: 'أضف إلى السلة', exact: true })
            .first()
            .click();
        await expect(page.getByTestId('cart-count')).toHaveText('1');
        const { flights } = await counters(page);
        expect(flights).toBe(reduced ? 0 : 1);
        // the copy is gone once it has landed
        await expect(
            page.locator('body > [aria-hidden="true"][style*="fixed"]'),
        ).toHaveCount(0);
        await context.close();
    });

    test(`page transitions ${reduced ? 'never run with reduced motion' : 'crossfade shop pages, never the 3D home'}`, async ({
        browser,
    }) => {
        const { context, page } = await openProduct(browser, reduced);
        // product → brands (a shop page): one calm crossfade
        await page
            .locator('main')
            .getByRole('link', { name: 'أتيليه سيدر' })
            .first()
            .click();
        await page.waitForURL('**/ar/brands/atelier-cedre');
        await waitForInteractive(page);
        expect((await counters(page)).transitions).toBe(reduced ? 0 : 1);
        // → the home (the 3D film is its own hand-off): no page transition
        await page
            .getByRole('link', { name: /الصفحة الرئيسية/ })
            .first()
            .click();
        await page.waitForURL(/\/ar$/);
        expect((await counters(page)).transitions).toBe(reduced ? 0 : 1);
        await context.close();
    });
}
