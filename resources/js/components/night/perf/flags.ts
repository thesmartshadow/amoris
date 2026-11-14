// P01d round 4 — lab switches for the phone measurement (no USB: the phone joins over
// Wi-Fi and reports through the dev telemetry route). Both hold for the session, so
// Inertia visits and the benchmark's reloads keep them.
//   ?debug=1          HUD + telemetry (?debug=0 turns it off)
//   ?perf=all|none|a,b,-c   performance techniques, measured one by one (P01D-GATE §3b)

/** Every technique that can be switched for an A/B run. `all` = the shipped default. */
export const PERF_TECHNIQUES = [
    /** no preserveDrawingBuffer (only the capture script needs it) */
    'pdb',
    /** DPR cap 1.5 on phones + PerformanceMonitor-driven adaptive DPR */
    'dpr',
    /** 30 fps when nothing is touched, 60 during touch/scroll; paused when hidden/off-screen */
    'cap',
    /** shader/scene warm-up behind the SSR poster (compileAsync before the first frame) */
    'warm',
    /** phones: transmission/reflector at half resolution, textures ≤ 1024 */
    'half',
] as const;

export type PerfTechnique = (typeof PERF_TECHNIQUES)[number];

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

export function perfOn(technique: PerfTechnique): boolean {
    return perfConfig().perf.has(technique);
}

export function isPhone(): boolean {
    return (
        typeof window !== 'undefined' &&
        matchMedia('(pointer: coarse)').matches &&
        Math.min(screen.width, screen.height) < 768
    );
}
