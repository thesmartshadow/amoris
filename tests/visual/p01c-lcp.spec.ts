import { test } from '@playwright/test';

// P01c budget check: median LCP over repeated cold loads, 4x CPU (CDP), baseline vs lab,
// runs interleaved so drift hits both equally. Same machine, same container, same build.
//   docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts p01c-lcp
const RUNS = Number(process.env.RUNS ?? 9);
const pages = {
    baseline: '/ar/design-lab/direction/two-boxes',
    like: '/ar/design-lab/signature?sections=1',
    full: '/ar/design-lab/signature',
    intro: '/ar/design-lab/signature?intro=1',
};
const viewports = [
    {
        name: 'mobile',
        width: 390,
        height: 844,
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
    },
    {
        name: 'desktop',
        width: 1440,
        height: 900,
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
    },
];

for (const vp of viewports) {
    test(`lcp ${vp.name}`, async ({ browser }) => {
        test.setTimeout(600_000);
        const results: Record<string, number[]> = {};
        for (let i = 0; i < RUNS; i++) {
            for (const [key, url] of Object.entries(pages)) {
                const context = await browser.newContext({
                    viewport: { width: vp.width, height: vp.height },
                    deviceScaleFactor: vp.deviceScaleFactor,
                    isMobile: vp.isMobile,
                    hasTouch: vp.hasTouch,
                });
                const page = await context.newPage();
                const cdp = await context.newCDPSession(page);
                await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
                await cdp.send('Network.setCacheDisabled', {
                    cacheDisabled: true,
                });
                await page.goto(url, { waitUntil: 'load' });
                await page.waitForTimeout(400);
                const lcp = await page.evaluate(
                    () =>
                        new Promise<{ t: number; el: string }>((resolve) => {
                            new PerformanceObserver((list) => {
                                const e = list
                                    .getEntries()
                                    .at(-1) as PerformanceEntry & {
                                    element?: Element;
                                };
                                resolve({
                                    t: e.startTime,
                                    el: `${e.element?.tagName ?? '?'}.${e.element?.className.toString().slice(0, 30) ?? ''}`,
                                });
                            }).observe({
                                type: 'largest-contentful-paint',
                                buffered: true,
                            });
                        }),
                );
                (results[key] ??= []).push(Math.round(lcp.t));
                if (i === 0) {
                    console.log(`${vp.name} ${key} LCP element: ${lcp.el}`);
                }
                await context.close();
            }
        }
        const median = (a: number[]) =>
            [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
        for (const [key, values] of Object.entries(results)) {
            console.log(
                `${vp.name} ${key}: median ${median(values)} ms  runs ${values.join(' ')}`,
            );
        }
    });
}
