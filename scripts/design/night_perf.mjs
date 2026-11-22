#!/usr/bin/env node
// P08 start-up measurement on the REAL GPU (host headed Google Chrome, like night_capture.mjs):
// cold loads of the store's 3D pages at a phone profile — 390 × 844, DPR 3, touch, 4× CPU
// (CDP), cache off — and per load: 3D ready (the canvas's first complete frame, from
// navigation start), LCP, long tasks (> 50 ms) and the long animation frames with their
// script attribution, TBT-like sum (Σ task − 50 ms) up to ready. Median of RUNS.
//
//   node scripts/design/night_perf.mjs [label] [--runs 5] [--pages /ar,/ar/collections/men] [--cpu 4]
//
// Writes docs/design/perf/p08/<label>.json and prints a table. Host GPU ≠ the owner's Mali
// phone: compare before/after on this machine, then confirm on the phone (telemetry).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = process.env.NIGHT_BASE ?? 'http://localhost:8080';
const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);

    return i >= 0 ? args[i + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'run';
const RUNS = Number(flag('runs', '5'));
const CPU = Number(flag('cpu', '4'));
const PAGES = flag(
    'pages',
    '/ar,/ar/collections/men,/ar/collections/women',
).split(',');

const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);

    return s.length === 0 ? null : s[Math.floor((s.length - 1) / 2)];
};

async function measure(browser, path) {
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'no-preference',
    });
    await context.addInitScript(() => {
        const p = (window.__p08 = { tasks: [], loaf: [], lcp: 0, ready: null });
        new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
                p.tasks.push({
                    start: Math.round(e.startTime),
                    dur: Math.round(e.duration),
                });
            }
        }).observe({ type: 'longtask', buffered: true });
        try {
            new PerformanceObserver((l) => {
                for (const e of l.getEntries()) {
                    const s = [...(e.scripts ?? [])].sort(
                        (a, b) => b.duration - a.duration,
                    )[0];
                    p.loaf.push({
                        start: Math.round(e.startTime),
                        dur: Math.round(e.duration),
                        blocking: Math.round(e.blockingDuration ?? 0),
                        script: s
                            ? `${(s.sourceURL || '').split('/').pop()} ${s.invoker ?? ''} ${Math.round(s.duration)}`
                            : '',
                    });
                }
            }).observe({ type: 'long-animation-frame', buffered: true });
        } catch {
            // no LoAF
        }
        new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
                p.lcp = Math.round(e.startTime);
            }
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new MutationObserver(() => {
            if (
                p.ready === null &&
                document.querySelector('[data-night-canvas][data-ready]')
            ) {
                p.ready = Math.round(performance.now());
            }
        }).observe(document, {
            subtree: true,
            attributes: true,
            attributeFilter: ['data-ready'],
        });
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
    await page
        .waitForFunction(() => window.__p08.ready !== null, null, {
            timeout: 30000,
        })
        .catch(() => undefined);
    // a quiet second after ready: late tasks of the start-up count too
    await page.waitForTimeout(1500);
    const data = await page.evaluate(() => window.__p08);
    await context.close();
    const until = data.ready ?? Infinity;
    const tbt = data.tasks
        .filter((t) => t.start < until)
        .reduce((sum, t) => sum + Math.max(0, t.dur - 50), 0);

    return {
        ...data,
        tbt,
        longest: Math.max(0, ...data.tasks.map((t) => t.dur)),
    };
}

const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=CalculateNativeWinOcclusion',
        '--window-size=430,1004',
    ],
});
const results = {};
for (let i = 0; i < RUNS; i++) {
    for (const path of PAGES) {
        (results[path] ??= []).push(await measure(browser, path));
    }
}
await browser.close();

const summary = {};
for (const [path, runs] of Object.entries(results)) {
    const loaf = runs
        .flatMap((r) => r.loaf)
        .sort((a, b) => b.dur - a.dur)
        .slice(0, 6);
    summary[path] = {
        ready: median(runs.map((r) => r.ready ?? NaN).filter(Number.isFinite)),
        readyAll: runs.map((r) => r.ready),
        lcp: median(runs.map((r) => r.lcp)),
        tbt: median(runs.map((r) => r.tbt)),
        longest: median(runs.map((r) => r.longest)),
        tasksOver150: median(
            runs.map((r) => r.tasks.filter((t) => t.dur > 150).length),
        ),
        tasks: runs.map((r) =>
            r.tasks
                .map((t) => t.dur)
                .sort((a, b) => b - a)
                .slice(0, 6),
        ),
        loafTop: loaf,
    };
}
const out = join(ROOT, 'docs/design/perf/p08');
mkdirSync(out, { recursive: true });
writeFileSync(
    join(out, `${label}.json`),
    JSON.stringify(
        {
            label,
            cpu: CPU,
            runs: RUNS,
            at: new Date().toISOString(),
            summary,
            results,
        },
        null,
        2,
    ),
);
for (const [path, s] of Object.entries(summary)) {
    console.log(
        `${path.padEnd(24)} ready ${s.ready} ms (${s.readyAll.join(' ')}) · LCP ${s.lcp} · TBT~ ${s.tbt} · longest ${s.longest} · >150 ms: ${s.tasksOver150}`,
    );
    for (const l of s.loafTop.slice(0, 3)) {
        console.log(
            `    LoAF ${l.dur} ms (blocking ${l.blocking}) ${l.script}`,
        );
    }
}
