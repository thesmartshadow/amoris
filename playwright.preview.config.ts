import { defineConfig, devices } from '@playwright/test';

// The client preview on Render (docs/PREVIEW-RENDER.md): core flows against a running preview.
//   PLAYWRIGHT_PREVIEW_URL=https://amoris-preview-xxxx.onrender.com \
//   PREVIEW_ENV_FILE=~/.config/amoris/preview-credentials.env \
//   npx playwright test -c playwright.preview.config.ts
// The secrets are read from that file (never typed on the command line, never printed).
export default defineConfig({
    testDir: 'tests/e2e',
    testMatch: /\.preview\.spec\.ts/,
    outputDir: 'storage/playwright/results-preview',
    workers: 1,
    retries: 0,
    timeout: 180_000,
    reporter: 'list',
    use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.PLAYWRIGHT_PREVIEW_URL,
        trace: 'off',
        screenshot: 'only-on-failure',
    },
});
