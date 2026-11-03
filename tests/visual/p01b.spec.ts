import { expect, test } from '@playwright/test';

// Only the approved direction is captured; the rejected ones keep their P01b screenshots.
const directions = ['two-boxes'] as const;
const locales = ['ar', 'en'] as const;
const widths = [
    { w: 390, h: 844 },
    { w: 1440, h: 900 },
];
const out = 'docs/design/screens/p01b';

for (const d of directions) {
    for (const locale of locales) {
        for (const { w, h } of widths) {
            for (const motion of ['normal', 'reduced'] as const) {
                test(`p01b ${d} ${locale} ${w} ${motion}`, async ({ page }) => {
                    await page.setViewportSize({ width: w, height: h });
                    await page.emulateMedia({
                        reducedMotion:
                            motion === 'reduced' ? 'reduce' : 'no-preference',
                    });
                    await page.goto(`/${locale}/design-lab/direction/${d}`);
                    await page.evaluate(() => document.fonts.ready);
                    // let the one-time monogram line-draw (1.35s) finish
                    if (motion === 'normal') await page.waitForTimeout(1800);
                    // §14 item 8: no horizontal scroll
                    expect(
                        await page.evaluate(
                            () =>
                                document.documentElement.scrollWidth <=
                                innerWidth,
                        ),
                    ).toBe(true);
                    await page.screenshot({
                        path: `${out}/${d}/${locale}-${w}-${motion}.png`,
                        fullPage: true,
                    });
                });
            }
        }
    }
    test(`p01b ${d} grayscale`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`/ar/design-lab/direction/${d}`);
        await page.evaluate(() => document.fonts.ready);
        await page.addStyleTag({ content: 'html { filter: grayscale(1); }' });
        await page.screenshot({
            path: `${out}/${d}/grayscale-ar-1440.png`,
            fullPage: true,
        });
    });
}

for (const locale of locales) {
    for (const { w, h } of widths) {
        test(`p01b components ${locale} ${w}`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.goto(`/${locale}/design-lab/components`);
            await page.evaluate(() => document.fonts.ready);
            await page.screenshot({
                path: `${out}/components/${locale}-${w}.png`,
                fullPage: true,
            });
        });
    }
}

test('p01b components grayscale and reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/ar/design-lab/components');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
        path: `${out}/components/ar-1440-reduced.png`,
        fullPage: true,
    });
    await page.addStyleTag({ content: 'html { filter: grayscale(1); }' });
    await page.screenshot({
        path: `${out}/components/grayscale-ar-1440.png`,
        fullPage: true,
    });
});
