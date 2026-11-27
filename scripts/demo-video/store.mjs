// Client demo video (a) store desktop 1440 / (b) store phone 390×844, Arabic UI.
//   node scripts/demo-video/store.mjs desktop|phone [--dry]
// → storage/app/demo-video/raw/<kind>/NN-<chapter>.mkv (one lossless file per chapter)
// Needs: the post-prep database (scripts/demo-video/prepare.php), the production build + SSR up.
import { writeFileSync, mkdirSync } from 'node:fs';
import { launch, BASE, OUT, sleep, interactive } from './lib.mjs';

const kind = process.argv[2] === 'phone' ? 'phone' : 'desktop';
const dry = process.argv.includes('--dry');
const phone = kind === 'phone';
const stamp = Date.now().toString(36).slice(-5);
const shopper = phone
    ? {
          name: 'زينب الحسيني',
          email: `zainab.demo.${stamp}@example.com`,
          password: `Demo-${stamp}-shop-2026`,
      }
    : {
          name: 'ليلى حسن',
          email: `layla.demo.${stamp}@example.com`,
          password: `Demo-${stamp}-shop-2026`,
      };

const s = await launch(kind);
const { page: p, io, rec } = s;
const raw = `${OUT}/raw/${kind}`;
mkdirSync(raw, { recursive: true });
let n = 0;

async function chapter(name, fn) {
    n++;
    const file = `${raw}/${String(n).padStart(2, '0')}-${name}.mkv`;
    console.log(`▶ ${n} ${name}`);
    if (!dry) await rec.start(file);
    try {
        await fn();
    } catch (e) {
        writeFileSync(
            `${raw}/ERROR-${name}.txt`,
            `${p.url()}\n${e.stack}\n\n${await p
                .locator('body')
                .ariaSnapshot()
                .catch(() => '')}`,
        );
        await p
            .screenshot({ path: `${raw}/ERROR-${name}.png` })
            .catch(() => {});
        if (!dry) await rec.stop();
        throw e;
    }
    if (!dry) await rec.stop();
    else
        await p.screenshot({
            path: `${raw}/dry-${String(n).padStart(2, '0')}-${name}.png`,
        });
}

const role = (r, name, opts = {}) => p.getByRole(r, { name, ...opts });
const header = () => p.locator('header, [role="banner"]').first();

// a navy page under the first frame (never a white flash before the store paints)
await p.goto(
    'data:text/html,<body style="margin:0;background:%23121a33"></body>',
);
await sleep(800);

