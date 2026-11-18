#!/usr/bin/env node
// P08: before/after check of the 3D picture on the REAL GPU (host headed Chrome). Captures the
// canvas pixels (post included) of the lab night film frozen at fixed times, at a phone rung and
// a desktop rung, so two builds can be compared pixel by pixel (scripts/design/night_ab_diff.py).
// Needs a lab build (VITE_DESIGN_LAB=1).
//
//   node scripts/design/night_ab.mjs <label>    → docs/design/perf/p08/ab/<label>/<shot>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = process.env.NIGHT_BASE ?? 'http://localhost:8080';
const label = process.argv[2] ?? 'run';
const out = join(ROOT, 'docs/design/perf/p08/ab', label);
mkdirSync(out, { recursive: true });

const configs = [
    { name: 'phone-L3', w: 390, h: 844, dpr: 3, mobile: true, tier: 'L3' },
    {
        name: 'desktop-high',
        w: 1440,
        h: 900,
        dpr: 1,
        mobile: false,
        tier: 'high',
    },
];
// film seconds (frozen) and the settled rest frame (film off)
const shots = [
    ['t0.8', 't=0.8'],
    ['t1.8', 't=1.8'],
    ['t3.2', 't=3.2'],
    ['rest', 'film=0'],
];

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
        '--window-size=1480,1060',
    ],
});
for (const c of configs) {
    for (const [shot, query] of shots) {
        const context = await browser.newContext({
            viewport: { width: c.w, height: c.h },
            deviceScaleFactor: c.dpr,
            isMobile: c.mobile,
            hasTouch: c.mobile,
            reducedMotion: 'no-preference',
        });
        const page = await context.newPage();
        await page.goto(
            `${BASE}/ar/design-lab/night?tier=${c.tier}&${query}&capture=1`,
        );
        await page.waitForFunction(() => window.__night?.ready === true, null, {
            timeout: 30000,
        });
        await page.mouse.move(-10, -10);
        await page.waitForTimeout(1500);
        const data = await page.evaluate(() =>
            document
                .querySelector('[data-night-canvas] canvas')
                .toDataURL('image/png'),
        );
        writeFileSync(
            join(out, `${c.name}-${shot}.png`),
            Buffer.from(data.split(',')[1], 'base64'),
        );
        console.log(`${c.name}-${shot}`);
        await context.close();
    }
}
await browser.close();
