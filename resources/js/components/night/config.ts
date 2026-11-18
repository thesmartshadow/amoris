// Night scene options. The storefront runs the shipped defaults; only the design lab
// (pages/design-lab/night.tsx, local-only) calls configureNight() with its measurement
// switches (?perf=, ?debug=, ?capture=) and its inspection hooks. Nothing here reads the
// URL or writes window globals, so none of the lab's tooling reaches the store bundle.
import { afterFrame, nextTask } from '@/lib/yield';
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
    /** one startup step and how long its task took (phone telemetry) */
    time?: (name: string, ms: number) => void;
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

/** Time one startup step for the lab's telemetry (a no-op on the store: no lab hooks). */
export function timed<T>(name: string, run: () => T): T {
    const hook = current.lab?.time;
    if (!hook) {
        return run();
    }
    const start = performance.now();
    const result = run();
    hook(name, performance.now() - start);

    return result;
}

/** Report a step measured elsewhere (async work: the caller measured it). */
export function reportTime(name: string, ms: number): void {
    current.lab?.time?.(name, ms);
}

/** P08: start-up work packed into each frame's free time — never more than this per frame */
const SLOT_BUDGET_MS = 10;
let slotStart = Number.NEGATIVE_INFINITY;

/**
 * The next piece of start-up work (P08 — was an idle callback: a page animating every frame
 * rarely has idle periods, so the start-up mostly waited). Short jobs share a frame: while less
 * than SLOT_BUDGET_MS of the frame is used, the next job runs in the next task (input and
 * rendering still get in between); past it, the work waits for the next frame. A job longer than
 * the budget has a frame to itself. Hidden pages: task by task.
 */
export async function nextSlot(): Promise<void> {
    if (performance.now() - slotStart < SLOT_BUDGET_MS) {
        await nextTask();
        if (performance.now() - slotStart < SLOT_BUDGET_MS) {
            return;
        }
    }
    await afterFrame();
    slotStart = performance.now();
}

let chain: Promise<void> = Promise.resolve();

/**
 * Startup work that must not share a task: jobs run one after another, each in a task of its
 * own inside a frame's budget (nextSlot), each timed for the telemetry. Returns when the job has run (or was cancelled:
 * `alive()` false skips it).
 */
export function enqueueSlot(
    name: string,
    job: () => void,
    alive: () => boolean = () => true,
): Promise<void> {
    const run = chain.then(async () => {
        await nextSlot();
        if (alive()) {
            timed(name, job);
        }
    });
    chain = run.catch(() => undefined);

    return run;
}
