#!/usr/bin/env node
// P08: one cold load of a store page on the REAL GPU (host headed Chrome) at a phone profile
// (390 × 844, DPR 3, 4× CPU), traced with JS sampling, then every main-thread task > 50 ms is
// attributed: the heaviest functions (self and inclusive, our bundles only) inside it.
//
//   node scripts/design/night_trace.mjs <path> [--cpu 4] [--out name]
//
// Trace: docs/design/perf/p08/traces/<name>.json (large; not committed — .gitignore).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { SourceMapConsumer } from 'source-map-js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = process.env.NIGHT_BASE ?? 'http://localhost:8080';
const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);

    return i >= 0 ? args[i + 1] : fallback;
};
const path = args[0] ?? '/ar';
const CPU = Number(flag('cpu', '4'));
const name = flag('out', path.replace(/\W+/g, '_') || 'home');
const dir = join(ROOT, 'docs/design/perf/p08/traces');
mkdirSync(dir, { recursive: true });
const file = flag('analyze', null) ?? join(dir, `${name}.json`);
const MIN = Number(flag('min', '50')) * 1000;

if (!flag('analyze', null)) {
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
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await browser.startTracing(page, {
        path: file,
        categories: [
            'toplevel',
            'devtools.timeline',
            'disabled-by-default-devtools.timeline',
            'v8.execute',
            'disabled-by-default-v8.cpu_profiler',
            'blink.user_timing',
        ],
    });
    await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
    await page
        .waitForSelector('[data-night-canvas][data-ready]', {
            state: 'attached',
            timeout: 30000,
        })
        .catch(() => console.log('no data-ready (not live?)'));
    await page.waitForTimeout(2000);
    await browser.stopTracing();
    await browser.close();
}

// ---- analysis
const events = JSON.parse(readFileSync(file, 'utf8')).traceEvents;
const threads = new Map();
for (const e of events) {
    if (e.ph === 'M' && e.name === 'thread_name') {
        threads.set(`${e.pid}:${e.tid}`, e.args.name);
    }
}
const nav = events.find(
    (e) => e.name === 'navigationStart' && e.args?.data?.isLoadingMainFrame,
);
const mains = [...threads]
    .filter(([, n]) => n === 'CrRendererMain')
    .map(([k]) => k);
// the renderer whose main thread ran the most
const busy = new Map();
for (const e of events) {
    const k = `${e.pid}:${e.tid}`;
    if (mains.includes(k) && e.name === 'RunTask' && e.dur) {
        busy.set(k, (busy.get(k) ?? 0) + e.dur);
    }
}
const main = [...busy].sort((a, b) => b[1] - a[1])[0][0];
const [mpid, mtid] = main.split(':').map(Number);
const t0 =
    nav && nav.pid === mpid
        ? nav.ts
        : Math.min(
              ...events
                  .filter((e) => e.pid === mpid && e.ts > 0)
                  .map((e) => e.ts),
          );
const tasks = events
    .filter(
        (e) =>
            e.pid === mpid &&
            e.tid === mtid &&
            e.name === 'RunTask' &&
            e.dur > MIN,
    )
    .map((e) => ({
        start: (e.ts - t0) / 1000,
        dur: e.dur / 1000,
        end: (e.ts + e.dur - t0) / 1000,
    }));

// cpu profile samples (ProfileChunk on the main thread's isolate)
const nodes = new Map();
const samples = [];
let clock = null;
// the main thread's own profile only (the S0 preloader's worker samples in the same process)
const mainProfiles = new Set(
    events
        .filter((e) => e.name === 'Profile' && e.pid === mpid && e.tid === mtid)
        .map((e) => e.id),
);
for (const e of events) {
    if (e.pid !== mpid || !mainProfiles.has(e.id)) {
        continue;
    }
    if (e.name === 'Profile') {
        clock = e.args.data.startTime;
    }
    if (e.name === 'ProfileChunk') {
        const p = e.args.data.cpuProfile ?? {};
        for (const n of p.nodes ?? []) {
            nodes.set(n.id, n);
        }
        const deltas = e.args.data.timeDeltas ?? [];
        (p.samples ?? []).forEach((id, i) => {
            clock += deltas[i] ?? 0;
            samples.push({ id, t: (clock - t0) / 1000 });
        });
    }
}
// with a sourcemap build (vite build --sourcemap) frames map back to source files + names
const maps = new Map();
const mapFor = (url) => {
    if (!maps.has(url)) {
        let consumer = null;
        try {
            const local = join(ROOT, 'public', new URL(url).pathname + '.map');
            consumer = new SourceMapConsumer(
                JSON.parse(readFileSync(local, 'utf8')),
            );
        } catch {
            // no map
        }
        maps.set(url, consumer);
    }

    return maps.get(url);
};
const short = (cf) => {
    const map = cf.url ? mapFor(cf.url) : null;
    if (map && cf.lineNumber >= 0) {
        const o = map.originalPositionFor({
            line: cf.lineNumber + 1,
            column: cf.columnNumber ?? 0,
        });
        if (o.source) {
            const src = o.source
                .replace(/^.*node_modules\//, '~')
                .replace(/^.*resources\/js\//, '');

            return `${cf.functionName || o.name || '(anon)'} ${src}:${o.line}`;
        }
    }

    return `${cf.functionName || '(anon)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber ?? ''}`;
};
const ours = (cf) => /\/build\/assets\//.test(cf.url ?? '');
const out = [];
for (const task of tasks) {
    const inTask = samples.filter((s) => s.t >= task.start && s.t <= task.end);
    const self = new Map();
    const incl = new Map();
    for (const s of inTask) {
        let n = nodes.get(s.id);
        if (n) {
            self.set(
                short(n.callFrame),
                (self.get(short(n.callFrame)) ?? 0) + 1,
            );
        }
        const seen = new Set();
        while (n) {
            if (ours(n.callFrame)) {
                const k = short(n.callFrame);
                if (!seen.has(k)) {
                    seen.add(k);
                    incl.set(k, (incl.get(k) ?? 0) + 1);
                }
            }
            n = nodes.get(n.parent);
        }
    }
    const top = (m, k) =>
        [...m]
            .sort((a, b) => b[1] - a[1])
            .slice(0, k)
            .map(([f, c]) => `${f} ×${c}`);
    out.push({
        ...task,
        samples: inTask.length,
        self: top(self, 25),
        inclusive: top(incl, 60),
    });
}
writeFileSync(join(dir, `${name}.tasks.json`), JSON.stringify(out, null, 2));
for (const t of out) {
    console.log(
        `task @${t.start.toFixed(0)} ms  ${t.dur.toFixed(0)} ms  (${t.samples} samples)`,
    );
    console.log('   self:', t.self.slice(0, 5).join(' | '));
    console.log('   incl:', t.inclusive.slice(0, 12).join(' | '));
}
