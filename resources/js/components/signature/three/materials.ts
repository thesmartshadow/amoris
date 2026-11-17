// The AMORIS house bottle's materials and textures (DESIGN §1b, §11). Colours are
// read from tokens.css at runtime: the 3D scene never carries its own palette.
import {
    CanvasTexture,
    Color,
    DoubleSide,
    LinearFilter,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    RepeatWrapping,
    SRGBColorSpace,
} from 'three';
import { monogram, wordmarkFragrance } from '@/components/brand/logo-paths';

export type BottleGender = 'men' | 'women';
export type GlassTier = 'high' | 'low';

/** Ombré positions measured per bottle (fraction of body height from the top). */
export const ombreStops: Record<
    BottleGender,
    { start: number; mid: number; end: number }
> = {
    men: { start: 0.56, mid: 0.68, end: 0.82 },
    women: { start: 0.69, mid: 0.78, end: 0.9 },
};

export function cssVar(name: string): string {
    return getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
}

/** A token as a three.js colour (sRGB string → linear working space). */
export function tokenColor(name: string): Color {
    return new Color(cssVar(name));
}

/** sRGB mix of two #rrggbb tokens (canvas gradients do not accept color-mix()). */
function mixHex(a: string, b: string, amountOfA: number): string {
    const ca = new Color(a);
    const cb = new Color(b);

    return `#${cb.lerp(ca, amountOfA).getHexString()}`;
}

function canvas(width: number, height: number) {
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    const ctx = el.getContext('2d');
    if (!ctx) {
        throw new Error('2D canvas unavailable');
    }

    return { el, ctx };
}

function texture(el: HTMLCanvasElement, srgb = true): CanvasTexture {
    const tex = new CanvasTexture(el);
    if (srgb) {
        tex.colorSpace = SRGBColorSpace;
    }
    tex.anisotropy = 4;

    return tex;
}

/**
 * The ombré as a vertical map: deep colour at the top, clear below.
 * Transmission glass multiplies the light passing through by this colour
 * (white = untinted); alpha glass also reads its alpha channel.
 */
export function ombreTexture(
    gender: BottleGender,
    /** 'emit': the tint as light, fading to black (no glow) where the glass is clear */
    use: 'tint' | 'emit' = 'tint',
): CanvasTexture {
    const { el, ctx } = canvas(4, 512);
    // 950 at the top, the field colour (900) through the body, a lighter 600 veil through
    // the fade, then clear (tuned against the photos: 800 read pink/royal when emitted)
    const deep = cssVar(
        gender === 'men' ? '--navy-950' : '--bottle-glass-women-deep',
    );
    const body = cssVar(
        gender === 'men' ? '--bottle-glass-men' : '--bottle-glass-women',
    );
    const veil = cssVar(gender === 'men' ? '--navy-600' : '--wine-600');
    const clear = use === 'emit' ? cssVar('--ink-900') : cssVar('--ivory-50');
    const measured = ombreStops[gender];
    // widened by 0.05 each side: rendered, the measured span read as a dip-dyed band (critic r1)
    const s = {
        start: measured.start - 0.05,
        mid: measured.mid,
        end: Math.min(0.97, measured.end + 0.05),
    };
    const g = ctx.createLinearGradient(0, 0, 0, el.height);
    g.addColorStop(0, deep);
    g.addColorStop(0.3, body);
    g.addColorStop(s.start, body);
    g.addColorStop(s.mid, mixHex(veil, clear, 0.6));
    g.addColorStop(s.end, clear);
    g.addColorStop(1, clear);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, el.width, el.height);
    // alpha for the cheaper glass: the tinted part is dense, the clear part barely there
    const data = ctx.getImageData(0, 0, el.width, el.height);
    for (let y = 0; y < el.height; y++) {
        const f = y / (el.height - 1);
        const lin = Math.min(1, Math.max(0, (f - s.start) / (s.end - s.start)));
        const t = lin * lin * (3 - 2 * lin); // smoothstep: a soft start and a long tail
        const alpha = 0.88 - 0.8 * t;
        for (let x = 0; x < el.width; x++) {
            data.data[(y * el.width + x) * 4 + 3] = Math.round(alpha * 255);
        }
    }
    ctx.putImageData(data, 0, 0);
    const tex = texture(el);
    tex.magFilter = LinearFilter;

    return tex;
}

