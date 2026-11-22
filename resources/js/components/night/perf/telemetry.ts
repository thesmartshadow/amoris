// P01d round 4 — dev-only telemetry: with ?debug=1 the page POSTs a summary every 5 s
// (and on pagehide via sendBeacon) to /__dev/phone-perf, a route that exists only when
// APP_ENV=local. text/plain: sendBeacon cannot send a CSRF header or a JSON content type
// without a preflight; the route decodes and validates the body itself.
import { perfConfig } from './flags';
import { monitor } from './monitor';
import type { SceneStats } from './monitor';

const ENDPOINT = '/__dev/phone-perf';
const EVERY_MS = 5000;

/** one id per tab session (Math.random: crypto.randomUUID needs a secure context) */
const session = (() => {
    if (typeof window === 'undefined') {
        return '';
    }
    try {
        const kept = sessionStorage.getItem('amoris.night.session');
        if (kept) {
            return kept;
        }
        const id = Math.random().toString(36).slice(2, 12);
        sessionStorage.setItem('amoris.night.session', id);

        return id;
    } catch {
        return Math.random().toString(36).slice(2, 12);
    }
})();

export type BenchReport = {
    id: string;
    run: number;
    runs: number;
    config: string;
    scenes: SceneStats[];
};

function base(kind: 'summary' | 'bench' | 'final') {
    return {
        v: 1,
        session,
        kind,
        page: location.pathname.slice(0, 200),
        tier: monitor.tier,
        quality: monitor.quality,
        // P08: the whole start-up in order (up to 100 steps), each with when it ended — the
        // slowest is found by sorting; the gaps between `at`s are the waiting
        startup: monitor.startup.slice(0, 100).map((s) => ({
            name: s.name.slice(0, 60),
            ms: Math.round(s.ms),
            ...(s.at === undefined ? {} : { at: s.at }),
        })),
        perf: perfConfig().label.slice(0, 100),
        dpr: Math.round(monitor.dpr * 100) / 100 || window.devicePixelRatio,
        device_dpr: window.devicePixelRatio,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        gpu: monitor.gpu,
        ua: navigator.userAgent.slice(0, 300),
        t: Math.round(performance.now()),
        ready_ms: monitor.readyAt === null ? null : Math.round(monitor.readyAt),
        startup_long_max: Math.round(monitor.startupLong),
        hidden: document.visibilityState === 'hidden',
    };
}

function send(body: object, beacon = false): void {
    const json = JSON.stringify(body);
    if (beacon && navigator.sendBeacon) {
        navigator.sendBeacon(
            ENDPOINT,
            new Blob([json], { type: 'text/plain' }),
        );

        return;
    }
    void fetch(ENDPOINT, {
        method: 'POST',
        body: json,
        headers: { 'Content-Type': 'text/plain' },
        keepalive: true,
        credentials: 'omit',
    }).catch(() => undefined);
}

export function sendBench(report: BenchReport): void {
    send({
        ...base('bench'),
        window: { ...monitor.peek(), hz: Math.round(monitor.hz) },
        bench: report,
    });
}

let started = false;

export function startTelemetry(): void {
    if (started || typeof window === 'undefined') {
        return;
    }
    started = true;
    monitor.start();
    window.setInterval(() => {
        // a hidden tab draws nothing: say so instead of sending zeros as a result
        send({
            ...base('summary'),
            window: monitor.flush(),
            loaf: monitor.topLoafs(),
        });
    }, EVERY_MS);
    window.addEventListener('pagehide', () =>
        send(
            {
                ...base('final'),
                window: monitor.sessionTotal(),
                loaf: monitor.topLoafs(),
            },
            true,
        ),
    );
}
