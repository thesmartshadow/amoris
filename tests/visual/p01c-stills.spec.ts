import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';

// P01c: AVIF stills of the AMORIS bottles, rendered from the same 3D scene as the hero
// (alpha glass tier, transparent background). Raw PNGs → scripts/brand/bottle_stills.py.
//   docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts p01c-stills
const genders = ['men', 'women'] as const;
const angles = [
    ['front', 0],
    ['p32', 32],
    ['m32', -32],
] as const;

test.describe.configure({ mode: 'serial' });
test.use({ deviceScaleFactor: 2 });

for (const gender of genders) {
    for (const [name, angle] of angles) {
        test(`still ${gender} ${name}`, async ({ page }) => {
            test.setTimeout(90_000);
            await page.setViewportSize({ width: 600, height: 900 });
            await page.goto(
                `/en/design-lab/signature?studio=${gender}&angle=${angle}&bg=none`,
            );
            await page.waitForFunction(
                () => window.__amorisBottleReady === true,
                null,
                {
                    timeout: 60_000,
                },
            );
            // read the canvas itself: keeps the alpha channel (the page background is opaque)
            const png = await page.evaluate(() =>
                document.querySelector('canvas')!.toDataURL('image/png'),
            );
            writeFileSync(
                `storage/playwright/stills/bottle-${gender}-${name}.png`,
                Buffer.from(png.split(',')[1], 'base64'),
            );
        });
    }
}
