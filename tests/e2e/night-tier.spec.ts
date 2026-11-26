import { expect, test } from '@playwright/test';
import { waitForInteractive } from './support/interactive';

// P10a-QA: a CPU-only WebGL renderer (SwiftShader, llvmpipe…) got the live 3D scene, whose shader
// compiles and frames then ran on the main thread — 3.8–5 s long tasks on 2 cores, the page
// frozen (the two recurring CI flakes: hydration missing at 15 s, a CSS failsafe not firing in
// 30 s). Such a renderer is no GPU: the night starts LOW (stills). Headless Chromium has only
// SwiftShader; a browser with a real GPU skips this test.
test('a software WebGL renderer gets the still night, and the page never freezes', async ({
    page,
}) => {
    const renderer = await (async () => {
        await page.goto('/ar/products/white-musk');
        return page.evaluate(() => {
            const gl = document.createElement('canvas').getContext('webgl2');
            const info = gl?.getExtension('WEBGL_debug_renderer_info');
            return gl && info
                ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
                : '';
        });
    })();
    test.skip(
        !/swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(renderer),
        `a real GPU here (${renderer})`,
    );

    await page.addInitScript(() => {
        const w = window as unknown as { longTasks: number[] };
        w.longTasks = [];
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                w.longTasks.push(entry.duration);
            }
        }).observe({ type: 'longtask', buffered: true });
    });
    for (const path of ['/ar', '/ar/collections/women']) {
        await page.goto(path);
        await waitForInteractive(page);
        await page.waitForTimeout(3_000);
        await expect(page.locator('[data-night-canvas] canvas')).toHaveCount(0);
        const longest = await page.evaluate(() =>
            Math.max(
                0,
                ...(window as unknown as { longTasks: number[] }).longTasks,
            ),
        );
        expect(longest, `longest task on ${path}`).toBeLessThan(1_000);
    }
});
