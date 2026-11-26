import { LOCALES, deviceOptions, expect, test } from './support/qa';
import { w, waitForInteractive } from './support/store';

// P10a-QA engine checks, on every device (the WebKit ones are the point: iPhone and desktop
// Safari), Arabic and English:
//   WK-VIEWPORT  svh/lvh supported, no sideways scroll, the phone menu fits the screen
//   WK-VT        card → product with and without View Transitions (older Safari has none)
//   WK-WEBGL     the 3D tier the home decides, and the still fallback when WebGL is missing

for (const locale of LOCALES) {
    const c = w(locale);

    test(`WK-VIEWPORT (${locale})`, async ({ page, qa }) => {
        qa.for(locale);
        await qa.case('WK-VIEWPORT', async () => {
            const units = await page.evaluate(() => ({
                svh: CSS.supports('height', '100svh'),
                lvh: CSS.supports('height', '100lvh'),
                dvh: CSS.supports('height', '100dvh'),
            }));
            expect(units).toEqual({ svh: true, lvh: true, dvh: true });
            for (const path of [
                '',
                '/collections/women',
                '/products/taif-rose',
                '/cart',
                '/login',
            ]) {
                await page.goto(`/${locale}${path}`);
                await waitForInteractive(page);
                const overflow = await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth -
                        document.documentElement.clientWidth,
                );
                expect(
                    overflow,
                    `sideways scroll on /${locale}${path}`,
                ).toBeLessThanOrEqual(1);
            }
            const menu = page.getByRole('button', {
                name: locale === 'ar' ? 'القائمة' : 'Menu',
            });
            if (await menu.isVisible()) {
                await menu.click();
                const sheet = page.getByRole('dialog');
                await expect(sheet).toBeVisible();
                await page.waitForTimeout(600);
                const box = (await sheet.boundingBox())!;
                const vh = await page.evaluate(() => window.innerHeight);
                expect(box.y).toBeGreaterThanOrEqual(-1);
                expect(box.y + box.height).toBeLessThanOrEqual(vh + 1);
                await qa.shot(page, 'WK-VIEWPORT-menu');
                await page.keyboard.press('Escape');
            }
        });
    });

    test(`WK-VT card to product with and without View Transitions (${locale})`, async ({
        page,
        browser,
        qa,
    }) => {
        qa.for(locale);
        const supported = await page.evaluate(
            () => typeof document.startViewTransition === 'function',
        );
        await qa.case(
            'WK-VT',
            async () => {
                for (const withVT of [true, false]) {
                    const context = await browser.newContext(
                        deviceOptions(
                            test.info().project.use as never,
                            'http://localhost:8080',
                        ),
                    );
                    const tab = await context.newPage();
                    if (!withVT) {
                        await tab.addInitScript(() => {
                            // an engine without View Transitions (Safari < 18)
                            Object.defineProperty(
                                Document.prototype,
                                'startViewTransition',
                                { value: undefined, configurable: true },
                            );
                        });
                    }
                    const errors: string[] = [];
                    tab.on('pageerror', (e) => errors.push(e.message));
                    await tab.goto(`/${locale}/collections/women`);
                    await waitForInteractive(tab);
                    const link = tab.locator('main article h3 a').first();
                    const href = await link.getAttribute('href');
                    const name = (await link.innerText()).trim();
                    await link.click();
                    await tab.waitForURL(href!);
                    await expect(
                        tab.getByRole('heading', { level: 1 }),
                    ).toHaveText(name);
                    await tab.goBack();
                    await tab.waitForURL(/collections\/women$/);
                    await expect(
                        tab.locator('main article').first(),
                    ).toBeVisible();
                    expect(errors).toEqual([]);
                    await context.close();
                }
            },
            {
                note: `View Transitions in this engine: ${supported ? 'yes' : 'no'}; also run with them removed`,
            },
        );
    });

    test(`WK-WEBGL the 3D tier and its still fallback (${locale})`, async ({
        page,
        browser,
        qa,
    }) => {
        qa.for(locale);
        let decided = '';
        await qa.case(
            'WK-WEBGL',
            async () => {
                await page.goto(`/${locale}`);
                await waitForInteractive(page);
                await page.waitForTimeout(2_500);
                const live = await page.evaluate(() => ({
                    webgl: (() => {
                        const canvas = document.createElement('canvas');
                        return Boolean(
                            canvas.getContext('webgl2') ??
                            canvas.getContext('webgl'),
                        );
                    })(),
                    night: document.documentElement.dataset.night ?? null,
                    canvases: document.querySelectorAll(
                        '[data-night-canvas] canvas',
                    ).length,
                }));
                decided = JSON.stringify(live);
                // products are there whatever the tier
                await expect(page.locator('main .price').first()).toBeVisible();

                // no WebGL at all: the still, no canvas, no error
                const context = await browser.newContext(
                    deviceOptions(
                        test.info().project.use as never,
                        'http://localhost:8080',
                    ),
                );
                const tab = await context.newPage();
                await tab.addInitScript(() => {
                    // oxlint-disable-next-line typescript/unbound-method -- called with .call(this) below
                    const original = HTMLCanvasElement.prototype.getContext;
                    // @ts-expect-error — a browser without WebGL
                    HTMLCanvasElement.prototype.getContext = function (
                        type: string,
                        ...rest: unknown[]
                    ) {
                        return /webgl/i.test(type)
                            ? null
                            : original.call(
                                  this,
                                  type as '2d',
                                  ...(rest as []),
                              );
                    };
                });
                const errors: string[] = [];
                tab.on('pageerror', (e) => errors.push(e.message));
                await tab.goto(`/${locale}`);
                await waitForInteractive(tab);
                await tab.waitForTimeout(2_500);
                expect(
                    await tab.locator('[data-night-canvas] canvas').count(),
                ).toBe(0);
                await expect(tab.locator('main .price').first()).toBeVisible();
                await expect(
                    tab.getByRole('heading', { level: 1 }).first(),
                ).toBeVisible();
                expect(errors).toEqual([]);
                await qa.shot(tab, 'WK-WEBGL-no-webgl');
                await context.close();
            },
            { note: 'tier recorded in the note of the run' },
        );
        qa.pass('WK-WEBGL-TIER', decided);
        void c;
    });
}
