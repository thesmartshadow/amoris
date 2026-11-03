// Direction 3 — Monogram Object: the monogram as the object on the spine axis
// (static line-draw now; 3D in P08), minimal type, the collections below.
import { usePage } from '@inertiajs/react';
import { MonogramDraw } from '@/components/brand/monogram-draw';
import { Button } from '../ui/button';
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
                <h1 className="max-w-lg font-display text-4xl font-medium lg:text-5xl">
                    {t('store.hero.heading')}
                </h1>
                <p className="max-w-md text-lg text-ivory-100">
                    {t('store.hero.sub')}
                </p>
                <nav aria-label={t('store.hero.collections')}>
                    <ul className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3 [&_a]:max-sm:w-full [&_a]:max-sm:px-2">
                        {collections.map(([gender, key]) => (
                            <li key={gender}>
                                <Button
                                    asChild
                                    tone="field"
                                    variant="secondary"
                                >
                                    <a href={`/${locale}#${gender}`}>
                                        {t(key)}
                                    </a>
                                </Button>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
            <div aria-hidden="true" className="hidden justify-center lg:flex">
                <span className="w-px bg-foil-500 opacity-50" />
            </div>
            <div className="order-1 grid place-items-center p-8 text-foil-500 lg:order-none lg:p-12">
                {/* the packaging never shows the monogram unframed */}
                <div className="grid aspect-[1/1.452] h-56 place-items-center border border-foil-500 lg:h-[26rem]">
                    <MonogramDraw className="h-[40%] w-auto" />
                </div>
            </div>
        </section>
    );
}
