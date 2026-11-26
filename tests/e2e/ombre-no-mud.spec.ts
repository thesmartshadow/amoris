import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';
import { box, describe, sampleBand, sampleFlat } from './support/no-mud';
import type { Gender } from './support/no-mud';

// P10a-fixes #2, "no mud": every row of each ombré band — the collection headers (men, women,
// unisex) and a card backdrop — keeps the field's hue (±12°) and never drops under the eased
// chroma curve's floor (support/no-mud.ts). DOM tiers here (stills: tier=low, as every CI and
// software-WebGL browser draws them); the live canvas is checked by
// tests/visual/p10a-fixes-no-mud-live.spec.ts (SwiftShader). NO_MUD_EDGE=fade runs the same
// checks on the old fade — they fail (docs/qa/p10a-fixes/evidence/no-mud-*.log).
// NO_MUD_EDGE=flat (variant D, the default) has no page gradient at all: the header's field and
// a card's backdrop must each be one flat colour, and the card's heart keeps ≥ 3:1 on it.

const edge = process.env.NO_MUD_EDGE ?? 'flat';
const query = `tier=low${edge === 'fade' ? '' : `&edge=${edge}`}`;
const genders: Gender[] = ['men', 'women', 'unisex'];
const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
] as const;

/** a computed CSS colour (any syntax: rgb, oklch, color()) as sRGB, through a canvas */
const srgbOf = (
    page: import('@playwright/test').Page,
    css: string,
): Promise<[number, number, number]> =>
    page.evaluate((c) => {
        const ctx = new OffscreenCanvas(1, 1).getContext('2d')!;
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2]] as [number, number, number];
    }, css);

const luminance = ([r, g, b]: [number, number, number]) => {
    const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const contrast = (a: [number, number, number], b: [number, number, number]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

for (const size of sizes) {
    for (const gender of genders) {
        test(`no gradient: ${gender} header field + card backdrop, ${size.name} (flat)`, async ({
            page,
            browser,
        }) => {
            test.skip(edge !== 'flat', 'variant D only');
            await page.setViewportSize({
                width: size.width,
                height: size.height,
            });
            await page.goto(`/ar/collections/${gender}?${query}`);
            await waitForInteractive(page);

            // the field's last 40 px above the cut (its 1px foil hairline excluded), in columns
            // clear of the bottle and its reflection (the end side) and of the title (above)
            const header = page.locator(`[data-gender="${gender}"] > header`);
            const hb = await box(header);
            const field = await srgbOf(
                page,
                await header.evaluate(
                    (el) => getComputedStyle(el).backgroundColor,
                ),
            );
            const columns = [0.4, 0.55, 0.7].map((f) =>
                Math.round(size.width * f),
            );
            const head = await sampleFlat(
                page,
                browser,
                { top: hb.y + hb.height - 41, bottom: hb.y + hb.height - 1 },
                columns,
                field,
            );

            const card = page
                .locator(`[data-gender="${gender}"] .ombre-soft`)
                .first();
            await card.scrollIntoViewIfNeeded();
            const cb = await box(card);
            const tint = await srgbOf(
                page,
                await card.evaluate(
                    (el) => getComputedStyle(el).backgroundColor,
                ),
            );
            const bandEnd = await card.evaluate((el) =>
                parseFloat(
                    getComputedStyle(el).getPropertyValue('--card-band-end'),
                ),
            );
            const back = await sampleFlat(
                page,
                browser,
                // below the 1px gender hairline on the card's top edge
                { top: cb.y + 1, bottom: cb.y + bandEnd },
                [Math.round(cb.x + 3), Math.round(cb.x + cb.width - 4)],
                tint,
            );
            // the card's wishlist heart (a guest's link to sign in), on that tint
            const heart = await srgbOf(
                page,
                await card
                    .locator('xpath=..')
                    .locator(
                        'a[href*="wishlist"], button[aria-pressed], button[aria-label]',
                    )
                    .first()
                    .evaluate((el) => getComputedStyle(el).color),
            );
            console.log(
                `flat ${gender} ${size.name}: header ${head.rows} rows, ${head.off.length} off; card ${back.rows} rows, ${back.off.length} off; heart ${contrast(heart, tint).toFixed(2)}:1`,
            );
            expect(head.off.slice(0, 3)).toEqual([]);
            expect(back.off.slice(0, 3)).toEqual([]);
            expect(contrast(heart, tint)).toBeGreaterThanOrEqual(3);
        });

        test(`no mud: ${gender} header + card band, ${size.name} (${edge})`, async ({
            page,
            browser,
        }) => {
            test.skip(edge === 'flat', 'D has no band');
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