/** Print on the front face: monogram + AMORIS ·FRAGRANCE· + EAU DE PARFUM / 50 ml 1.7 FL.OZ. (§1b positions). */
export async function labelTexture(scale = 1): Promise<CanvasTexture> {
    // the size line is set in Josefin Sans: wait for it, or the texture bakes a fallback font
    await document.fonts.load('400 40px "Josefin Sans"');
    const W = 1024 * scale;
    const H = 2048 * scale;
    const { el, ctx } = canvas(W, H);
    ctx.fillStyle = cssVar('--ivory-50');

    const drawPath = (
        d: string,
        viewBox: string,
        width: number,
        top: number,
    ) => {
        const [, , vw, vh] = viewBox.split(' ').map(Number);
        const k = width / vw;
        ctx.save();
        ctx.translate((W - width) / 2, top);
        ctx.scale(k, k);
        ctx.fill(new Path2D(d));
        ctx.restore();

        return vh * k;
    };
    drawPath(monogram.d, monogram.viewBox, 0.3 * W, 0.115 * H);
    drawPath(wordmarkFragrance.d, wordmarkFragrance.viewBox, 0.56 * W, 0.3 * H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const caps = 0.024 * H;
    ctx.font = `400 ${caps}px "Josefin Sans"`;
    ctx.letterSpacing = `${caps * 0.08}px`; // design-ok: latin-only print
    // P04 (critic r3 §3.4): the lower print sits on the clear glass (≈ 1.2 : 1 against the lit
    // floor). A soft ink halo under it (printMaterial emits through the map, so the halo stays
    // dark) lifts it to the photo's legibility; the strokes themselves are unchanged.
    const lower = () => {
        ctx.fillText('EAU DE PARFUM', W / 2, 0.8 * H);
        ctx.fillText('50 ml    1.7 FL.OZ.', W / 2, 0.84 * H);
    };
    ctx.save();
    ctx.shadowColor = `${cssVar('--ink-900')}b3`; // 70 % alpha (hex token)
    ctx.shadowBlur = 0.014 * H;
    lower();
    ctx.restore();
    lower();

    return texture(el);
}

/** Charcoal wood grain for the men's cap: horizontal streaks, seeded so every render matches. */
export function woodTexture(): CanvasTexture {
    const { el, ctx } = canvas(512, 256);
    ctx.fillStyle = cssVar('--bottle-cap-men');
    ctx.fillRect(0, 0, el.width, el.height);
    let seed = 7;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;

        return (seed - 1) / 2147483646;
    };
    ctx.strokeStyle = cssVar('--bottle-grain');
    ctx.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
        const y = rand() * el.height;
        const x = rand() * el.width;
        const len = 8 + rand() * 46;
        ctx.globalAlpha = 0.25 + rand() * 0.6;
        ctx.lineWidth = 0.8 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 2, x + len, y);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const tex = texture(el);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;

    return tex;
}

export function glassMaterial(
    gender: BottleGender,
    tier: GlassTier,
    map: CanvasTexture,
    emission: CanvasTexture,
): MeshPhysicalMaterial {
    const common = {
        map,
        roughness: 0.04,
        metalness: 0,
        ior: 1.5,
        clearcoat: 0.6,
        clearcoatRoughness: 0.04,
        // reflections stay on the edges and the strip lights; the face keeps its tint
        envMapIntensity: 0.7,
    };
    if (tier === 'high') {
        // transmission refracts the backdrop; the tint is both multiplied (map) and
        // partly emitted, so it stays readable over the dark top of the field
        // (multiplied alone it went near-black and no longer matched the stills)
        return new MeshPhysicalMaterial({
            ...common,
            transmission: 1,
            thickness: 0.45,
            emissive: new Color(1, 1, 1),
            emissiveMap: emission,
            emissiveIntensity: 0.55,
        });
    }

    // Cheaper glass: the tint is emitted (exact token colours, not lit by the dark room)
    // and the map only carries the alpha; reflections come from the clearcoat/specular.
    return new MeshPhysicalMaterial({
        ...common,
        color: new Color(0, 0, 0),
        emissive: new Color(1, 1, 1),
        emissiveMap: map,
        emissiveIntensity: 1,
        transparent: true,
        depthWrite: false,
        side: DoubleSide, // back faces give the glass its thickness
    });
}

export function collarMaterial(): MeshPhysicalMaterial {
    return new MeshPhysicalMaterial({
        color: tokenColor('--bottle-gold'),
        metalness: 1,
        roughness: 0.1,
        clearcoat: 0.8,
        envMapIntensity: 2.8,
        // the cylinder's front mirrors the dark room: a warm emissive floor keeps it gold, not bronze
        emissive: tokenColor('--bottle-gold'),
        emissiveIntensity: 0.32,
    });
}

export function capMaterial(gender: BottleGender): MeshPhysicalMaterial {
    if (gender === 'men') {
        const wood = woodTexture();

        // a diffuse cap lit by a dark studio reads black: the grain is partly emitted so the
        // charcoal + lighter grain of the photo survive (critic r1)
        return new MeshPhysicalMaterial({
            map: wood,
            bumpMap: wood,
            bumpScale: 1.2,
            roughness: 0.58,
            metalness: 0,
            envMapIntensity: 0.9,
            emissive: new Color(1, 1, 1),
            emissiveMap: wood,
            emissiveIntensity: 0.42,
        });
    }

    return new MeshPhysicalMaterial({
        color: tokenColor('--bottle-cap-women'),
        roughness: 0.7,
        metalness: 0,
        envMapIntensity: 0.5,
        emissive: tokenColor('--ink-600'),
        emissiveIntensity: 0.35,
    });
}

/** Women: gold print (reflects the environment); men: white/silver (LOGO-QUESTIONS #17). */
export function printMaterial(
    gender: BottleGender,
    map: CanvasTexture,
): MeshStandardMaterial {
    return new MeshStandardMaterial({
        map,
        // the print glows only where it is printed (the lower lines' ink halo stays dark)
        emissiveMap: map,
        transparent: true,
        depthWrite: false,
        color: tokenColor(
            gender === 'women' ? '--foil-highlight' : '--ivory-50',
        ),
        // emission keeps the print bright on the deep tint, like the photos (critic r1: it read khaki)
        emissive: tokenColor(gender === 'women' ? '--foil-300' : '--ivory-100'),
        emissiveIntensity: gender === 'women' ? 0.7 : 0.6,
        metalness: gender === 'women' ? 0.6 : 0,
        roughness: gender === 'women' ? 0.28 : 0.4,
        envMapIntensity: 1.4,
        polygonOffset: true,
        polygonOffsetFactor: -2,
    });
}
