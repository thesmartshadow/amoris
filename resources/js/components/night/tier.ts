// Where the night starts (owner decision, 2026-11-16 — "3D first, measure live"). LOW only for
// hard reasons known up front: no WebGL2 or Save-Data (reduced motion and the owner's 3D switch
// are decided by the motion gate before this runs). Otherwise phones start at MID and desktops
// at HIGH; detect-gpu may only lower the STARTING rung (a weak GPU starts one or two rungs
// down), never pick LOW on its own. The canvas then measures real frame times and steps down
// (quality.ts). A forced ?tier= (lab / local debug only) pins a rung: no live stepping.
import { isPhone } from './config';
import { MID_START, PINNED } from './quality';

export type NightStart =
    | { kind: 'live'; level: number; pinned: boolean; reason: string }
    | { kind: 'low'; reason: string };

export async function detectNightStart(
    forced: string | null,
): Promise<NightStart> {
    if (forced === 'low') {
        return { kind: 'low', reason: 'forced' };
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
    if (saveData) {
        return { kind: 'low', reason: 'save-data' };
    }
    const phone = isPhone();
    try {
        const { getGPUTier } = await import('detect-gpu');
        const gpu = await getGPUTier({ benchmarksURL: '/detect-gpu' });
        if (phone || gpu.isMobile) {
            // MID; an unknown or weak phone GPU starts one rung cheaper (never LOW)
            return {
                kind: 'live',
                level: gpu.tier >= 2 ? MID_START : MID_START + 1,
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
