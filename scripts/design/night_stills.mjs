#!/usr/bin/env node
// P01d round 4: fresh stills of the night lab on the host's real GPU (headed Chrome).
// Scrolls in steps (so ScrollTrigger and the damped camera follow) to each fraction of the
// page and saves a viewport screenshot.
//
//   node scripts/design/night_stills.mjs <url> <out-prefix> <w>x<h> <dpr> <fractions,comma>
//   e.g. node scripts/design/night_stills.mjs "http://localhost:8080/ar/design-lab/night?film=0&tier=high&clean=1" /tmp/s 1440x900 1 0,0.5,1
// → <out-prefix>-<fraction>.png
import { chromium } from 'playwright-core';

const [url, out, size = '1440x900', dpr = '1', fractions = '0'] =
    process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const mobile = w < 768;
const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    args: [
        '--ignore-gpu-blocklist',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=CalculateNativeWinOcclusion',
        `--window-size=${w + 40},${h + 160}`,
    ],
});
const context = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: Number(dpr),
    isMobile: mobile,
    hasTouch: mobile,
});
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(url);
await page
    .waitForSelector('[data-night-canvas][data-ready]', { timeout: 20000 })
    .catch(() => console.log('no canvas ready (LOW / reduced?)'));
await page.waitForTimeout(1500);
for (const f of fractions.split(',').map(Number)) {
    const max = await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
    );
    const from = await page.evaluate(() => scrollY);
    const to = Math.round(max * f);
    for (let i = 1; i <= 20; i++) {
        await page.evaluate(
            (y) => window.scrollTo(0, y),
            Math.round(from + ((to - from) * i) / 20),
        );
        await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}-${f}.png` });
}
await browser.close();
