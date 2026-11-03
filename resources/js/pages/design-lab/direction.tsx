// P01b design lab: one home-page direction in context (announcement, header,
// hero, then the paper catalogue row it leads into).
import { Head, usePage } from '@inertiajs/react';
import { Monogram } from '@/components/brand/logo';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { MonogramObjectHero } from '@/components/store/hero/monogram-object';
import { TwoBoxesHero } from '@/components/store/hero/two-boxes';
import { UnfoldHero } from '@/components/store/hero/unfold';
import { ProductCard } from '@/components/store/product-card';
import { SiteHeader } from '@/components/store/site-header';
import { useT } from '@/lib/i18n';
import { products } from '@/lib/store-fixtures';

type Direction = 'two-boxes' | 'unfold' | 'monogram';

const heroes = {
    'two-boxes': TwoBoxesHero,
    unfold: UnfoldHero,
    monogram: MonogramObjectHero,
} satisfies Record<Direction, () => React.JSX.Element>;

export default function DirectionLab({ direction }: { direction: Direction }) {
    const t = useT();
    const { locale } = usePage().props;
    const Hero = heroes[direction];

    return (
        <>
            <Head title={t('store.hero.heading')} />
            <div className="min-h-screen bg-ivory-50 text-ink-900">
                <AnnouncementBar />
                <SiteHeader cartCount={2} />
                <main>
                    <Hero />
                    <section className="mx-auto grid max-w-[1360px] gap-8 px-4 py-12 lg:px-8">
                        {/* section opener in the spine idiom: index + monogram on a foil hairline */}
                        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4">
                            <span className="flex items-center gap-3 text-foil-ink">
                                <Monogram title="" className="h-6 w-auto" />
                                <span lang="en" className="label-caps text-sm">
                                    {t('store.section.index')}
                                </span>
                            </span>
                            <span
                                aria-hidden="true"
                                className="h-px bg-foil-ink/50"
                            />
                            <a
                                href={`/${locale}#new`}
                                className="inline-flex min-h-11 items-center text-sm underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                            >
                                {t('store.section.view_all')}
                            </a>
                        </div>
                        <h2 className="-mt-4 font-display text-3xl">
                            {t('store.section.new')}
                        </h2>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                            <div className="col-span-2 grid lg:row-span-2">
                                <ProductCard product={products[1]} featured />
                            </div>
                            {[
                                products[0],
                                products[2],
                                products[4],
                                products[3],
                            ].map((p) => (
                                <ProductCard key={p.id} product={p} />
                            ))}
                        </div>
                    </section>
                </main>
            </div>
        </>
    );
}