try {
    await chapter('first-visit', async () => {
        await p.goto(`${BASE}/ar`);
        await interactive(p);
        await io.pause(phone ? 9000 : 10000); // the first-visit intro plays (S0 → the two boxes)
        if (!phone) {
            // the Two Boxes: each panel lifts its bottle under the pointer
            await io.hover(role('link', 'تسوّق الرجالي'), { oy: -220 });
            await io.pause(1800);
            await io.hover(role('link', 'تسوّق النسائي'), { oy: -220 });
            await io.pause(1800);
            await io.hover(role('link', 'تسوّق الرجالي'));
            await io.pause(900);
        } else {
            await io.pause(2000);
        }
    });

    await chapter('home', async () => {
        const sections = phone
            ? ['الأكثر مبيعاً', 'قصة القارورة', 'مجموعة أموريس']
            : [
                  'الأكثر مبيعاً',
                  'قصة القارورة',
                  'مجموعة أموريس',
                  'العطور الحصرية',
                  'وصل حديثاً',
                  'العروض والتخفيضات',
              ];
        for (const name of sections) {
            const region = p.getByRole('region', { name, exact: true });
            if ((await region.count()) === 0) continue;
            await io.reveal(region.getByRole('heading').first(), {
                margin: 0.15,
            });
            await io.pause(name === 'قصة القارورة' ? 600 : 1300);
            if (name === 'قصة القارورة') {
                // the bottle story is scroll-driven: walk through its chapters slowly
                for (let i = 0; i < (phone ? 2 : 5); i++) {
                    await io.scrollBy(phone ? 420 : 380, 1500);
                    await io.pause(phone ? 700 : 900);
                }
            }
            if (name === 'مجموعة أموريس' && !phone) {
                await io.hover(
                    region.getByRole('link', { name: 'أموريس للرجال' }),
                );
                await io.pause(1200);
            }
        }
        if (phone) {
            // the house bottle's page: its gallery of three stills, swiped with a thumb
            await io.click(
                p
                    .getByRole('region', { name: 'مجموعة أموريس', exact: true })
                    .getByRole('link', { name: 'أموريس للرجال' }),
            );
            await p.waitForURL('**/ar/products/amoris-homme');
            await interactive(p);
            await io.pause(1500);
            const gallery = p.getByRole('region', { name: 'صور المنتج' });
            // RTL: the next still comes in from the left, so the thumb moves left → right
            await io.swipe(gallery, -230);
            await io.pause(1100);
            await io.swipe(gallery, -230);
            console.log(
                '  gallery:',
                await gallery
                    .getByRole('group')
                    .filter({ visible: true })
                    .first()
                    .getAttribute('aria-label')
                    .catch(() => '?'),
            );
            await io.pause(1300);
            await io.scrollBy(380, 1200);
            await io.pause(1500);
            return;
        }
        await io.reveal(p.getByRole('contentinfo'), { margin: 0.05 });
        await io.pause(1800);
    });

    await chapter('men-collection', async () => {
        if (phone) {
            await io.click(role('button', /القائمة|فتح القائمة/));
            await io.pause(900);
            await io.click(
                p
                    .getByRole('dialog')
                    .getByRole('link', { name: 'رجالي', exact: true }),
            );
        } else {
            await io.click(
                header().getByRole('link', { name: 'رجالي', exact: true }),
            );
        }
        await p.waitForURL('**/ar/collections/men');
        await interactive(p);
        await io.pause(4000); // the collection header: the house bottle on the men's field
        await io.reveal(p.getByText(/^عدد العطور/).first(), { margin: 0.12 });
        await io.pause(1000);
        if (!phone) {
            await io.scrollBy(520, 1800);
            await io.pause(1500);
            await io.hover(
                p.getByRole('heading', { name: 'حقل الخزامى', level: 3 }),
            );
            await io.pause(1000);
            await io.scrollBy(-520, 1500);
            await io.pause(500);
        }

        // filters: a house, a price ceiling, in stock only → results
        await io.click(role('button', 'تصفية'));
        const sheet = p.getByRole('dialog', { name: 'تصفية العطور' });
        await sheet.waitFor();
        await io.pause(900);
        await io.click(
            sheet.getByText('أتيليه سيدر', { exact: false }).first(),
        );
        await io.pause(500);
        await io.click(sheet.getByText('دار العود', { exact: false }).first());
        await io.pause(500);
        await io.type(sheet.getByRole('textbox', { name: 'إلى' }), '60000');
        await io.click(sheet.getByText('المتوفر فقط', { exact: true }));
        await io.pause(700);
        await io.click(sheet.getByRole('button', { name: /^عرض النتائج/ }));
        await io.pause(1800);

        // sort: price low → high
        const sort = p.getByRole('combobox', { name: /^الترتيب/ });
        await io.click(sort);
        await io.pause(900);
        await io.click(p.getByRole('option', { name: /الأقل/ }).first());
        await io.pause(1800);
        await io.scrollBy(phone ? 320 : 420, 1500);
        await io.pause(1800);
    });

    await chapter('search', async () => {
        await io.click(header().getByRole('link', { name: 'بحث' }));
        const box = p.getByRole('searchbox', { name: 'ابحث عن عطر' });
        await box.waitFor();
        await io.pause(600);
        // «الخزامي» with ي: the store matches «حقل الخزامى» (ى) all the same
        await io.type(box, 'حقل الخزامي', { delay: 140 });
        await io.pause(1800);
        await io.click(
            p
                .getByRole('dialog')
                .getByRole('link', { name: /حقل الخزامى/ })
                .first(),
        );
        await p.waitForURL('**/ar/products/lavender-field');
        await interactive(p);
        await io.pause(1200);
    });

    await chapter('product', async () => {
        const price = p.getByText(/السعر الحالي/).first();
        await io.hover(price);
        await io.pause(1200);
        for (const ml of phone ? [50] : [50, 100, 30]) {
            await io.click(
                p
                    .locator('label', {
                        hasText: new RegExp(`^\\s*${ml} مل\\s*$`),
                    })
                    .first(),
            );
            await io.pause(1700); // price and stock line follow the size
        }
        await io.click(
            p.locator('label', { hasText: /^\s*100 مل\s*$/ }).first(),
        );
        await io.pause(1200);
        await io.reveal(p.getByRole('heading', { name: 'التفاصيل' }), {
            margin: 0.1,
        });
        await io.pause(1200);
        await io.reveal(p.getByText('النفحات القاعدية'), { margin: 0.2 });
        await io.pause(2200);
        // phone: the thumb bar's button (fixed at the bottom); desktop: the one beside the sizes
        const add = phone
            ? role('button', 'أضف إلى السلة').last()
            : role('button', 'أضف إلى السلة').first();
        if (!phone) await io.reveal(add, { margin: 0.3 });
        await io.pause(600);

        await io.click(add, { reveal: !phone });
        await io.pause(2200); // «أُضيف … إلى السلة» and the header count
        await io.click(role('link', 'سجّل الدخول لحفظه في المفضلة'));
        await p.waitForURL('**/ar/login**');
        await interactive(p);
        await io.pause(1400);
    });

    await chapter('register', async () => {
        await io.click(role('link', 'أنشئ حساباً'));
        await p.waitForURL('**/ar/register**');
        await interactive(p);
        await io.pause(800);
        await io.type(p.getByLabel('الاسم'), shopper.name);
        await io.type(p.getByLabel('البريد الإلكتروني'), shopper.email, {
            delay: 55,
        });
        await io.type(
            p.getByLabel('كلمة المرور', { exact: true }),
            shopper.password,
            { delay: 45 },
        );
        await io.pause(500);
        await io.click(role('button', 'أنشئ الحساب'));
        await p.waitForURL('**/register/check-email**', { timeout: 20_000 });
        await interactive(p);
        await io.pause(2600);
        await io.click(role('link', 'سجّل الدخول', { exact: true }));
        await p.waitForURL('**/ar/login**');
        await interactive(p);
        const email = p.getByLabel('البريد الإلكتروني');
        if ((await email.inputValue()) === '')
            await io.type(email, shopper.email, { delay: 45 });
        await io.type(
            p.getByLabel('كلمة المرور', { exact: true }),
            shopper.password,
            { delay: 45 },
        );
        await io.click(role('button', 'دخول', { exact: true }));
        await p.waitForURL((u) => !u.pathname.endsWith('/login'), {
            timeout: 20_000,
        });
        await interactive(p);
        await io.pause(1500);
        if (!p.url().includes('/products/lavender-field')) {
            await p.goto(`${BASE}/ar/products/lavender-field`);
            await interactive(p);
            await io.pause(800);
        }
        // now signed in: the heart saves the perfume to the wishlist
        await io.click(p.getByRole('button', { name: /المفضلة/ }).first());
        await io.pause(1800);
    });

    await chapter('checkout', async () => {
        await io.click(header().getByRole('link', { name: /^السلة/ }));
        const drawer = p.getByRole('dialog', { name: 'السلة' });
        await drawer.waitFor();
        await io.pause(2200);
        await io.click(drawer.getByRole('link', { name: 'إتمام الطلب' }));
        await p.waitForURL('**/ar/checkout');
        await interactive(p);
        await io.pause(1500);
        await io.type(p.getByLabel('رقم موبايل المستلم'), '07701234567', {
            delay: 90,
        });
        await io.select(p.getByLabel('المحافظة'), 'بابل');
        await io.pause(1200);
        // the delivery fee for the chosen governorate joins the summary
        if (!phone) {
            await io.hover(
                p.locator('dl').filter({ hasText: 'التوصيل' }).first(),
            );
            await io.pause(1500);
        }
        await io.type(p.getByLabel('المنطقة أو الحي'), 'الحلة — حي الجامعة');
        await io.type(
            p.getByLabel('العنوان وأقرب نقطة دالة'),
            'شارع 40، قرب مول BDC',
        );
        await io.pause(800);
        await io.reveal(p.getByText(/نتواصل معك هاتفياً/).first(), {
            margin: 0.2,
        });
        await io.pause(1800);
        await io.click(role('button', /أكّد الطلب/));
        await p.waitForURL(/\/ar\/checkout\/done\//, { timeout: 20_000 });
        await interactive(p);
        await io.pause(3500);
        await io.scrollBy(phone ? 500 : 360, 1500);
        await io.pause(2000);
    });

    await chapter('account-orders', async () => {
        if (phone) await p.goto(`${BASE}/ar/account/orders`);
        else {
            await io.click(header().getByRole('link', { name: 'الحساب' }));
            await p.waitForURL('**/ar/account**');
            await interactive(p);
            await io.pause(1200);
            await io.click(
                p.getByRole('link', { name: /طلباتي|الطلبات/ }).first(),
            );
        }
        await p.waitForURL('**/ar/account/orders**');
        await interactive(p);
        await io.pause(1600);
        await io.click(
            p
                .getByRole('main')
                .getByRole('link', { name: /AM-\d{4}-/ })
                .first(),
        );
        await p.waitForURL(/\/ar\/account\/orders\/.+/);
        await interactive(p);
        await io.pause(1500);
        await io.reveal(p.locator('main ol').first(), { margin: 0.2 }); // the status steps
        await io.pause(2600);
        await io.scrollBy(phone ? 600 : 400, 1600);
        await io.pause(1800);
    });

    await chapter('english', async () => {
        await io.click(
            header()
                .getByRole('link', { name: /English|EN/ })
                .first(),
        );
        await p.waitForURL(/\/en\//);
        await interactive(p);
        await io.pause(2600);
        await io.click(
            header()
                .getByRole('link', { name: /home page|AMORIS/i })
                .first(),
        );
        await p.waitForURL(/\/en\/?$/);
        await interactive(p);
        await io.pause(4500);
        await io.scrollBy(phone ? 900 : 700, 2200);
        await io.pause(2500);
    });
} finally {
    await s.close();
}
console.log('done', kind, dry ? '(dry)' : '');
