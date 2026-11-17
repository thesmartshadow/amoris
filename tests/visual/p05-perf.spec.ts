import { test } from '@playwright/test';

// P05 catalog performance, the P04 method (p04-perf.spec.ts): median of RUNS cold loads, 4x CPU
// (CDP), cache off, interleaved; prod build + SSR. Per load: LCP (+ element), CLS over load + 2 s,
// long tasks (> 50 ms) from navigation start, and INP of one page-relevant interaction: phone —
// the product page's second size / a listing's filter button; desktop — two Tabs.
//   docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts p05-perf
const RUNS = Number(process.env.RUNS ?? 5);
const pages = {
    listing: '/ar/products',
    listingEn: '/en/products',
    collectionMen: '/ar/collections/men',
    search: '/ar/search?q=%D8%B9%D9%88%D8%AF',
    product: '/ar/products/tuberose-satin',
    productHouse: '/en/products/amoris-femme',
};
const viewports = [
    {
        name: 'phone',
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

type Sample = {
    lcp: number;
    el: string;
    cls: number;
    tasks: number[];
    inp: number;
};

for (const vp of viewports) {
    test(`perf ${vp.name}`, async ({ browser }) => {
        test.setTimeout(2_400_000);
        const results: Record<string, Sample[]> = {};
        for (let i = 0; i < RUNS; i++) {
            for (const [key, url] of Object.entries(pages)) {
                const context = await browser.newContext({
                    viewport: { width: vp.width, height: vp.height },
                    deviceScaleFactor: vp.deviceScaleFactor,
                    isMobile: vp.isMobile,
                    hasTouch: vp.hasTouch,
                });
                await context.addInitScript(() => {
                    const w = window as unknown as {
                        __perf: { tasks: number[]; cls: number; inp: number };
                    };
                    w.__perf = { tasks: [], cls: 0, inp: 0 };
                    new PerformanceObserver((l) => {
                        for (const e of l.getEntries()) {
                            w.__perf.tasks.push(Math.round(e.duration));
                        }
                    }).observe({ type: 'longtask', buffered: true });
                    new PerformanceObserver((l) => {
                        for (const e of l.getEntries() as (PerformanceEntry & {
                            value: number;
                            hadRecentInput: boolean;
                        })[]) {
                            if (!e.hadRecentInput) {
                                w.__perf.cls += e.value;
                            }
                        }
                    }).observe({ type: 'layout-shift', buffered: true });
                    new PerformanceObserver((l) => {
                        for (const e of l.getEntries()) {
                            w.__perf.inp = Math.max(w.__perf.inp, e.duration);
                        }
                    }).observe({
                        type: 'event',
                        buffered: true,
                        durationThreshold: 16,
                    } as PerformanceObserverInit);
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
                await page.waitForTimeout(2000);
                // one interaction after load (see the header comment)
                if (vp.isMobile) {
                    const size = page.locator('main fieldset label').nth(1);
                    // time-boxed: a slow software-GL load must not eat the test budget
                    await (
                        (await size.count()) > 0
                            ? size.tap({ timeout: 5000 })
                            : page
                                  .locator(
                                      'main button[aria-haspopup="dialog"]',
                                  )
                                  .first()
                                  .tap({ timeout: 5000 })
                    ).catch(() => undefined);
                } else {
                    await page.keyboard.press('Tab');
                    await page.keyboard.press('Tab');
                }
                await page.waitForTimeout(600);
                const perf = await page.evaluate(
                    () =>
                        (
                            window as unknown as {
                                __perf: {
                                    tasks: number[];
                                    cls: number;
                                    inp: number;
                                };
                            }
                        ).__perf,
                );
                (results[key] ??= []).push({
                    lcp: Math.round(lcp.t),
                    el: lcp.el,
                    cls: perf.cls,
                    tasks: perf.tasks,
                    inp: Math.round(perf.inp),
                });
                await context.close();
            }
        }
        const median = (a: number[]) =>
            [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
        for (const [key, samples] of Object.entries(results)) {
            const tasks = samples.flatMap((s) => s.tasks);
            console.log(
                [
                    `${vp.name} ${key}`,
                    `LCP median ${median(samples.map((s) => s.lcp))} ms (runs ${samples.map((s) => s.lcp).join(' ')}; el ${samples[0].el})`,
                    `CLS max ${Math.max(...samples.map((s) => s.cls)).toFixed(4)}`,
                    `INP median ${median(samples.map((s) => s.inp))} / max ${Math.max(...samples.map((s) => s.inp))} ms`,
                    `long tasks/load median ${median(samples.map((s) => s.tasks.length))}, longest ${tasks.length ? Math.max(...tasks) : 0} ms`,
                ].join(' | '),
            );
        }
    });
}
