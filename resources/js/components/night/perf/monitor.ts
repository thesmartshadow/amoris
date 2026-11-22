// P01d round 4 — the in-page performance monitor behind ?debug=1 (lab only). It counts
// RENDERED canvas frames (the scene calls frameStart/frameEnd around its R3F work) apart
// from rAF ticks: with frameloop="demand" an idle canvas draws nothing, so "fps" alone
// would mislead. JS ms per frame next to the frame interval tells CPU-bound from
// GPU-bound: interval ≫ JS means the GPU (or the compositor) is the limit.
// Long tasks and long-animation-frame attribution (script + invoker) stand in for the
// remote DevTools we cannot use (no USB).

export type Stats = {
    frames: number;
    fps: number;
    p50: number;
    p95: number;
    max: number;
    js_p50: number;
    js_p95: number;
    long_tasks: number;
    long_max: number;
};

export type SceneStats = Stats & {
    name: string;
    ms: number;
    /** P04: the scene's longest animation frame — script and invoker ('' = none > 50 ms) */
    top: string;
};

/** P04: one timed startup step (scene mount stages, env captures, program compiles); P08: `at`
 *  = when it ended (ms since navigation start) */
export type StartupStep = { name: string; ms: number; at?: number };

export type Loaf = {
    dur: number;
    blocking: number;
    script: string;
    invoker: string;
};

type Acc = {
    name: string;
    start: number;
    /** the longest long-animation-frame inside this accumulator */
    top: { dur: number; what: string };
    dts: number[];
    js: number[];
    frames: number;
    long: number[];
};

/** a rendered frame further than this from the previous one starts a new run (demand loop) */
const GAP_MS = 100;

