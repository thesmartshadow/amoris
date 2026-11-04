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
        page.on('pageerror', (e) =>
            console.log(`[${w}] pageerror: ${e.message}`),
        );
        page.on('console', (m) => {
            if (m.type() === 'error') {
                console.log(`[${w}] console: ${m.text()}`);
            }
        });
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
        // optional: scroll a heading to the given viewport fraction (scroll story frames)
        const scrollTo = process.env.SCROLL_TO;
        if (scrollTo) {
            await page
                .getByRole('heading', { name: scrollTo })
                .first()
                .evaluate(
                    (el, at) => {
                        const top =
                            el.getBoundingClientRect().top + window.scrollY;
                        window.scrollTo({ top: top - window.innerHeight * at });
                    },
                    Number(process.env.SCROLL_AT ?? 0.15),
                );
            await page.waitForTimeout(1500);
        }
        // optional interaction before the shot: HOVER / TAP = accessible name of a heading / button
        const hover = w > 1000 ? process.env.HOVER : undefined;
        if (hover) {
            const box = await page
                .getByRole('heading', { name: hover })
                .first()
                .boundingBox();
            if (box) {
                await page.mouse.move(
                    box.x + box.width / 2,
                    box.y + box.height / 2,
                    { steps: 8 },
                );
            }
            await page.waitForTimeout(1200);
        }
        const tap = w < 1000 ? process.env.TAP : undefined;
        if (tap) {
            // boxes are clipped full-width layers: click inside the visible share (TAP_X px from the left)
            await page
                .getByRole('button', { name: tap })
                .first()
                .click(
                    process.env.TAP_X
                        ? { position: { x: Number(process.env.TAP_X), y: 160 } }
                        : undefined,
                );
            await page.waitForTimeout(900);
        }
        if (process.env.DEBUG_SHOT) {
            console.log(
                await page.evaluate(() =>
                    JSON.stringify({
                        y: window.scrollY,
                        h: document.documentElement.scrollHeight,
                        w: window.innerWidth,
                        intro: document.documentElement.dataset.intro,
                        at: document
                            .elementFromPoint(195, 400)
                            ?.outerHTML.slice(0, 160),
                        text: document.body.innerText.length,
                    }),
                ),
            );
        }
        await page.screenshot({
            path: `storage/playwright/milestones/${name}-${w}.png`,
            fullPage: process.env.FULL === '1',
        });
    });
}
