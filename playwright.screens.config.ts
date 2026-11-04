import { defineConfig, devices } from '@playwright/test';

// Design screenshots (not part of CI): docker compose run --rm playwright
//   npx playwright test --config playwright.screens.config.ts
export default defineConfig({
    testDir: 'tests/visual',
    outputDir: 'storage/playwright/screens',
    reporter: 'list',
    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:8080',
    },
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                // WebGL in the container is software (SwiftShader); stills and frames only, never fps evidence
                launchOptions: {
                    args: [
                        '--use-angle=swiftshader',
                        '--enable-unsafe-swiftshader',
                    ],
                },
            },
        },
    ],
});
