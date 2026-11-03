import { expect, test } from '@playwright/test';

const pages = ['type', 'brand'] as const;
const locales = ['ar', 'en'] as const;
const widths = [
    { w: 390, h: 844 },
    { w: 1440, h: 900 },
];
const families = [
    'Alexandria',
    'Readex Pro',
    'Lexend Zetta',
    'Syncopate',
    'Reem Kufi',
    'IBM Plex Sans Arabic',
    'Josefin Sans',
];

for (const name of pages) {
    for (const locale of locales) {
        for (const { w, h } of widths) {
            test(`p01a ${name} ${locale} ${w}`, async ({ page }) => {
                await page.setViewportSize({ width: w, height: h });
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await page.goto(`/${locale}/design-lab/${name}`);
                await page.evaluate(() => document.fonts.ready);
                if (name === 'type') {
                    const missing = await page.evaluate(
                        (fs) =>
                            fs.filter(
                                (f) =>
                                    ![...document.fonts].some(
                                        (ff) =>
                                            ff.family.replace(/['"]/g, '') ===
                                                f && ff.status === 'loaded',
                                    ),
                            ),
                        families,
                    );
                    expect(missing).toEqual([]);
                }
                await page.screenshot({
                    path: `docs/design/screens/p01a/${name}-${locale}-${w}.png`,
                    fullPage: true,
                });
            });
        }
    }
}
