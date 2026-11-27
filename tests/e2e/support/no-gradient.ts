import type { Browser, Locator, Page } from '@playwright/test';

// P10a-fixes #2 (DESIGN §1b/§3/§8): no page gradient. A collection header's field and a card's
// backdrop are each one flat colour; the ombré lives only in the bottle and the pour. The
// screenshot is decoded in a blank page (createImageBitmap: no image library, no store CSP).

export type Gender = 'men' | 'women' | 'unisex';
type Rgb = [number, number, number];

const toLin = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

export function oklch([r8, g8, b8]: Rgb): [number, number, number] {
    const [r, g, b] = [r8, g8, b8].map((v) => toLin(v / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

    return [
        L,
        Math.hypot(a, bb),
        ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
    ];
}

async function decode(browser: Browser, png: Buffer) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const data = await page.evaluate(async (b64) => {
        const img = await createImageBitmap(
            await (await fetch(`data:image/png;base64,${b64}`)).blob(),
        );
        const canvas = new OffscreenCanvas(img.width, img.height);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);

        return {
            width: img.width,
            height: img.height,
            pixels: Array.from(
                ctx.getImageData(0, 0, img.width, img.height).data,
            ),
        };
    }, png.toString('base64'));
    await context.close();

    return data;
}

export async function box(locator: Locator) {
    const r = await locator.boundingBox();
    if (!r) {
        throw new Error('band not on screen');
    }

    return r;
}

/** every sampled pixel within this OKLab distance of the surface's colour */
export const FLAT_TOLERANCE = 0.02;

/** samples [top, bottom) at the columns and returns the pixels farther than FLAT_TOLERANCE from
 *  the expected sRGB colour (a flat surface: no ramp anywhere in it) */
export async function sampleFlat(
    page: Page,
    browser: Browser,
    rect: { top: number; bottom: number },
    columns: number[],
    expected: Rgb,
): Promise<{
    off: { y: number; x: number; rgb: Rgb; de: number }[];
    rows: number;
}> {
    // only the sampled region is captured and decoded (a full 1440 × 900 frame shipped back as
    // JSON took > 30 s on a 2-core CI runner)
    const top = Math.ceil(rect.top);
    const bottom = Math.floor(rect.bottom);
    const left = Math.min(...columns);
    const right = Math.max(...columns);
    const shot = await decode(
        browser,
        await page.screenshot({
            clip: {
                x: left,
                y: top,
                width: right - left + 1,
                height: bottom - top,
            },
        }),
    );
    const lab = (rgb: Rgb) => {
        const [L, C, H] = oklch(rgb);
        return [
            L,
            C * Math.cos((H * Math.PI) / 180),
            C * Math.sin((H * Math.PI) / 180),
        ];
    };
    const want = lab(expected);
    const off: { y: number; x: number; rgb: Rgb; de: number }[] = [];
    for (let y = 0; y < shot.height; y++) {
        for (const x of columns) {
            const i = (y * shot.width + Math.round(x - left)) * 4;
            const rgb: Rgb = [
                shot.pixels[i],
                shot.pixels[i + 1],
                shot.pixels[i + 2],
            ];
            const got = lab(rgb);
            const de = Math.hypot(
                got[0] - want[0],
                got[1] - want[1],
                got[2] - want[2],
            );
            if (de > FLAT_TOLERANCE) {
                off.push({ y: y + top, x, rgb, de });
            }
        }
    }

    return { off, rows: shot.height };
}
