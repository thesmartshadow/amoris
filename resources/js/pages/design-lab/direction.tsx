// P01b design lab: one home-page direction in context (announcement, header,
// hero, then the paper catalogue row it leads into).
import { Head, usePage } from '@inertiajs/react';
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
                    <section className="mx-auto grid max-w-[1360px] gap-6 px-4 py-12 lg:px-8">
                        <div className="flex items-baseline justify-between gap-4 border-b border-sand-300 pb-3">
                            <h2 className="font-display text-2xl">
                                {t('store.section.new')}
                            </h2>
                            <a
                                href={`/${locale}#new`}
                                className="inline-flex min-h-11 items-center text-sm underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                            >
                                {t('store.section.view_all')}
                            </a>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                            {products.slice(0, 4).map((p) => (
                                <ProductCard key={p.id} product={p} />
                            ))}
                        </div>
                    </section>
                </main>
            </div>
        </>
    );
}
