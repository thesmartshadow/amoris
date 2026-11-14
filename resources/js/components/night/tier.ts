// Night tiers (DESIGN §10): HIGH = strong desktop GPU, MID = good phones and weaker
// iGPUs, LOW = no canvas. detect-gpu reads its benchmarks from /detect-gpu (self-hosted,
// no third-party request). `?tier=` forces a tier in the lab.
import type { NightTier } from './store';

export async function detectNightTier(
    forced: string | null,
): Promise<NightTier> {
    if (forced === 'high' || forced === 'mid' || forced === 'low') {
        return forced;
    }
    const probe = document.createElement('canvas').getContext('webgl2');
    const saveData =
        (navigator as Navigator & { connection?: { saveData?: boolean } })
            .connection?.saveData === true;
    if (!probe || saveData) {
        return 'low';
    }
    try {
        const { getGPUTier } = await import('detect-gpu');
        const gpu = await getGPUTier({ benchmarksURL: '/detect-gpu' });
        if (gpu.tier >= 3 && !gpu.isMobile) {
            return 'high';
        }
        if (gpu.tier >= 2) {
            return 'mid';
        }

        return 'low';
    } catch {
        return navigator.hardwareConcurrency >= 8 ? 'mid' : 'low';
    }
}
