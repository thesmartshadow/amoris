// Where the night starts (owner decision, 2026-11-16 — "3D first, measure live"). LOW only for
// hard reasons known up front: no WebGL2, a software (CPU-only) WebGL renderer, or Save-Data
// (reduced motion and the owner's 3D switch are decided by the motion gate before this runs). Otherwise phones start at MID and desktops
// at HIGH; detect-gpu may only lower the STARTING rung (a weak GPU starts one or two rungs
// down), never pick LOW on its own. The canvas then measures real frame times and steps down
// (quality.ts). A forced ?tier= (lab / local debug only) pins a rung: no live stepping.
import { isPhone } from './config';
import { FLOOR, MID_START, PINNED } from './quality';

export type NightStart =
    | { kind: 'live'; level: number; pinned: boolean; reason: string }
    | { kind: 'low'; reason: string };

export async function detectNightStart(
    forced: string | null,
): Promise<NightStart> {
    if (forced === 'low') {
        return { kind: 'low', reason: 'forced' };
    }
    // lab benchmark: `L<n>` pins rung n
    const rung = forced?.match(/^L(\d)$/);
    if (rung) {
        return {
            kind: 'live',
            level: Math.min(Number(rung[1]), FLOOR),
            pinned: true,
            reason: `forced L${rung[1]}`,
        };
    }
    if (forced === 'high' || forced === 'mid') {
        return {
            kind: 'live',
            level: PINNED[forced],
            pinned: true,
            reason: 'forced',
        };
    }
    const probe = document.createElement('canvas').getContext('webgl2');
    const saveData =
        (navigator as Navigator & { connection?: { saveData?: boolean } })
            .connection?.saveData === true;
    if (!probe) {
        return { kind: 'low', reason: 'no-webgl2' };
    }
    // P10a-QA: a CPU-only WebGL renderer (no usable GPU: a blocklisted driver, a VM, a machine
    // without drivers) runs the scene's shader compiles and frames on the main thread — 3.8–5 s
    // long tasks on 2 cores, the page frozen (taps ignored, hydration late). It is no GPU at all.
    if (isSoftwareRenderer(probe)) {
        probe.getExtension('WEBGL_lose_context')?.loseContext();

        return { kind: 'low', reason: 'software-gl' };
    }
    if (saveData) {
        probe.getExtension('WEBGL_lose_context')?.loseContext();

        return { kind: 'low', reason: 'save-data' };
    }
    const phone = isPhone();
    try {
        const { getGPUTier } = await import('detect-gpu');
        // P08: detect-gpu reads the renderer from the probe instead of building a context of
        // its own (one GPU-process round trip less); the probe is released right after
        const gpu = await getGPUTier({
            benchmarksURL: '/detect-gpu',
            glContext: probe,
        }).finally(() =>
            probe.getExtension('WEBGL_lose_context')?.loseContext(),
        );
        if (phone || gpu.isMobile) {
            // MID (owner, phone telemetry 2026-11-16: the Mali-G615 — detect-gpu tier 1 — held
            // 60 fps one rung lower, so tier ≥ 1 starts at MID's top); only a blocklisted GPU
            // (tier 0) starts one rung cheaper. Never LOW.
            return {
                kind: 'live',
                level: gpu.tier >= 1 ? MID_START : MID_START + 1,
                pinned: false,
                reason: `phone gpu-tier ${gpu.tier}`,
            };
        }
        return {
            kind: 'live',
            level: gpu.tier >= 3 ? 0 : gpu.tier === 2 ? 2 : MID_START,
            pinned: false,
            reason: `desktop gpu-tier ${gpu.tier}`,
        };
    } catch {
        return {
            kind: 'live',
            level: phone ? MID_START : 2,
            pinned: false,
            reason: 'gpu-unknown',
        };
    }
}

/** Known CPU-only WebGL implementations — never a GPU's name (no bare "software"). */
const SOFTWARE_RENDERERS =
    /swiftshader|llvmpipe|softpipe|microsoft basic render/i;

export function isSoftwareRenderer(gl: WebGL2RenderingContext): boolean {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
        gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ??
            '',
    );

    return SOFTWARE_RENDERERS.test(renderer);
}
