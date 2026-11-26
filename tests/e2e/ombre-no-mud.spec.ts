import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';
import { box, describe, sampleBand } from './support/no-mud';
import type { Gender } from './support/no-mud';

// P10a-fixes #2, "no mud": every row of each ombré band — the collection headers (men, women,
// unisex) and a card backdrop — keeps the field's hue (±12°) and never drops under the eased
// chroma curve's floor (support/no-mud.ts). DOM tiers here (stills: tier=low, as every CI and
// software-WebGL browser draws them); the live canvas is checked by
// tests/visual/p10a-fixes-no-mud-live.spec.ts (SwiftShader). NO_MUD_EDGE=fade runs the same
// checks on the old fade — they fail (docs/qa/p10a-fixes/evidence/no-mud-*.log).

const edge = process.env.NO_MUD_EDGE ?? 'ombre';
const query = `tier=low${edge === 'fade' ? '' : `&edge=${edge}`}`;
const genders: Gender[] = ['men', 'women', 'unisex'];
const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
] as const;

for (const size of sizes) {
    for (const gender of genders) {
        test(`no mud: ${gender} header + card band, ${size.name} (${edge})`, async ({
            page,
            browser,
        }) => {
            await page.setViewportSize({
                width: size.width,
                height: size.height,
            });
            await page.goto(`/ar/collections/${gender}?${query}`);
            await waitForInteractive(page);

            // the header's band: C draws [data-ombre-band]; the old fade ran from 62 % of the
            // header to its end, where it lands on the paper (its last stretch is the mud)
            const header = page.locator(`[data-gender="${gender}"] > header`);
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
            // columns clear of the bottle (the end side, ≤ 30 % of the width) and the title
            // (above the band)
            const columns = [0.4, 0.55, 0.7].map((f) =>
                Math.round(size.width * f),
            );
            const head = await sampleBand(
                page,
                browser,
                gender,
                'header',
                band,
                columns,
            );
            console.log(
                `${edge} ${gender} ${size.name} header: ${head.rows} rows × ${columns.length} cols, ${head.violations.length} off-curve px` +
                    (head.seam === null
                        ? ''
                        : `, seam ΔE ${head.seam.toFixed(4)}`),
            );

            // a card's backdrop band: from the card's top over --card-band-end, just inside its
            // edge (outside the frame line, clear of the heart)
            const card = page
                .locator(`[data-gender="${gender}"] .ombre-soft`)
                .first();
            await card.scrollIntoViewIfNeeded();
            const cb = await box(card);
            const bandEnd = await card.evaluate((el) =>
                parseFloat(
                    getComputedStyle(el).getPropertyValue('--card-band-end'),
                ),
            );
            const cardCols = [
                Math.round(cb.x + 3),
                Math.round(cb.x + cb.width - 4),
            ];
            const cards = await sampleBand(
                page,
                browser,
                gender,
                'cardBand',
                // below the 1px gender hairline on the card's top edge (border-t border-g-line)
                { top: cb.y + 1, bottom: cb.y + bandEnd },
                cardCols,
            );
            console.log(
                `${edge} ${gender} ${size.name} card: ${cards.rows} rows × ${cardCols.length} cols, ${cards.violations.length} off-curve px`,
            );

            expect(head.violations, describe(head.violations)).toEqual([]);
            expect(cards.violations, describe(cards.violations)).toEqual([]);
            if (edge !== 'fade') {
                // the band starts on the colour right above it (the floor / the field): no seam
                expect(head.seam ?? 0).toBeLessThan(0.02);
            }
        });
    }
}
