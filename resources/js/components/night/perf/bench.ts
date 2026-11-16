// P01d round 4 — the scripted benchmark journey (lab only, from the ?debug=1 HUD):
// intro → seam drag both ways → scroll story → S4 cards → pour to a collection → back.
// Each run reloads the page with its ?perf= config (film replayed); the queue lives in
// sessionStorage so runs survive the reloads and the Inertia visits.
//   once: 1 run of the current config
//   x3:   3 runs back-to-back of the shipped config (thermal check)
//   ab:   every technique left out once, interleaved with the full set and the baseline
import { PERF_TECHNIQUES } from './flags';
import { monitor } from './monitor';
import type { SceneStats } from './monitor';
import { sendBench } from './telemetry';

export type BenchMode = 'once' | 'x3' | 'ab' | 'rungs';

export type BenchRun = { config: string; scenes: SceneStats[] };

export type BenchState = {
    id: string;
    mode: BenchMode;
    queue: string[];
    index: number;
    results: BenchRun[];
    done: boolean;
};

const KEY = 'amoris.night.bench';

export function readBench(): BenchState | null {
    try {
        const raw = sessionStorage.getItem(KEY);

        return raw ? (JSON.parse(raw) as BenchState) : null;
    } catch {
        return null;
    }
}

function write(state: BenchState | null): void {
    try {
        if (state) {
            sessionStorage.setItem(KEY, JSON.stringify(state));
        } else {
            sessionStorage.removeItem(KEY);
        }
    } catch {
        // storage blocked: the benchmark cannot survive a reload
    }
}

function locale(): string {
    return location.pathname.split('/')[1] || 'ar';
}

/** a queue entry: a ?perf= config, or `L<n>` = the shipped config pinned at rung n */
function load(config: string): void {
    // P04: tier=auto — the benchmark measures the live quality (start rung + its steps), never
    // a rung pinned earlier in the session; `rungs` pins each rung in turn
    const rung = /^L\d$/.test(config) ? config : 'auto';
    const perf = rung === 'auto' ? config : 'all';
    location.href = `/${locale()}/design-lab/night?debug=1&film=1&tier=${rung}&perf=${encodeURIComponent(perf)}`;
}

export function startBench(mode: BenchMode, current: string): void {
    const queue =
        mode === 'once'
            ? [current]
            : mode === 'x3'
              ? ['all', 'all', 'all']
              : mode === 'rungs'
                ? // P04: which rung holds the targets on this device, 3 runs each (L2 = HIGH
                  // glass; on the phone L3 already missed the pour, so L3 against L4)
                  ['L3', 'L3', 'L3', 'L4', 'L4', 'L4']
                : [
                      'none',
                      'all',
                      ...PERF_TECHNIQUES.map((t) => `-${t}`),
                      // the full set again at the end: thermal drift shows as all₁ ≠ all₂
                      'all',
                  ];
    const state: BenchState = {
        id: Math.random().toString(36).slice(2, 10),
        mode,
        queue,
        index: 0,
        results: [],
        done: false,
    };
    write(state);
    load(queue[0]);
}

export function clearBench(): void {
    write(null);
}

const wait = (ms: number) =>
    new Promise<void>((resolve) => window.setTimeout(resolve, ms));

async function until(test: () => boolean, timeout: number): Promise<void> {
    const end = performance.now() + timeout;
    while (!test() && performance.now() < end) {
        await wait(50);
    }
}

/** drive a value over time on rAF (pointer sweeps, scrolling) */
function animate(ms: number, step: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
        const start = performance.now();
        const frame = () => {
            const t = Math.min(1, (performance.now() - start) / ms);
            step(t);
            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                resolve();
            }
        };
        requestAnimationFrame(frame);
    });
}

/** a tap: pointerdown/up then the click, as a finger sends them */
function tap(el: HTMLElement | null): void {
    if (!el) {
        return;
    }
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    pointer(el, 'pointerdown', x, y, true);
    pointer(el, 'pointerup', x, y, false);
    el.click();
}

function pointer(
    target: Element,
    type: string,
    x: number,
    y: number,
    down: boolean,
): void {
    target.dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            pointerId: 7,
            pointerType: matchMedia('(pointer: coarse)').matches
                ? 'touch'
                : 'mouse',
            isPrimary: true,
            buttons: down ? 1 : 0,
        }),
    );
}

