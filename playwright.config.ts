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
        // P10a: the demo owner signs in once (password + code); specs reuse that session
        {
            name: 'admin-setup',
            use: { ...devices['Desktop Chrome'] },
            testMatch: /admin\.setup\.ts/,
        },
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['admin-setup'],
            testIgnore:
                /(settings-storefront|journeys)\.spec\.ts|\.(lan|preview)\.spec\.ts/,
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
        // P10a: the launch journeys switch the store-wide stock rule (an owner setting) and, on a
        // fresh database, register their customers — so they run last, one at a time, clear of
        // the other specs and of the store's 3-registrations-a-minute limit (tests/e2e/journeys.spec.ts)
        {
            name: 'journeys',
            use: { ...devices['Desktop Chrome'] },
            testMatch: /journeys\.spec\.ts/,
            dependencies: ['settings'],
        },
        // P10a-fixes: the core flows on a plain-http LAN address (not a secure context), against
        // the LAN-preview profile. Only when PLAYWRIGHT_LAN_URL is set (lan-serve.sh locally, a
        // second server on the runner's own address in CI); localhost would prove nothing.
        ...(process.env.PLAYWRIGHT_LAN_URL
            ? [
                  {
                      name: 'lan',
                      use: {
                          ...devices['Desktop Chrome'],
                          baseURL: process.env.PLAYWRIGHT_LAN_URL,
                      },
                      testMatch: /\.lan\.spec\.ts/,
                  },
              ]
            : []),
    ],
});
