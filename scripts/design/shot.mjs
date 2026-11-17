// Quick headed-Chrome screenshot (real GPU): node scripts/design/shot.mjs <path> <out.png> [w=390] [h=844]
import { chromium } from 'playwright-core';

const [path, out, w = '390', h = '844'] = process.argv.slice(2);
const mobile = Number(w) < 768;
const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: false,
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--ignore-gpu-blocklist',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
    ],
});
const context = await browser.newContext({
    viewport: { width: Number(w), height: Number(h) },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
});
await context.addInitScript(() => {
    try {
        localStorage.setItem('amoris.night.seen', '1');
    } catch {}
});
const page = await context.newPage();
await page.goto(`http://localhost:8080${path}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(Number(process.env.WAIT ?? 4000));
await page.screenshot({ path: out });
await browser.close();
