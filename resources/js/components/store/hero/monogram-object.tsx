// Direction 3 — Monogram Object: the monogram as the object on the spine axis
// (static line-draw now; 3D in P08), minimal type, the collections below.
import { usePage } from '@inertiajs/react';
import { MonogramDraw } from '@/components/brand/monogram-draw';
import { MiddotLabel } from '@/components/brand/middot-label';
import { useT } from '@/lib/i18n';

export function MonogramObjectHero() {
    const t = useT();
    const { locale } = usePage().props;
    const collections = [
        ['men', 'store.collections.men'],
        ['women', 'store.collections.women'],
        ['unisex', 'store.collections.unisex'],
    ] as const;

    return (
        <section className="grid field-navy text-ivory-50 lg:min-h-[34rem] lg:grid-cols-[13fr_var(--spine)_13fr]">
            <div className="order-2 grid content-center gap-6 p-6 lg:order-none lg:p-12">
                <h1 className="max-w-lg font-display text-4xl leading-tight font-medium lg:text-5xl">
                    {t('store.hero.heading')}
                </h1>
                <p className="max-w-md text-lg text-ivory-100">
                    {t('store.hero.sub')}
                </p>
                <nav aria-label={t('store.hero.collections')}>
                    <ul className="flex flex-wrap gap-x-6 gap-y-2">
                        {collections.map(([gender, key]) => (
                            <li key={gender}>
                                <a
                                    href={`/${locale}#${gender}`}
                                    className="inline-flex min-h-11 items-center text-lg underline-offset-8 outline-none hover:text-foil-500 hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                                >
                                    <MiddotLabel className="[&>span[aria-hidden]]:text-foil-500">
                                        {t(key)}
                                    </MiddotLabel>
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
            <div aria-hidden="true" className="hidden justify-center lg:flex">
                <span className="w-px bg-foil-500 opacity-50" />
            </div>
            <div className="order-1 grid place-items-center p-8 text-foil-500 lg:order-none lg:p-12">
                <MonogramDraw className="h-44 w-auto lg:h-80" />
            </div>
        </section>
    );
}
