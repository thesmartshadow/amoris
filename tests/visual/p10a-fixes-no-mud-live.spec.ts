import { expect, test } from '@playwright/test';
import { box, describe, sampleBand } from '../e2e/support/no-mud';

// P10a-fixes #2, "no mud" on the live canvas (the collection header drawn by the night scene:
// tiers mid and high, post-processing included). SwiftShader (playwright.screens.config.ts):
// colours and geometry only, never fps evidence. The DOM tiers and the cards are checked in CI by
// tests/e2e/ombre-no-mud.spec.ts. NO_MUD_EDGE=fade runs it on the old fade (it fails).
// Run: docker compose run --rm playwright npx playwright test -c playwright.screens.config.ts \
//        p10a-fixes-no-mud-live

const edge = process.env.NO_MUD_EDGE ?? 'ombre';
const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
] as const;

// scroll: 0, and 150 px (the band and the paper move with the page over the still stage)
const cases = [
    ...(['mid', 'high'] as const).flatMap((tier) =>
        (['men', 'women'] as const).map((gender) => ({
            tier,
            gender,
            scroll: 0,
        })),
    ),
    { tier: 'mid', gender: 'women', scroll: 150 },
] as const;

for (const { tier, gender, scroll } of cases) {
    for (const size of sizes) {
        {
            test(`no mud live: ${gender} ${tier} ${size.name}${scroll ? ` scrolled ${scroll}` : ''} (${edge})`, async ({
                browser,
            }) => {
                test.setTimeout(180_000);
                const context = await browser.newContext({
                    viewport: { width: size.width, height: size.height },
                });
                const page = await context.newPage();
                await page.goto(
                    `/ar/collections/${gender}?tier=${tier}${edge === 'fade' ? '' : `&edge=${edge}`}`,
                );
                await page
                    .locator('[data-night-canvas][data-ready]')
                    .waitFor({ state: 'attached', timeout: 120_000 });
                await page.waitForTimeout(1500);
                if (scroll) {
                    await page.mouse.wheel(0, scroll);
                    await page.waitForTimeout(800);
                }
                const header = page.locator(
                    `[data-gender="${gender}"] > header`,
                );
                const hb = await box(header);
                const band =
                    edge === 'fade'
                        ? {
                              top: hb.y + 0.62 * hb.height,
                              bottom: hb.y + hb.height,
                          }
                        : await box(page.locator('[data-ombre-band]')).then(
                              (b) => ({
                                  top: b.y,
                                  bottom: b.y + b.height,
                              }),
                          );
                const columns = [0.4, 0.55, 0.7].map((f) =>
                    Math.round(size.width * f),
                );
                const r = await sampleBand(
                    page,
                    browser,
                    gender,
                    'header',
                    band,
                    columns,
                );
                console.log(
                    `${edge} live ${tier} ${gender} ${size.name}${scroll ? ` scrolled ${scroll}` : ''}: ${r.rows} rows × ${columns.length} cols, ${r.violations.length} off-curve px` +
                        (r.seam === null
                            ? ''
                            : `, seam ΔE ${r.seam.toFixed(4)}`),
                );
                await context.close();
                expect(r.violations, describe(r.violations)).toEqual([]);
                // at rest the band starts on the floor's colour; scrolled, its top edge rises over
                // the still stage (the paper's leading edge)
                if (edge !== 'fade' && !scroll) {
                    expect(r.seam ?? 0).toBeLessThan(0.02);
                }
            });
        }
    }
}
