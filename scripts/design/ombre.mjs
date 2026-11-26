#!/usr/bin/env node
// P10a-fixes #2, variant C "Ombré": the house ombré (the bottle: saturated top → clear bottom)
// computed once, at build time, in OKLCH from the field and paper tokens. No runtime
// `color-mix(in oklch)`: the browser only interpolates between close, pre-computed sRGB stops.
//
//   node scripts/design/ombre.mjs          rewrite the generated block in resources/css/tokens.css
//                                          and resources/js/components/night/ombre.generated.ts
//   node scripts/design/ombre.mjs --check  exit 1 when either file is out of date (CI)
//
// Each gender keeps ONE hue from the field to the paper (no grey/mauve midtones: the old fade
// mixed towards ivory's hue 77°). Lightness eases up (ease-out), chroma eases down to a floor
// that keeps the paper visibly tinted; every stop is gamut-mapped by lowering chroma only.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const TOKENS = join(ROOT, 'resources/css/tokens.css');
const TS = join(ROOT, 'resources/js/components/night/ombre.generated.ts');
const START =
    '/* @ombre:generated — scripts/design/ombre.mjs, do not edit by hand */';
const END = '/* @ombre:end */';
const STOPS = 12;

// ── OKLab / OKLCH ⇄ sRGB ──────────────────────────────────────────────────────────────────
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

export function hexToOklch(hex) {
    const [r, g, b] = [1, 3, 5].map((i) =>
        toLin(parseInt(hex.slice(i, i + 2), 16) / 255),
    );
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

function oklchToLinear([L, C, H]) {
    const a = C * Math.cos((H * Math.PI) / 180);
    const b = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;

    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}

const inGamut = (rgb) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** the colour at this L and H with the most chroma ≤ C that sRGB can show */
function gamutMap([L, C, H]) {
    if (inGamut(oklchToLinear([L, C, H]))) {
        return [L, C, H];
    }
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (inGamut(oklchToLinear([L, mid, H]))) {
            lo = mid;
        } else {
            hi = mid;
        }
    }

    return [L, lo, H];
}

function toHex(lch) {
    return (
        '#' +
        oklchToLinear(lch)
            .map((c) =>
                Math.round(
                    Math.min(
                        1,
                        Math.max(0, toGamma(Math.min(1, Math.max(0, c)))),
                    ) * 255,
                ),
            )
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('')
    );
}

