// Night scene options. The storefront runs the shipped defaults; only the design lab
// (pages/design-lab/night.tsx, local-only) calls configureNight() with its measurement
// switches (?perf=, ?debug=, ?capture=) and its inspection hooks. Nothing here reads the
// URL or writes window globals, so none of the lab's tooling reaches the store bundle.
import type { ComponentType } from 'react';

/** performance techniques (P01D-GATE §R4.3); all on = what ships */
export type NightTechnique = 'pdb' | 'dpr' | 'cap' | 'warm' | 'half';

export const NIGHT_TECHNIQUES: readonly NightTechnique[] = [
    'pdb',
    'dpr',
    'cap',
    'warm',
    'half',
];

export type NightLabHooks = {
    /** rendered inside the canvas (the lab's frame probe for the HUD) */
    Probe?: ComponentType;
    /** the scene has drawn its first complete frame */
    onReady?: () => void;
    /** one more canvas frame was drawn (capture scripts wait on it) */
    onFrame?: (frames: number) => void;
    /** scene + renderer, for the lab's capture scripts */
    expose?: (handles: { scene: unknown; gl: unknown }) => void;
    /** the live quality: where it started and every step down (phone telemetry) */
    onQuality?: (quality: {
        level: number | 'low';
        pinned: boolean;
        reason: string;
        steps: import('./quality').QualityStep[];
        start: boolean;
    }) => void;
    /** the paused film of a frozen frame (?t=), for the capture scripts to seek */
    onFrozenFilm?: (film: {
        seek: (time: number) => void;
        kill: () => void;
    }) => void;
};

export type NightConfig = {
    perf: ReadonlySet<NightTechnique>;
    /** keep the drawing buffer for read-back (lab still/poster capture only) */
    capture: boolean;
    lab: NightLabHooks | null;
};

const shipped: NightConfig = {
    perf: new Set(NIGHT_TECHNIQUES),
    capture: false,
    lab: null,
};

let current: NightConfig = shipped;

export function configureNight(config: Partial<NightConfig>): void {
    current = { ...shipped, ...config };
}

export function nightConfig(): NightConfig {
    return current;
}

export function perfOn(technique: NightTechnique): boolean {
    return current.perf.has(technique);
}

export function isPhone(): boolean {
    return (
        typeof window !== 'undefined' &&
        matchMedia('(pointer: coarse)').matches &&
        Math.min(screen.width, screen.height) < 768
    );
}
