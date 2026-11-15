// P01c design lab: the signature experience — unboxing intro, widening Two Boxes
// with the AMORIS bottles, scroll story, product card motion. `?studio=<gender>`
// shows one bottle on its own (stills capture, comparison with the photos).
import { Head, usePage } from '@inertiajs/react';
import { lazy, Suspense, useState } from 'react';
import type { ComponentType } from 'react';
import type {
    BottleGender,
    GlassTier,
} from '@/components/signature/three/materials';
import { createHeroStore } from '@/components/signature/hero-state';
import { CartProvider, useCart } from '@/components/signature/cart-flight';
import { DevPanel } from '@/components/signature/dev-panel';
import { HouseStage } from '@/components/signature/house-stage';
import { Intro } from '@/components/signature/intro';
import {
    ScrollStory,
    SectionOpener,
} from '@/components/signature/scroll-story';
import { SignatureCard } from '@/components/signature/signature-card';
import { SignatureHero } from '@/components/signature/signature-hero';
import type { MobileVariant } from '@/components/signature/signature-hero';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { SiteHeader } from '@/components/store/site-header';
import { useIsClient } from '@/lib/client-only';
import { formatNumber } from '@/lib/format-price';
import { houseProducts } from '@/lib/house-fixtures';
import { useT } from '@/lib/i18n';
import { products } from '@/lib/store-fixtures';
import { labExperienceStorage } from '@/lib/motion/lab-storage';
import { ExperienceProvider } from '@/lib/motion/experience';

type StudioProps = { gender: BottleGender; tier?: GlassTier; angle?: number };

const Nothing: ComponentType<StudioProps> = () => null;
const BottleStudio = lazy(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: Nothing })
        : import('@/components/signature/three/studio'),
);

function Studio({ query }: { query: URLSearchParams }) {
    const isClient = useIsClient();
    const gender = query.get('studio') === 'men' ? 'men' : 'women';
    const tier = query.get('tier') === 'high' ? 'high' : 'low';
    const angle = Number(query.get('angle') ?? 0);
    const backdrop = query.get('bg') ?? 'none';

    return (
        <main
            data-gender={gender}
            className={
                backdrop === 'ombre'
                    ? 'h-screen bg-ivory-50 ombre'
                    : backdrop === 'paper'
                      ? 'h-screen bg-ivory-50'
                      : 'h-screen'
            }
        >
            {isClient && (
                <Suspense fallback={null}>
                    <BottleStudio gender={gender} tier={tier} angle={angle} />
                </Suspense>
            )}
        </main>
    );
}

function LabHeader() {
    const { count } = useCart();

    return <SiteHeader cartCount={count} />;
}

function Lab({
    mobile,
    onlyFirstSection = false,
}: {
    mobile: MobileVariant;
    /** perf control: hero + one section, the same content as the P01b page */
    onlyFirstSection?: boolean;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const [hero] = useState(createHeroStore);
    const [replay, setReplay] = useState(0);

    return (
        <CartProvider initial={2}>
            <div className="min-h-screen bg-ivory-50 text-ink-900">
                <Intro hero={hero} rtl={locale === 'ar'} replay={replay} />
                <AnnouncementBar />
                <LabHeader />
                <ScrollStory>
                    <main>
                        <SignatureHero mobile={mobile} onState={hero.set} />

                        <section className="mx-auto grid max-w-[1360px] gap-8 px-4 py-14 [contain-intrinsic-size:auto_1600px] [content-visibility:auto] lg:px-8 lg:py-20">
                            <SectionOpener
                                index={t('store.section.index')}
                                action={
                                    <a
                                        href={`/${locale}#new`}
                                        className="inline-flex min-h-11 items-center text-sm underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                                    >
                                        {t('store.section.view_all')}
                                    </a>
                                }
                            />
                            <h2 className="-mt-4 font-display text-3xl">
                                {t('store.section.new')}
                            </h2>
                            <div
                                data-reveal-row=""
                                className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6"
                            >
                                <div className="col-span-2 grid lg:row-span-2">
                                    <SignatureCard
                                        product={products[1]}
                                        featured
                                    />
                                </div>
                                {[
                                    products[0],
                                    products[2],
                                    products[4],
                                    products[3],
                                ].map((p) => (
                                    <SignatureCard key={p.id} product={p} />
                                ))}
                            </div>
                        </section>

                        {!onlyFirstSection && (
                            <>
                                <section className="grid gap-8 pb-20 [contain-intrinsic-size:auto_1500px] [content-visibility:auto]">
                                    <div className="mx-auto grid w-full max-w-[1360px] gap-4 px-4 lg:px-8">
                                        <SectionOpener
                                            index={t('store.house.index')}
                                        />
                                        <h2 className="font-display text-3xl">
                                            {t('store.house.title')}
                                        </h2>
                                        <p className="max-w-xl text-base text-ink-600">
                                            {t('store.house.body', {
                                                size: formatNumber(
                                                    50,
                                                    locale,
                                                    'latin',
                                                ),
                                            })}
                                        </p>
                                    </div>
                                    <HouseStage products={houseProducts} />
                                </section>

                                <section className="mx-auto grid max-w-[1360px] gap-8 px-4 pb-24 [contain-intrinsic-size:auto_900px] [content-visibility:auto] lg:px-8">
                                    <SectionOpener index="04" />
                                    <h2 className="-mt-4 font-display text-3xl">
                                        {t('store.section.houses')}
                                    </h2>
                                    <div
                                        data-reveal-row=""
                                        className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6"
                                    >
                                        {[
                                            products[4],
                                            products[3],
                                            products[0],
                                            products[2],
                                        ].map((p, i) => (
                                            <SignatureCard
                                                key={`${p.id}-${i}`}
                                                product={p}
                                            />
                                        ))}
                                    </div>
                                </section>
                            </>
                        )}
                    </main>
                </ScrollStory>
                <DevPanel onReplayIntro={() => setReplay((r) => r + 1)} />
            </div>
        </CartProvider>
    );
}

export default function SignatureLab() {
    const { url } = usePage();
    const query = new URLSearchParams(url.split('?')[1] ?? '');

    return (
        <ExperienceProvider storage={labExperienceStorage}>
            <Head title="P01c" />
            {query.has('studio') ? (
                <Studio query={query} />
            ) : (
                <Lab
                    mobile={query.get('mobile') === 'snap' ? 'snap' : 'tap'}
                    onlyFirstSection={query.get('sections') === '1'}
                />
            )}
        </ExperienceProvider>
    );
}
