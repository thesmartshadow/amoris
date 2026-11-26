import type { Browser, Locator, Page } from '@playwright/test';
import { OMBRE } from '../../../resources/js/components/night/ombre.generated';
import type { OmbreStop } from '../../../resources/js/components/night/ombre.generated';

// P10a-fixes #2: the "no mud" check. An ombré band (a collection header's, a card backdrop's) is
// sampled on screen, every row, in columns clear of the bottle and text; each pixel must keep
// the field's hue (±12°) and never fall below the eased chroma curve's floor (turn grey). The
// curve and the hue come from the generated stops (scripts/design/ombre.mjs).

export const HUE_TOLERANCE = 12;
/** a pixel's chroma may sit this far under the curve before it counts as grey */
export const CHROMA_FLOOR = 0.6;
/** and its lightness stays this close to the ramp (a band drawn in the wrong rows — the field or
 *  the paper where the band should be — fails here, even when its hue is right) */
export const LIGHTNESS_TOLERANCE = 0.1;

export type Gender = 'men' | 'women' | 'unisex';
type Rgb = [number, number, number];
export type Violation = {
    y: number;
    x: number;
    rgb: Rgb;
    hue: number;
    chroma: number;
    floor: number;
    why: 'hue' | 'grey' | 'off-ramp';
};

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

/** the designed chroma at t (0..1 down the band), between the two stops around it (stops
 *  carry their own positions: a card's band holds the field over its first part) */
function curveChroma(stops: OmbreStop[], t: number): number {
    const x = Math.min(Math.max(t, 0), 1);
    let i = 0;
    while (i < stops.length - 2 && stops[i + 1].at < x) {
        i++;
    }
    const span = stops[i + 1].at - stops[i].at || 1;
    const f = Math.min(Math.max((x - stops[i].at) / span, 0), 1);

    return stops[i].lch[1] + (stops[i + 1].lch[1] - stops[i].lch[1]) * f;
}

function curveLightness(stops: OmbreStop[], t: number): number {
    const x = Math.min(Math.max(t, 0), 1);
    let i = 0;
    while (i < stops.length - 2 && stops[i + 1].at < x) {
        i++;
    }
    const span = stops[i + 1].at - stops[i].at || 1;
    const f = Math.min(Math.max((x - stops[i].at) / span, 0), 1);

    return stops[i].lch[0] + (stops[i + 1].lch[0] - stops[i].lch[0]) * f;
}

const hueDistance = (a: number, b: number) =>
    Math.abs(((a - b + 540) % 360) - 180);

/** decodes a PNG in a blank page (no store CSP, no image library) → RGBA rows */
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

/**
 * Samples the band [top, bottom) (CSS px in the page's viewport, scroll as it is) at the given
 * columns (CSS px). The screenshot is taken at DPR 1 so a CSS px is a pixel.
 */
export async function sampleBand(
    page: Page,
    browser: Browser,
    gender: Gender,
    kind: 'header' | 'cardBand',
    band: { top: number; bottom: number },
    columns: number[],
): Promise<{ violations: Violation[]; rows: number; seam: number | null }> {
    const stops = OMBRE.systems[gender][kind];
    const hue = OMBRE.systems[gender].hue;
    const shot = await decode(browser, await page.screenshot());
    const at = (x: number, y: number): Rgb => {
        const i = (Math.round(y) * shot.width + Math.round(x)) * 4;

        return [shot.pixels[i], shot.pixels[i + 1], shot.pixels[i + 2]];
    };
    const violations: Violation[] = [];
    const top = Math.ceil(band.top);
    const bottom = Math.min(Math.floor(band.bottom), shot.height - 1);
    for (let y = top; y < bottom; y++) {
        const t = (y - band.top) / (band.bottom - band.top);
        const floor = CHROMA_FLOOR * curveChroma(stops, t);
        for (const x of columns) {
            const rgb = at(x, y);
            const [L, chroma, h] = oklch(rgb);
            if (Math.abs(L - curveLightness(stops, t)) > LIGHTNESS_TOLERANCE) {
                violations.push({
                    y,
                    x,
                    rgb,
                    hue: h,
                    chroma,
                    floor,
                    why: 'off-ramp',
                });
            } else if (chroma < floor) {
                violations.push({
                    y,
                    x,
                    rgb,
                    hue: h,
                    chroma,
                    floor,
                    why: 'grey',
                });
            } else if (hueDistance(h, hue) > HUE_TOLERANCE) {
                violations.push({
                    y,
                    x,
                    rgb,
                    hue: h,
                    chroma,
                    floor,
                    why: 'hue',
                });
            }
        }
    }
    // the seam: the last row wholly above the band against the first stop (OKLab distance)
    let seam: number | null = null;
    const above = Math.floor(band.top) - 1;
    if (above >= 0) {
        const [L1, C1, H1] = oklch(at(columns[0], above));
        const [L2, C2, H2] = stops[0].lch;
        const a = (c: number, h: number) => [
            c * Math.cos((h * Math.PI) / 180),
            c * Math.sin((h * Math.PI) / 180),
        ];
        const [a1, b1] = a(C1, H1);
        const [a2, b2] = a(C2, H2);
        seam = Math.hypot(L1 - L2, a1 - a2, b1 - b2);
    }

    return { violations, rows: Math.max(0, bottom - top), seam };
}

export async function box(locator: Locator) {
    const r = await locator.boundingBox();
    if (!r) {
        throw new Error('band not on screen');
    }

    return r;
}

export function describe(v: Violation[]): string {
    return v
        .slice(0, 6)
        .map(
            (x) =>
                `y=${x.y} x=${x.x} rgb(${x.rgb.join(',')}) hue ${x.hue.toFixed(0)}° C ${x.chroma.toFixed(3)} < floor ${x.floor.toFixed(3)}? ${x.why}`,
        )
        .join('\n');
}

/** D (no page gradient): every sampled pixel within this OKLab distance of the surface's colour */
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
    const shot = await decode(browser, await page.screenshot());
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
    const top = Math.ceil(rect.top);
    const bottom = Math.min(Math.floor(rect.bottom), shot.height - 1);
    for (let y = top; y < bottom; y++) {
        for (const x of columns) {
            const i = (y * shot.width + Math.round(x)) * 4;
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
                off.push({ y, x, rgb, de });
            }
        }
    }

    return { off, rows: Math.max(0, bottom - top) };
}

/** "rgb(r, g, b)" → [r, g, b] */
export function parseRgb(css: string): Rgb {
    const m = css.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) {
        throw new Error(`not an rgb colour: ${css}`);
    }

    return [Number(m[0]), Number(m[1]), Number(m[2])];
}
