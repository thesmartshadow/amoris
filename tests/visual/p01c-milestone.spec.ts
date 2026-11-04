import { test } from '@playwright/test';

// P01c milestone screenshots for docs/design/progress (1440 + 390).
//   MILESTONE=name URL1440=/ar/... URL390=/ar/... docker compose run --rm -e MILESTONE -e URL1440 -e URL390 \
//     playwright npx playwright test --config playwright.screens.config.ts p01c-milestone
const name = process.env.MILESTONE ?? 'milestone';
const shots = [
    { w: 1440, h: 900, url: process.env.URL1440 ?? '/ar/design-lab/signature' },
    { w: 390, h: 844, url: process.env.URL390 ?? '/ar/design-lab/signature' },
];

for (const { w, h, url } of shots) {
    test(`${name} ${w}`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url);
        await page.evaluate(() => document.fonts.ready);
        if (process.env.WAIT_BOTTLE) {
            await page.waitForFunction(
                () => window.__amorisBottleReady === true,
                null,
                {
                    timeout: 60_000,
                },
            );
        }
        await page.waitForTimeout(Number(process.env.SETTLE ?? 2500));
        // optional interaction before the shot: HOVER / TAP = accessible name of a heading / button
        const hover = w > 1000 ? process.env.HOVER : undefined;
        if (hover) {
            await page.getByRole('heading', { name: hover }).first().hover();
            await page.waitForTimeout(1200);
        }
        const tap = w < 1000 ? process.env.TAP : undefined;
        if (tap) {
            await page.getByRole('button', { name: tap }).first().click();
            await page.waitForTimeout(900);
        }
        await page.screenshot({
            path: `storage/playwright/milestones/${name}-${w}.png`,
            fullPage: process.env.FULL === '1',
        });
    });
}