function quantile(sorted: number[], q: number): number {
    if (sorted.length === 0) {
        return 0;
    }

    return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

function round(n: number, digits = 1): number {
    const f = 10 ** digits;

    return Math.round(n * f) / f;
}

function summarise(acc: Acc): Stats {
    const dts = [...acc.dts].sort((a, b) => a - b);
    const js = [...acc.js].sort((a, b) => a - b);
    const sum = acc.dts.reduce((s, d) => s + d, 0);

    return {
        frames: acc.frames,
        // fps while the canvas is rendering continuously (idle stretches excluded)
        fps: sum > 0 ? round((acc.dts.length * 1000) / sum) : 0,
        p50: round(quantile(dts, 0.5)),
        p95: round(quantile(dts, 0.95)),
        max: round(dts.at(-1) ?? 0),
        js_p50: round(quantile(js, 0.5)),
        js_p95: round(quantile(js, 0.95)),
        long_tasks: acc.long.length,
        long_max: round(Math.max(0, ...acc.long)),
    };
}

function newAcc(name: string): Acc {
    return {
        name,
        start: performance.now(),
        top: { dur: 0, what: '' },
        dts: [],
        js: [],
        frames: 0,
        long: [],
    };
}

export type QualityLog = {
    /** the rung the night started on (-1 = LOW) */
    start: number | null;
    /** the rung now (-1 = LOW) */
    level: number | null;
    pinned: boolean;
    reason: string;
    steps: {
        at: number;
        from: number;
        to: number;
        reason: string;
        ratio: number;
    }[];
};

class Monitor {
    tier = 'pending';
    /** P04: timed startup steps, in order */
    startup: StartupStep[] = [];
    /** P04 live quality: start rung, current rung, every step down */
    quality: QualityLog = {
        start: null,
        level: null,
        pinned: false,
        reason: '',
        steps: [],
    };
    dpr = 0;
    gpu = '';
    readyAt: number | null = null;
    /** the longest task before the canvas's first complete frame (startup freeze) */
    startupLong = 0;
    private lastFrame = 0;
    private jsStart = 0;
    private window: Acc = newAcc('window');
    private total: Acc = newAcc('total');
    private scene: Acc | null = null;
    private loafs: Loaf[] = [];
    private ticks = 0;
    private lastTick = 0;
    /** the display's refresh rate, from consecutive rAF ticks */
    hz = 0;
    private started = false;

    start(): void {
        if (this.started || typeof window === 'undefined') {
            return;
        }
        this.started = true;
        this.gpu = readGpu();
        const onLong = (dur: number) => {
            this.window.long.push(dur);
            this.total.long.push(dur);
            this.scene?.long.push(dur);
            if (this.readyAt === null) {
                this.startupLong = Math.max(this.startupLong, dur);
            }
        };
        try {
            new PerformanceObserver((list) => {
                for (const e of list.getEntries()) {
                    onLong(e.duration);
                }
            }).observe({ type: 'longtask', buffered: true });
        } catch {
            // Safari: no longtask entries
        }
        try {
            new PerformanceObserver((list) => {
                for (const e of list.getEntries() as PerformanceEntry[] &
                    {
                        blockingDuration?: number;
                        scripts?: {
                            sourceURL?: string;
                            invoker?: string;
                            duration: number;
                        }[];
                    }[]) {
                    const top = [...(e.scripts ?? [])].sort(
                        (a, b) => b.duration - a.duration,
                    )[0];
                    const what =
                        `${(top?.sourceURL ?? '').replace(location.origin, '').replace(/^.*\//, '')} ${top?.invoker ?? ''}`.slice(
                            0,
                            120,
                        );
                    if (this.scene && e.duration > this.scene.top.dur) {
                        this.scene.top = { dur: round(e.duration), what };
                    }
                    this.loafs.push({
                        dur: round(e.duration),
                        blocking: round(e.blockingDuration ?? 0),
                        script: (top?.sourceURL ?? '')
                            .replace(location.origin, '')
                            .slice(0, 200),
                        invoker: (top?.invoker ?? '').slice(0, 120),
                    });
                }
                this.loafs.sort((a, b) => b.dur - a.dur);
                this.loafs.length = Math.min(this.loafs.length, 10);
            }).observe({ type: 'long-animation-frame', buffered: true });
        } catch {
            // not supported (Firefox, Safari)
        }
        const tick = (t: number) => {
            this.ticks += 1;
            const dt = t - this.lastTick;
            this.lastTick = t;
            if (dt > 3 && dt < 40) {
                const hz = 1000 / dt;
                this.hz = this.hz === 0 ? hz : this.hz + (hz - this.hz) * 0.05;
            }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    /** the scene's first useFrame of a render */
    frameStart(): void {
        this.jsStart = performance.now();
    }

    /** the scene's last useFrame of a render (after the composer drew) */
    frameEnd(): void {
        const now = performance.now();
        const js = now - this.jsStart;
        const dt = this.lastFrame > 0 ? now - this.lastFrame : Infinity;
        this.lastFrame = now;
        for (const acc of [this.window, this.total, this.scene]) {
            if (!acc) {
                continue;
            }
            acc.frames += 1;
            acc.js.push(js);
            if (dt < GAP_MS) {
                acc.dts.push(dt);
            }
        }
    }

    ready(): void {
        this.readyAt ??= performance.now();
    }

    /** the last window's stats, then a new window */
    flush(): Stats & { ticks: number; heap_mb: number | null; hz: number } {
        const s = summarise(this.window);
        const ticks = this.ticks;
        this.ticks = 0;
        this.window = newAcc('window');
        const mem = (
            performance as Performance & {
                memory?: { usedJSHeapSize: number };
            }
        ).memory;

        return {
            ...s,
            ticks,
            heap_mb: mem ? round(mem.usedJSHeapSize / 1048576) : null,
            hz: Math.round(this.hz),
        };
    }

    /** a live view of the current window (HUD), without resetting it */
    peek(): Stats {
        return summarise(this.window);
    }

    sessionTotal(): Stats {
        return summarise(this.total);
    }

    beginScene(name: string): void {
        this.scene = newAcc(name);
    }

    endScene(): SceneStats | null {
        const acc = this.scene;
        this.scene = null;
        if (!acc) {
            return null;
        }
        const ms = performance.now() - acc.start;

        return {
            name: acc.name,
            ms: Math.round(ms),
            ...summarise(acc),
            top:
                acc.top.dur > 50
                    ? `${acc.top.dur}ms ${acc.top.what}`.slice(0, 120)
                    : '',
        };
    }

    topLoafs(): Loaf[] {
        return this.loafs.slice(0, 5);
    }
}

function readGpu(): string {
    try {
        const canvas = document.createElement('canvas');
        const gl =
            canvas.getContext('webgl2') ??
            (canvas.getContext('webgl') as WebGLRenderingContext | null);
        if (!gl) {
            return 'no webgl';
        }
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = String(
            gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        );
        gl.getExtension('WEBGL_lose_context')?.loseContext();

        return renderer.slice(0, 200);
    } catch {
        return 'unknown';
    }
}

export const monitor = new Monitor();
