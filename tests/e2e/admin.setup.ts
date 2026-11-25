import { test as setup } from '@playwright/test';
import { ADMIN_STATE, signInAdminWithCode } from './support/admin';

// P10a: the demo owner signs in once per run (password + authenticator code); every spec that
// needs /admin reuses this session (support/admin.ts signInAdmin). Runs before all projects.
setup(
    'the demo owner signs in once with the authenticator code',
    async ({ page }) => {
        await signInAdminWithCode(page);
        await page.context().storageState({ path: ADMIN_STATE });
    },
);
