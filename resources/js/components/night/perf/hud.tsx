// P01d round 4 — the ?debug=1 HUD (lab only, readable on a phone held in the hand):
// tier, DPR, GPU, fps and frame ms of RENDERED frames, JS ms per frame, long tasks, heap,
// and the benchmark buttons. Client-only: mounted after hydration by night.tsx.
import { useEffect, useState } from 'react';
import { clearBench, readBench, resumeBench, startBench } from './bench';
import type { BenchMode, BenchState } from './bench';
import { perfConfig } from './flags';
import { monitor } from './monitor';
import type { Stats } from './monitor';
import { startTelemetry } from './telemetry';

const SCENES = ['intro', 'seam', 'story', 'cards', 'pour', 'back'];

function Row({ k, v }: { k: string; v: string }) {
    return (
        <div className="flex justify-between gap-3">
            <span className="text-ivory-50/60">{k}</span>
            <span>{v}</span>
        </div>
    );
}

function Results({ state }: { state: BenchState }) {
    return (
        <table className="mt-2 w-full border-collapse text-[10px]">
            <thead>
                <tr className="text-ivory-50/60">
                    <th className="text-start font-normal">run</th>
                    {SCENES.map((s) => (
                        <th key={s} className="text-end font-normal">
                            {s}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {state.results.map((r, i) => (
                    <tr key={i}>
                        <td className="pe-1">{r.config}</td>
                        {SCENES.map((name) => {
                            const s = r.scenes.find((x) => x.name === name);

                            return (
                                <td key={name} className="text-end">
                                    {!s
                                        ? '–'
                                        : s.frames === 0
                                          ? // no canvas frames in this scene: nothing to rate
                                            'n/a'
                                          : `${Math.round(s.fps)}/${s.long_tasks}`}
                                </td>
                            );
                        })}
                    </tr>
                ))}
                {state.results.length >= 3 && (
                    // ×3 thermal: run 3 against run 1 (fps change per scene)
                    <tr className="border-t border-line-on-field text-foil-300">
                        <td className="pe-1">3−1</td>
                        {SCENES.map((name) => {
                            const a = state.results[0].scenes.find(
                                (x) => x.name === name,
                            );
                            const b = state.results[2].scenes.find(
                                (x) => x.name === name,
                            );

                            return (
                                <td key={name} className="text-end">
                                    {a && b && a.frames > 0 && b.frames > 0
                                        ? `${b.fps - a.fps >= 0 ? '+' : ''}${Math.round(b.fps - a.fps)}`
                                        : 'n/a'}
                                </td>
                            );
                        })}
                    </tr>
                )}
            </tbody>
        </table>
    );
}

export function PerfHud() {
    const [open, setOpen] = useState(true);
    const [live, setLive] = useState<Stats | null>(null);
    const [bench, setBench] = useState<BenchState | null>(() => readBench());
    const config = perfConfig();

    useEffect(() => {
        startTelemetry();
        const id = window.setInterval(() => setLive(monitor.peek()), 500);
        void resumeBench((s) => setBench({ ...s }));

        return () => window.clearInterval(id);
    }, []);

    const run = (mode: BenchMode) => startBench(mode, config.label);
    const running = bench !== null && !bench.done;

    return (
        <div
            data-perf-hud=""
            // a dev readout of numbers: always LTR, whatever the page's direction
            dir="ltr"
            lang="en"
            role="complementary"
            aria-label="debug HUD"
            className="fixed start-2 top-[max(0.5rem,env(safe-area-inset-top))] z-[60] max-w-[min(22rem,calc(100vw-1rem))] border border-foil-500 bg-navy-950 p-2 font-label text-[11px] leading-[1.35] text-ivory-50 tabular-nums"
        >
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="flex min-h-11 w-full items-center justify-between gap-3 text-start"
            >
                <span>
                    {live ? `${Math.round(live.fps)} fps` : '…'} ·{' '}
                    {monitor.tier} L{monitor.quality.level ?? '?'} · p95{' '}
                    {live?.p95 ?? 0} ms
                </span>
                <span className="text-ivory-50/60">{open ? '–' : '+'}</span>
            </button>
            {open && (
                <div>
                    <Row
                        k="tier · perf"
                        v={`${monitor.tier} · ${config.label}`}
                    />
                    <Row
                        k="slowest startup step"
                        v={(() => {
                            const top = [...monitor.startup].sort(
                                (a, b) => b.ms - a.ms,
                            )[0];

                            return top
                                ? `${Math.round(top.ms)} ms ${top.name}`
                                : '…';
                        })()}
                    />
                    <Row
                        k="quality start → now"
                        v={`L${monitor.quality.start ?? '?'} → L${monitor.quality.level ?? '?'}${monitor.quality.pinned ? ' (pinned)' : ''} · ${monitor.quality.steps.length} steps · ${monitor.quality.reason}`}
                    />
                    <Row
                        k="DPR canvas / device"
                        v={`${monitor.dpr.toFixed(2)} / ${window.devicePixelRatio.toFixed(2)}`}
                    />
                    <Row k="GPU" v={monitor.gpu.slice(0, 38)} />
                    <Row k="display" v={`${Math.round(monitor.hz)} Hz`} />
                    <Row
                        k="frame p50 / p95 / max"
                        v={`${live?.p50 ?? 0} / ${live?.p95 ?? 0} / ${live?.max ?? 0}`}
                    />
                    <Row
                        k="JS/frame p50 / p95"
                        v={`${live?.js_p50 ?? 0} / ${live?.js_p95 ?? 0}`}
                    />
                    <Row
                        k="frames (5 s window)"
                        v={String(live?.frames ?? 0)}
                    />
                    <Row
                        k="long tasks · max"
                        v={`${live?.long_tasks ?? 0} · ${live?.long_max ?? 0} ms`}
                    />
                    <Row
                        k="startup: ready · longest"
                        v={`${monitor.readyAt === null ? '–' : Math.round(monitor.readyAt)} ms · ${Math.round(monitor.startupLong)} ms`}
                    />
                    <Row
                        k="JS heap"
                        v={(() => {
                            const mem = (
                                performance as Performance & {
                                    memory?: { usedJSHeapSize: number };
                                }
                            ).memory;

                            return mem
                                ? `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB`
                                : 'n/a';
                        })()}
                    />
                    {running ? (
                        <p className="mt-2 text-foil-300">
                            benchmark {bench.index + 1}/{bench.queue.length} (
                            {bench.queue[bench.index]}) — do not touch the
                            screen
                        </p>
                    ) : (
                        <div className="mt-2 grid grid-cols-2 gap-1">
                            {(
                                [
                                    ['once', 'run benchmark'],
                                    ['x3', '×3 thermal'],
                                    ['ab', 'A/B suite'],
                                    ['rungs', 'rungs L3/L4 ×3'],
                                ] as const
                            ).map(([mode, label]) => (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => run(mode)}
                                    className="min-h-11 border border-line-on-field px-1"
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}
                    {bench && bench.results.length > 0 && (
                        <>
                            <p className="mt-2 text-ivory-50/60">
                                fps / long tasks per scene
                                {bench.done ? ' — done, sent' : ''}
                            </p>
                            <Results state={bench} />
                            {bench.done && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        clearBench();
                                        setBench(null);
                                    }}
                                    className="mt-1 min-h-11 w-full border border-line-on-field"
                                >
                                    clear results
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