// ── the curves ────────────────────────────────────────────────────────────────────────────
/** lightness rises fast then settles (ease-out) */
const easeOut = (t) => 1 - (1 - t) ** 2.2;
/** chroma holds, then eases down (ease-in-out): the middle stays saturated, never grey */
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * One hue (`from`'s); `to` is reached in L and C only, and no stop's chroma exceeds the larger of
 * the two ends (never a chroma bump: the midtones only ever lose colour as they gain light). The
 * end stops are the exact token colours they meet (the floor / field above, the paper below).
 * `hold`: the band keeps `from` over its first part (a card's heart icon sits there).
 */
function ramp(from, to, { hold = 0 } = {}) {
    const [L0, C0, H] = from;
    const [L1, C1] = to;
    const stops = Array.from({ length: STOPS }, (_, i) => {
        const t = i / (STOPS - 1);
        const lch =
            i === 0
                ? from
                : i === STOPS - 1
                  ? to
                  : gamutMap([
                        L0 + (L1 - L0) * easeOut(t),
                        C0 + (C1 - C0) * easeInOut(t),
                        H,
                    ]);

        return { at: hold + (1 - hold) * t, lch, hex: toHex(lch) };
    });
    const cap = Math.max(C0, C1) + 1e-9;
    if (stops.some((s) => s.lch[1] > cap)) {
        throw new Error('a stop is more chromatic than both ends');
    }

    return hold > 0
        ? [{ at: 0, lch: from, hex: toHex(from) }, ...stops]
        : stops;
}

// ── the systems ───────────────────────────────────────────────────────────────────────────
function tokens() {
    const css = readFileSync(TOKENS, 'utf8');
    const hex = (name) => {
        const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
        if (!m) {
            throw new Error(`token --${name} not found in tokens.css`);
        }

        return m[1].toLowerCase();
    };

    return {
        navy900: hex('navy-900'),
        navy950: hex('navy-950'),
        wine900: hex('wine-900'),
        wine950: hex('wine-950'),
        ink900: hex('ink-900'),
        ivory50: hex('ivory-50'),
        foil500: hex('foil-500'),
    };
}

/** paper and card tints at the gender's hue. Chosen so a flat 8-bit fill keeps its per-pixel
 *  hue within ±10° under ±1 rounding in every channel (the no-mud test allows ±12°): the blue
 *  and rose papers sit a touch below ivory's lightness, where sRGB has the chroma for it. The
 *  unisex paper has the warm ink's own chroma, so its ramp never gains colour */
const PAPER = {
    men: [0.94, 0.026],
    women: [0.95, 0.026],
    unisex: [0.95, 0.022],
};
const WARM_INK_C = 0.022;
const CARD = {
    men: [0.91, 0.028],
    women: [0.91, 0.028],
    unisex: [0.91, 0.028],
};
/** a card keeps the full field over this part of its band (the ivory heart's 3:1) */
const CARD_HOLD = 0.22;

function build() {
    const t = tokens();
    const ivory = hexToOklch(t.ivory50);
    const foilHue = hexToOklch(t.foil500)[2];
    // unisex: a slightly warm ink — the ink's lightness, a whisper of chroma at a hue between
    // the foil (61°) and the paper (77°), so its ombré can land on ivory itself (home band)
    const unisexHue = (foilHue + ivory[2]) / 2;
    const warmInk = gamutMap([hexToOklch(t.ink900)[0], WARM_INK_C, unisexHue]);
    const warmInkDeep = gamutMap([
        hexToOklch(t.ink900)[0] - 0.035,
        WARM_INK_C,
        unisexHue,
    ]);

    const systems = {};
    for (const [g, field, floor] of [
        ['men', hexToOklch(t.navy900), hexToOklch(t.navy950)],
        ['women', hexToOklch(t.wine900), hexToOklch(t.wine950)],
        ['unisex', warmInk, warmInkDeep],
    ]) {
        const hue = field[2];
        const paper = gamutMap([PAPER[g][0], PAPER[g][1], hue]);
        const card = gamutMap([CARD[g][0], CARD[g][1], hue]);
        systems[g] = {
            hue,
            field: { lch: field, hex: toHex(field) },
            // the dark floor the bottle stands on (men / women); unisex has no bottle
            floor: { lch: floor, hex: toHex(floor) },
            paper: { lch: paper, hex: toHex(paper) },
            card: { lch: card, hex: toHex(card) },
            // header band: from the floor (men / women) or the field (unisex) to the paper
            header: ramp(g === 'unisex' ? field : floor, paper),
            // card backdrop band: from the field to the card tint
            cardBand: ramp(field, card, { hold: CARD_HOLD }),
            // the floor's gloss: the field's light caught at its back edge, in the floor's hue
            sheen: {
                hex: toHex([
                    floor[0] + (field[0] - floor[0]) * 0.55,
                    floor[1] + (field[1] - floor[1]) * 0.55,
                    floor[2],
                ]),
            },
            // a hairline on the paper (dividers): the paper's hue, a step darker
            rule: {
                hex: toHex(gamutMap([paper[0] - 0.08, paper[1] * 1.4, hue])),
            },
        };
    }
    // the home's paper sections are neutral ivory: the warm (unisex-hue) ink is the only ramp
    // that reaches ivory-50 within ±12° of its own hue
    const home = ramp(warmInk, ivory);

    return { systems, home, unisexHue };
}

const pct = (t) => `${(t * 100).toFixed(2).replace(/\.?0+$/, '')}%`;
const gradient = (ramp, pos = pct) =>
    `linear-gradient(180deg, ${ramp.map((s) => `${s.hex} ${pos(s.at)}`).join(', ')})`;

function cssBlock({ systems, home }) {
    const lines = [START, ':root {'];
    for (const [g, s] of Object.entries(systems)) {
        lines.push(
            `    --c-field-${g}: ${s.field.hex};`,
            `    --c-floor-${g}: ${s.floor.hex};`,
            `    --c-paper-${g}: ${s.paper.hex};`,
            `    --c-card-${g}: ${s.card.hex};`,
            `    --c-rule-${g}: ${s.rule.hex};`,
            `    --c-floor-sheen-${g}: linear-gradient(180deg, ${s.sheen.hex} 0%, ${s.floor.hex} 70%, ${s.floor.hex} 100%);`,
            `    --ombre-c-${g}: ${gradient(s.header)};`,
            // the card band runs over the card's shoulder (--card-band-end), then the tint
            `    --ombre-c-${g}-card: ${gradient(s.cardBand, (t) => `calc(var(--card-band-end) * ${Number(t.toFixed(4))})`)};`,
        );
    }
    lines.push(
        `    --ombre-c-home: ${gradient(home)};`,
        // ≤ 2 % neutral grain over the bands: breaks 8-bit banding without moving the hue
        `    --c-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .04 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");`,
        '}',
        END,
    );

    return lines.join('\n');
}

function tsModule({ systems, home }) {
    const round = (lch) => lch.map((v) => Number(v.toFixed(5)));
    const ramp = (r) =>
        r.map((s) => ({
            at: Number(s.at.toFixed(5)),
            hex: s.hex,
            lch: round(s.lch),
        }));
    const data = {
        stops: STOPS,
        systems: Object.fromEntries(
            Object.entries(systems).map(([g, s]) => [
                g,
                {
                    hue: Number(s.hue.toFixed(3)),
                    field: s.field.hex,
                    floor: s.floor.hex,
                    paper: s.paper.hex,
                    card: s.card.hex,
                    sheen: s.sheen.hex,
                    header: ramp(s.header),
                    cardBand: ramp(s.cardBand),
                },
            ]),
        ),
        home: ramp(home),
    };

    return `// generated by scripts/design/ombre.mjs — do not edit by hand (P10a-fixes, variant C)
// the ombré stops in OKLCH and sRGB, for the canvas (night-scene) and the no-mud test

export type OmbreStop = { at: number; hex: string; lch: [number, number, number] };
export type OmbreSystem = {
    hue: number;
    field: string;
    floor: string;
    paper: string;
    card: string;
    sheen: string;
    header: OmbreStop[];
    cardBand: OmbreStop[];
};

export const OMBRE: {
    stops: number;
    systems: Record<'men' | 'women' | 'unisex', OmbreSystem>;
    home: OmbreStop[];
} = ${JSON.stringify(data, null, 4)} as const as never;
`;
}

const built = build();
const css = readFileSync(TOKENS, 'utf8');
const block = cssBlock(built);
const nextCss = css.includes(START)
    ? css.slice(0, css.indexOf(START)) +
      block +
      css.slice(css.indexOf(END) + END.length)
    : `${css.trimEnd()}\n\n${block}\n`;
const nextTs = tsModule(built);

if (process.argv.includes('--check')) {
    // the formatter rewraps the generated files: compare content, not layout
    const norm = (text) =>
        text
            .replace(/\s+/g, '')
            .replace(/'/g, '"')
            .replace(/,([\]}])/g, '$1');
    const block = (text) =>
        text.slice(text.indexOf(START), text.indexOf(END) + END.length);
    let current = '';
    try {
        current = readFileSync(TS, 'utf8');
    } catch {
        current = '';
    }
    if (
        norm(block(nextCss)) !== norm(block(css)) ||
        norm(nextTs) !== norm(current)
    ) {
        console.error(
            'ombré tokens are out of date: run `node scripts/design/ombre.mjs`',
        );
        process.exit(1);
    }
    console.log('ombré tokens up to date');
} else {
    writeFileSync(TOKENS, nextCss);
    writeFileSync(TS, nextTs);
    for (const [g, s] of Object.entries(built.systems)) {
        console.log(
            g.padEnd(7),
            'hue',
            s.hue.toFixed(1),
            'header',
            s.header.map((x) => x.hex).join(' '),
        );
    }
    console.log('home   ', built.home.map((x) => x.hex).join(' '));
}
