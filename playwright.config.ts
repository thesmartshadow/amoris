import { defineConfig, devices } from '@playwright/test';

// Runs in the `playwright` compose service (profile e2e) against the running
// stack: `docker compose run --rm playwright`.
export default defineConfig({
    testDir: 'tests/e2e',
    outputDir: 'storage/playwright/results',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? 'github' : 'list',
    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:8080',
        trace: 'retain-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
