import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * The page's React tree has hydrated (P08): the store's JS starts after the first paint, so a
 * tap before hydration lands on server HTML with no handlers. `html[data-motion]` is written
 * only by the ExperienceProvider's effect, which runs once the whole tree has committed.
 * Replaces `networkidle`, which can resolve before the after-paint loader has even started.
 */
export async function waitForInteractive(page: Page): Promise<void> {
    // an event, not a sleep: generous for a machine saturated by parallel workers
    await expect(page.locator('html')).toHaveAttribute(
        'data-motion',
        /^(full|reduced)$/,
        { timeout: 15_000 },
    );
}
