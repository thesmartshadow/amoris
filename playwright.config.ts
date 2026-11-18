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
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
            testIgnore: /settings-storefront\.spec\.ts/,
        },
        // P08: this spec changes the owner's store-wide settings (intro off, reduced motion,
        // Arabic digits, 3D off) in the admin. Beside other specs it hid the home's S0 cover and
        // turned the footer phone into Arabic digits under parallel workers, so it runs alone,
        // after every other spec (and restores the settings in its own `finally`).
        {
            name: 'settings',
            use: { ...devices['Desktop Chrome'] },
            testMatch: /settings-storefront\.spec\.ts/,
            dependencies: ['chromium'],
        },
    ],
});
