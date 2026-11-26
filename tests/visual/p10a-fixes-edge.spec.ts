import { expect, test } from '@playwright/test';

// P10a-fixes #2: the collection header's edge (the dark field meeting the ivory paper), men /
// women / unisex, AR, 390 and 1440, in the live 3D tier (lab, ?tier=mid), the still tier (the
// store page in a software-WebGL browser starts at LOW) and reduced motion.
// EDGE=fade|cut|flap picks the lab variant (?edge=); OUT names the output folder.
// Run: EDGE=cut docker compose run --rm playwright npx playwright test -c playwright.screens.config.ts p10a-fixes-edge

const edge = process.env.EDGE ?? 'fade';
const out = `storage/screens/p10a-fixes/${edge}`;

const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
] as const;

type Shot = { name: string; url: string; reduced?: boolean; scroll?: number };
const shots: Shot[] = [
    {
        name: 'men-live',
        url: `/ar/collections/men?tier=mid&edge=${edge}`,
    },
    {
        name: 'women-live',
        url: `/ar/collections/women?tier=mid&edge=${edge}`,
    },
    { name: 'men-still', url: `/ar/collections/men?edge=${edge}` },
    { name: 'women-still', url: `/ar/collections/women?edge=${edge}` },
    { name: 'unisex', url: `/ar/collections/unisex?edge=${edge}` },
    {
        name: 'men-reduced',
        url: `/ar/collections/men?edge=${edge}`,
        reduced: true,
    },
    { name: 'home-band', url: `/ar?edge=${edge}` },
    // the canvas is fixed and the paper slides over it: the edge must not drift
    {
        name: 'women-live-scrolled',
        url: `/ar/collections/women?tier=mid&edge=${edge}`,
        scroll: 150,
    },
];

for (const size of sizes) {
    for (const shot of shots) {
        test(`${edge} ${shot.name} ${size.name}`, async ({ browser }) => {
            test.setTimeout(180_000);
            const context = await browser.newContext({
                viewport: { width: size.width, height: size.height },
                deviceScaleFactor: size.width === 390 ? 2 : 1,
                reducedMotion: shot.reduced ? 'reduce' : 'no-preference',
            });
            const page = await context.newPage();
            await page.goto(shot.url);
            await expect(page.locator('html')).toHaveAttribute(
                'data-motion',
                /^(full|reduced)$/,
                { timeout: 30_000 },
            );
            if (shot.name.includes('-live')) {
                // the canvas has drawn (stills only: SwiftShader, never fps evidence)
                await page
                    .locator('[data-night-canvas][data-ready]')
                    .waitFor({ state: 'attached', timeout: 90_000 });
            }
            if (shot.name === 'home-band') {
                await page
                    .locator('[data-paper-edge]')
                    .first()
                    .scrollIntoViewIfNeeded();
                await page.mouse.wheel(0, -120);
            }
            if (shot.scroll) {
                await page.mouse.wheel(0, shot.scroll);
            }
            await page.waitForTimeout(2500);
            await page.screenshot({
                path: `${out}/${shot.name}-${size.name}.png`,
            });
            await context.close();
        });
    }
}

declare global {
    interface Window {
        __night?: { tier: string; frames: number; ready: boolean };
    }
}
