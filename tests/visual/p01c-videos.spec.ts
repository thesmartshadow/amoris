import { mkdirSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Browser, BrowserContextOptions, Page } from '@playwright/test';

// P01c evidence: screen recordings + key frames of the signature experience.
//   docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts p01c-videos
// WebGL in the container is software (SwiftShader): the light glass tier is forced so the
// slow-frame fallback cannot swap the canvas mid-recording; videos are not fps evidence.
const OUT = 'docs/design/videos';
const FRAMES = `${OUT}/frames`;

type Run = {
    name: string;
    locale: 'ar' | 'en';
    mobile?: 'tap' | 'snap';
    reduced?: boolean;
};

const runs: Run[] = [
    { name: 'desktop-1440-ar', locale: 'ar' },
    { name: 'desktop-1440-en', locale: 'en' },
    { name: 'mobile-390-ar-tap', locale: 'ar', mobile: 'tap' },
    { name: 'mobile-390-ar-snap', locale: 'ar', mobile: 'snap' },
    { name: 'desktop-1440-ar-reduced', locale: 'ar', reduced: true },
];

const copy = {
    ar: {
        men: 'عطور رجالية',
        women: 'عطور نسائية',
        openMen: 'افتح صندوق الرجالي',
        openWomen: 'افتح صندوق النسائي',
        card: 'سوفاج',
        house: 'أموريس للنساء',
    },
    en: {
        men: "Men's perfumes",
        women: "Women's perfumes",
        openMen: "Open the men's box",
        openWomen: "Open the women's box",
        card: 'Sauvage',
        house: 'AMORIS for women',
    },
};

async function context(browser: Browser, run: Run) {
    const size = run.mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 };
    const options: BrowserContextOptions = {
        viewport: size,
        deviceScaleFactor: run.mobile ? 2 : 1,
        isMobile: !!run.mobile,
        hasTouch: !!run.mobile,
        reducedMotion: run.reduced ? 'reduce' : 'no-preference',
        recordVideo: { dir: 'storage/playwright/videos', size },
    };

    return browser.newContext(options);
}

/** Hover by pointer position: the box's overlay link (correctly) covers its copy. */
async function hoverAt(page: Page, name: string) {
    const box = await page.getByRole('heading', { name }).first().boundingBox();
    if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
            steps: 8,
        });
    }
}

async function scrollBy(page: Page, total: number, step = 160) {
    for (let y = 0; y < total; y += step) {
        await page.mouse.wheel(0, step);
        await page.waitForTimeout(90);
    }
}

for (const run of runs) {
    test(run.name, async ({ browser }) => {
        test.setTimeout(240_000);
        mkdirSync(FRAMES, { recursive: true });
        const ctx = await context(browser, run);
        const page = await ctx.newPage();
        const c = copy[run.locale];
        let n = 0;
        const frame = async (step: string) => {
            n += 1;
            await page.screenshot({
                path: `${FRAMES}/${run.name}-${String(n).padStart(2, '0')}-${step}.png`,
            });
        };
        const query = new URLSearchParams({ intro: '1', tier: 'low' });
        if (run.mobile) {
            query.set('mobile', run.mobile);
        }

        await page.goto(`/${run.locale}/design-lab/signature?${query}`);
        if (!run.reduced) {
            await page.waitForTimeout(700);
            await frame('intro-draw');
            await page.waitForTimeout(450);
            await frame('intro-open');
        }
        await page.waitForTimeout(2200);
        await frame('hero');

        if (!run.mobile) {
            await hoverAt(page, c.men);
            await page.waitForTimeout(1300);
            await frame('hover-men');
            await hoverAt(page, c.women);
            await page.waitForTimeout(1300);
            await frame('hover-women');
            await page.mouse.move(720, 880);
            await page.waitForTimeout(600);
        } else if (run.mobile === 'tap') {
            await page.getByRole('button', { name: c.openMen }).tap();
            await page.waitForTimeout(900);
            await frame('tap-men');
            // the women's box is clipped to its visible share: tap inside it (AR: physical left)
            await page
                .getByRole('button', { name: c.openWomen })
                .tap({ position: { x: 40, y: 160 } });
            await page.waitForTimeout(900);
            await frame('tap-women');
        } else {
            await scrollBy(page, 700);
            await page.waitForTimeout(700);
            await frame('snap-women');
        }

        await scrollBy(page, run.mobile ? 900 : 700);
        await page.waitForTimeout(900);
        await frame('cards');
        const card = page
            .getByRole('heading', { name: c.card, exact: true })
            .first();
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        if (!run.mobile) {
            await card.hover();
            await page.waitForTimeout(700);
            await frame('card-hover');
        }
        const quickAdd = card
            .locator('xpath=ancestor::article')
            .getByRole('button', { name: /50|60|75|70/ });
        if (run.mobile) {
            await quickAdd.tap();
        } else {
            await quickAdd.click();
        }
        await page.waitForTimeout(250);
        await frame('add-flight');
        await page.waitForTimeout(1200);
        await frame('added');

        const house = page.getByRole('heading', { name: c.house }).first();
        await house.scrollIntoViewIfNeeded();
        await scrollBy(page, 400);
        await page.waitForTimeout(800);
        await frame('house-pour');
        const link = page.getByRole('link', { name: c.house }).last();
        await link.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        if (run.mobile) {
            await link.tap();
        } else {
            await link.click();
        }
        await page.waitForTimeout(250);
        await frame('to-product');
        await page.waitForTimeout(1400);
        await frame('product');

        const video = page.video();
        await ctx.close();
        await video?.saveAs(`${OUT}/${run.name}.webm`);
    });
}
