import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';
import { box, sampleFlat } from './support/no-gradient';
import type { Gender } from './support/no-gradient';

// P10a-fixes #2 (DESIGN §1b/§3/§8, the owner's choice D): no page gradient. On every collection
// (men, women, unisex) the header's field is one flat colour down to its cut, a card's backdrop
// is the flat gender tint, and the card's heart keeps ≥ 3:1 on it. DOM tier (stills, tier=low);
// the live canvas draws the same flat field (worlds.frag.glsl). The old fade and C′ failed the
// band test this replaced (docs/qa/p10a-fixes/evidence/no-mud-*.log).

const query = 'tier=low';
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
        test(`no gradient: ${gender} header field + card backdrop, ${size.name} `, async ({
            page,
            browser,
        }) => {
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
                .locator(`[data-gender="${gender}"] [data-card-backdrop]`)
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
    }
}