async function scene(name: string, body: () => Promise<void>): Promise<void> {
    monitor.beginScene(name);
    await body();
}

/** the journey; returns the per-scene stats */
async function journey(): Promise<SceneStats[]> {
    const scenes: SceneStats[] = [];
    const end = () => {
        const s = monitor.endScene();
        if (s) {
            scenes.push(s);
        }
    };
    const store = () => window.__nightStore;

    await scene('intro', async () => {
        await until(() => store()?.phase === 'worlds', 14000);
        await wait(800);
    });
    end();

    await scene('seam', async () => {
        // P04: the hero is [data-scene=hero] (its aria-label became aria-labelledby — the
        // seam step found nothing and returned at once: 0 ms, 0 frames)
        const hero = document.querySelector('[data-scene="hero"]');
        if (!hero) {
            return;
        }
        const w = window.innerWidth;
        const h = window.innerHeight;
        const y = h * 0.55;
        pointer(hero, 'pointerdown', w * 0.5, y, true);
        // both ways, twice: centre → start edge → end edge → centre
        await animate(9000, (t) => {
            const x = 0.5 + 0.38 * Math.sin(t * Math.PI * 4);
            pointer(hero, 'pointermove', w * x, y, true);
        });
        pointer(hero, 'pointerup', w * 0.5, y, false);
        pointer(hero, 'pointerleave', w * 0.5, y, false);
        await wait(1000);
    });
    end();

    await scene('story', async () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        await animate(16000, (t) => window.scrollTo(0, max * t));
        await wait(800);
    });
    end();

    await scene('cards', async () => {
        for (const g of ['men', 'women']) {
            // P04: the S4 Collection's own cards (the bestsellers rail's cards come first in
            // the DOM and are DOM-only), the visible list (phones: the band; wide: the plinths)
            const li =
                [
                    ...document.querySelectorAll<HTMLElement>(
                        `[data-scene="s4"] li:has(> article[data-gender="${g}"])`,
                    ),
                ].find((el) => el.getClientRects().length > 0) ?? null;
            if (li) {
                const r = li.getBoundingClientRect();
                // a finger resting on the card: down, a few moves, up (as a real touch sends)
                pointer(li, 'pointerover', r.x + 20, r.y + 20, false);
                pointer(li, 'pointerdown', r.x + 20, r.y + 20, true);
                await animate(1800, (t) =>
                    pointer(
                        li,
                        'pointermove',
                        r.x + 20 + 10 * t,
                        r.y + 20,
                        true,
                    ),
                );
                pointer(li, 'pointerup', r.x + 30, r.y + 20, false);
                pointer(li, 'pointerout', r.x + 30, r.y + 20, false);
            }
        }
        await wait(600);
    });
    end();

    window.scrollTo(0, 0);
    await wait(1500);

    await scene('pour', async () => {
        tap(
            document.querySelector<HTMLAnchorElement>(
                '[data-gender="men"] a[data-night-cue]',
            ),
        );
        await until(
            () =>
                location.pathname.includes('/collection/') &&
                store()?.pour === null,
            8000,
        );
        await wait(1200);
    });
    end();

    await scene('back', async () => {
        tap(document.querySelector<HTMLAnchorElement>('main header a[href]'));
        await until(
            () =>
                !location.pathname.includes('/collection/') &&
                store()?.pour === null,
            8000,
        );
        await wait(1500);
    });
    end();

    return scenes;
}

let running = false;

/** called by the HUD on every load: continues a queued benchmark */
export async function resumeBench(
    onUpdate: (state: BenchState) => void,
): Promise<void> {
    const state = readBench();
    if (!state || state.done || running) {
        return;
    }
    running = true;
    onUpdate(state);
    // the page must have its canvas (or poster) before the clock starts
    await until(
        () =>
            document.querySelector('[data-night-canvas][data-ready]') !==
                null || monitor.tier === 'low',
        15000,
    );
    const scenes = await journey();
    const config = state.queue[state.index];
    state.results.push({ config, scenes });
    sendBench({
        id: state.id,
        run: state.index + 1,
        runs: state.queue.length,
        config,
        scenes,
    });
    state.index += 1;
    state.done = state.index >= state.queue.length;
    write(state);
    onUpdate(state);
    running = false;
    if (!state.done) {
        await wait(1500);
        load(state.queue[state.index]);
    }
}
