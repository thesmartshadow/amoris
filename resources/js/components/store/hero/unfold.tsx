// Direction 2 — Unfold: the opened box (pinstriped flaps, ivory centre with
// dieline crop ticks); a closed-box cover opens along the spine once.
import { usePage } from '@inertiajs/react';
import { Lockup } from '@/components/brand/logo';
import { useT } from '@/lib/i18n';
import { Button } from '../ui/button';

function CropTicks() {
    const tick = 'absolute size-4 border-ink-600';

    return (
        <span aria-hidden="true">
            <span className={`${tick} start-3 top-3 border-s border-t`} />
            <span className={`${tick} end-3 top-3 border-e border-t`} />
            <span className={`${tick} start-3 bottom-3 border-s border-b`} />
            <span className={`${tick} end-3 bottom-3 border-e border-b`} />
        </span>
    );
}

export function UnfoldHero() {
    const t = useT();
    const { locale } = usePage().props;
    const collections = [
        ['men', 'store.collections.men'],
        ['women', 'store.collections.women'],
        ['unisex', 'store.collections.unisex'],
    ] as const;

    return (
        <section className="relative grid lg:grid-cols-[3fr_8fr_3fr]">
            <div className="field-navy max-lg:h-10" />
            <div className="relative grid justify-items-center gap-6 bg-ivory-50 px-6 py-16 text-center lg:py-24">
                <CropTicks />
                <h1 className="max-w-2xl font-display text-4xl leading-tight font-medium text-ink-900 lg:text-5xl">
                    {t('store.hero.heading')}
                </h1>
                <p className="max-w-xl text-lg text-ink-600">
                    {t('store.hero.sub')}
                </p>
                <ul className="flex flex-wrap justify-center gap-3">
                    {collections.map(([gender, key]) => (
                        <li key={gender} data-gender={gender}>
                            <Button
                                asChild
                                variant={
                                    gender === 'men' ? 'primary' : 'secondary'
                                }
                                className="border-t-2 border-t-g-line"
                            >
                                <a href={`/${locale}#${gender}`}>{t(key)}</a>
                            </Button>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="field-navy max-lg:h-10" />
            {/* closed box: decorative cover, opens along the spine once */}
            <div
                aria-hidden="true"
                className="unfold-cover absolute inset-0 grid place-items-center field-navy text-foil-500"
            >
                <Lockup title="" className="h-56 w-auto lg:h-72" />
            </div>
        </section>
    );
}
