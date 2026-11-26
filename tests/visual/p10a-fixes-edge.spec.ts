import { expect, test } from '@playwright/test';

// P10a-fixes #2: the collection header's ombré, OLD fade vs C, AR, 390 and 1440 — headers in the
// live 3D tier (?tier=mid / high; SwiftShader: stills only, never fps evidence) and the still tier
// (a software-WebGL browser starts at LOW), a card row, unisex, reduced motion, the home band.
// EDGE=fade|ombre picks the variant (?edge=); screenshots → storage/screens/p10a-fixes/<edge>/.
// Run: EDGE=ombre docker compose run --rm -e EDGE playwright npx playwright test \
//        -c playwright.screens.config.ts p10a-fixes-edge

const edge = process.env.EDGE ?? 'fade';
const out = `storage/screens/p10a-fixes/${edge}`;
const q = edge === 'fade' ? '' : `edge=${edge}`;
const url = (path: string, tier?: string) =>
    `${path}?${[q, tier ? `tier=${tier}` : ''].filter(Boolean).join('&')}`;

const sizes = [
    { name: '390', width: 390, height: 844 },
    { name: '1440', width: 1440, height: 900 },
] as const;

type Shot = {
    name: string;
    url: string;
    live?: boolean;
    reduced?: boolean;
    cards?: boolean;
    band?: boolean;
    scroll?: number;
};
const shots: Shot[] = [
    { name: 'men-live', url: url('/ar/collections/men', 'mid'), live: true },
    {
        name: 'women-live',
        url: url('/ar/collections/women', 'mid'),
        live: true,
    },
    { name: 'men-high', url: url('/ar/collections/men', 'high'), live: true },
    {
        name: 'women-high',
        url: url('/ar/collections/women', 'high'),
        live: true,
    },
    { name: 'men-still', url: url('/ar/collections/men', 'low') },
    { name: 'women-still', url: url('/ar/collections/women', 'low') },
    { name: 'unisex', url: url('/ar/collections/unisex', 'low') },
    { name: 'men-reduced', url: url('/ar/collections/men'), reduced: true },
    {
        name: 'women-cards',
        url: url('/ar/collections/women', 'low'),
        cards: true,
    },
    {
        name: 'unisex-cards',
        url: url('/ar/collections/unisex', 'low'),
        cards: true,
    },
    { name: 'home-band', url: url('/ar', 'low'), band: true },
    // the canvas is fixed and the paper slides over it: the band must not drift
    {
        name: 'women-live-scrolled',
        url: url('/ar/collections/women', 'mid'),
        live: true,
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
            if (shot.live) {
                await page
                    .locator('[data-night-canvas][data-ready]')
                    .waitFor({ state: 'attached', timeout: 120_000 });
            }
            if (shot.band) {
                await page
                    .locator('[data-paper-edge]')
                    .first()
                    .scrollIntoViewIfNeeded();
                await page.mouse.wheel(0, -120);
            }
            if (shot.cards) {
                await page
                    .locator(
                        '[aria-labelledby="collection-products"], #collection-products',
                    )
                    .first()
                    .scrollIntoViewIfNeeded();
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
