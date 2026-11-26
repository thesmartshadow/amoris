import { test as setup } from '@playwright/test';
import { ADMIN_STATE, signInAdminWithCode } from '../e2e/support/admin';

// P10a-QA: the demo owner signs in once per run (password + authenticator code); the admin specs
// reuse this session (signInAdmin), as in the e2e suite.
setup(
    'the demo owner signs in once with the authenticator code',
    async ({ page }) => {
        await signInAdminWithCode(page);
        await page.context().storageState({ path: ADMIN_STATE });
    },
);
