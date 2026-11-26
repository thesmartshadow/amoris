import { defineConfig, devices } from '@playwright/test';
import type { PlaywrightTestConfig } from '@playwright/test';

// P10a-QA: the UAT checklist (docs/client/UAT-CHECKLIST-AR.xlsx) run by machine against the local
// production build, on the sheet's five columns (Android, iPhone, desktop Chrome / Safari /
// Firefox) in Arabic and English. Not part of CI (three engines × 10 combinations would triple
// it and exceed the store's registration limit). Run it through scripts/qa/run.sh, which
// prepares the data, clears the local rate-limiter cache, runs this config in the playwright
// container and writes docs/QA-RUN-1.md from storage/playwright/qa/records.jsonl.

type Device = 'android' | 'iphone' | 'chrome' | 'safari' | 'firefox';

const desktop = { viewport: { width: 1440, height: 900 } };

const deviceUse: Record<Device, PlaywrightTestConfig['use']> = {
    // an Android-like phone at 390×844 (Chromium, touch, Android user agent)
    android: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
    },
    // iPhone 13 / 14: 390×844, WebKit, touch, iOS Safari user agent
    iphone: { ...devices['iPhone 13'] },
    chrome: { ...devices['Desktop Chrome'], ...desktop },
    safari: { ...devices['Desktop Safari'], ...desktop },
    firefox: { ...devices['Desktop Firefox'], ...desktop },
};

const all: Device[] = ['android', 'iphone', 'chrome', 'safari', 'firefox'];

// shopper specs run on every device; the store-wide spec (settings) runs last, alone
const shopper =
    /(browse|cart|account|checkout|edge|hygiene|hydration|keyboard|webkit)\.qa\.ts/;

export default defineConfig({
    testDir: 'tests/qa',
    testMatch: /.*\.(qa|setup)\.ts/,
    outputDir: 'storage/playwright/qa/results',
    fullyParallel: true,
    workers: 6,
    retries: 0,
    timeout: 120_000,
    expect: { timeout: 10_000 },
    reporter: [
        ['list'],
        ['json', { outputFile: 'storage/playwright/qa/report.json' }],
    ],
    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:8080',
        trace: 'retain-on-failure',
        actionTimeout: 15_000,
        navigationTimeout: 30_000,
    },
    projects: [
        {
            name: 'setup',
            use: deviceUse.chrome,
            testMatch: /\.setup\.ts/,
            metadata: { device: 'chrome' },
        },
        ...all.map((device) => ({
            name: device,
            use: deviceUse[device],
            testMatch: shopper,
            dependencies: ['setup'],
            metadata: { device },
        })),
        // the owner on a desktop (Chrome) and on the phone (Android)
        {
            name: 'admin-chrome',
            use: deviceUse.chrome,
            testMatch: /(admin|staff)\.qa\.ts/,
            dependencies: ['setup'],
            metadata: { device: 'chrome' },
        },
        {
            name: 'admin-android',
            use: deviceUse.android,
            testMatch: /admin\.qa\.ts/,
            grep: /@phone/,
            dependencies: ['setup'],
            metadata: { device: 'android' },
        },
        // store-wide owner settings (fee modes, stock, digits, verified e-mail): after everything
        // else, one test at a time, every setting put back in `finally`
        {
            name: 'storewide',
            use: deviceUse.chrome,
            testMatch: /storewide\.qa\.ts/,
            dependencies: [...all, 'admin-chrome', 'admin-android'],
            fullyParallel: false,
            metadata: { device: 'chrome' },
        },
        // the e-mails the run produced, read back from Mailpit (last)
        {
            name: 'emails',
            use: deviceUse.chrome,
            testMatch: /emails\.qa\.ts/,
            dependencies: ['storewide'],
            metadata: { device: 'chrome' },
        },
    ],
});
