// P01d round 4 — lab switches for the phone measurement (no USB: the phone joins over
// Wi-Fi and reports through the dev telemetry route). Both hold for the session, so
// Inertia visits and the benchmark's reloads keep them.
//   ?debug=1          HUD + telemetry (?debug=0 turns it off)
//   ?perf=all|none|a,b,-c   performance techniques, measured one by one (P01D-GATE §3b)

// Lab only: parses the switches; the scene reads them through ../config (configureNight).
import { NIGHT_TECHNIQUES } from '../config';
import type { NightTechnique } from '../config';

/** Every technique that can be switched for an A/B run. `all` = the shipped default.
 *  pdb: no preserveDrawingBuffer · dpr: DPR cap + adaptive DPR · cap: 30/60 fps frame cap ·
 *  warm: shader warm-up behind the poster · half: phone textures ≤ 1024 */
export const PERF_TECHNIQUES = NIGHT_TECHNIQUES;

export type PerfTechnique = NightTechnique;

const PERF_KEY = 'amoris.night.perf';
const DEBUG_KEY = 'amoris.night.debug';

function query(): URLSearchParams {
    return new URLSearchParams(
        typeof location === 'undefined' ? '' : location.search,
    );
}

function remember(key: string, value: string | null): string | null {
    try {
        if (value !== null) {
            sessionStorage.setItem(key, value);
        }

        return value ?? sessionStorage.getItem(key);
    } catch {
        return value;
    }
}

export function parsePerf(raw: string | null): Set<PerfTechnique> {
    const all = new Set<PerfTechnique>(PERF_TECHNIQUES);
    if (raw === null || raw === '' || raw === 'all') {
        return all;
    }
    if (raw === 'none') {
        return new Set();
    }
    const parts = raw.split(',');
    // "-x" entries remove from all; plain entries build the set from nothing
    const subtractive = parts.every((p) => p.startsWith('-'));
    const set = subtractive ? all : new Set<PerfTechnique>();
    for (const p of parts) {
        const name = p.replace(/^-/, '') as PerfTechnique;
        if (!(PERF_TECHNIQUES as readonly string[]).includes(name)) {
            continue;
        }
        if (p.startsWith('-')) {
            set.delete(name);
        } else {
            set.add(name);
        }
    }

    return set;
}

let cached: { perf: Set<PerfTechnique>; label: string; debug: boolean } | null =
    null;

/** read once per page load (a benchmark reload re-reads them) */
export function perfConfig(): {
    perf: Set<PerfTechnique>;
    label: string;
    debug: boolean;
} {
    if (cached) {
        return cached;
    }
    if (typeof window === 'undefined') {
        return { perf: parsePerf(null), label: 'all', debug: false };
    }
    const q = query();
    const raw = remember(PERF_KEY, q.get('perf'));
    const debugRaw = remember(DEBUG_KEY, q.get('debug'));
    cached = {
        perf: parsePerf(raw),
        label: raw ?? 'all',
        debug: debugRaw === '1',
    };

    return cached;
}
