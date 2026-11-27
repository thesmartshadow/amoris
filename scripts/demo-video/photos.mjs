// Three sample product images for the admin video's "add a perfume" chapter (a sample house's
// perfume, so sample art — never the client's AMORIS bottle photos on another brand's product).
//   node scripts/demo-video/photos.mjs → storage/app/demo-video/photos/night-amber-{1,2,3}.jpg
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { OUT } from './lib.mjs';

const bottle = (
    bg,
    glass,
    liquid,
    cap,
    scale = 1,
    dy = 0,
) => `<!doctype html><html><body style="margin:0;background:${bg}">
<svg width="1600" height="2000" viewBox="0 0 1600 2000" xmlns="http://www.w3.org/2000/svg">
<g transform="translate(800 ${1050 + dy}) scale(${scale}) translate(-800 -1050)">
<ellipse cx="800" cy="1640" rx="330" ry="34" fill="rgba(0,0,0,.10)"/>
<rect x="690" y="430" width="220" height="190" fill="${cap}"/>
<rect x="752" y="620" width="96" height="70" fill="#8d8a86"/>
<rect x="540" y="690" width="520" height="930" rx="14" fill="${glass}" stroke="#4b4f63" stroke-width="10"/>
<rect x="580" y="1010" width="440" height="570" rx="6" fill="${liquid}"/>
<rect x="640" y="760" width="22" height="760" fill="rgba(255,255,255,.35)"/>
<text x="800" y="900" text-anchor="middle" font-family="Josefin Sans, sans-serif" font-size="46" letter-spacing="14" fill="#2b2e3d">NOOR</text>
<text x="800" y="950" text-anchor="middle" font-family="Josefin Sans, sans-serif" font-size="24" letter-spacing="10" fill="#2b2e3d">SAMPLE</text>
</g></svg></body></html>`;

const shots = [
    bottle('#e9dfd2', '#d9d2c8', '#b48a5a', '#1d1f2b'),
    bottle('#d6dbe7', '#c8cede', '#9c7a52', '#1d1f2b', 1, 0),
    bottle('#efe8de', '#ddd5ca', '#b48a5a', '#1d1f2b', 1.7, 120),
];
const dir = join(OUT, 'photos');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
});
const page = await browser.newPage({ viewport: { width: 1600, height: 2000 } });
for (const [i, html] of shots.entries()) {
    await page.setContent(html);
    await page.screenshot({
        path: join(dir, `night-amber-${i + 1}.jpg`),
        type: 'jpeg',
        quality: 90,
    });
}
await browser.close();
console.log('photos in', dir);
