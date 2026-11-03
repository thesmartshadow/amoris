// Direction 1 — The Two Boxes: the navy and wine boxes side by side, joined by
// the spine (ink field + foil line, where «للجنسين» lives). Choosing a panel is
// choosing a collection.
import { usePage } from '@inertiajs/react';
import { MonogramDraw } from '@/components/brand/monogram-draw';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Button } from '../ui/button';

type Panel = {
    gender: 'men' | 'women';
    field: string;
    title: MessageKey;
    body: MessageKey;
    cta: MessageKey;
    bottles: BottleShape[];
};

const panels: Panel[] = [
    {
        gender: 'men',
        field: 'field-navy',
        title: 'store.hero.men_title',
        body: 'store.hero.men_body',
        cta: 'store.hero.browse_men',
        bottles: ['column', 'slim', 'facet'],
    },
    {
        gender: 'women',
        field: 'field-wine',
        title: 'store.hero.women_title',
        body: 'store.hero.women_body',
        cta: 'store.hero.browse_women',
        bottles: ['flacon', 'slim', 'column'],
    },
];

function BoxPanel({ panel }: { panel: Panel }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            className={cn(
                panel.field,
                'group relative grid content-between gap-8 overflow-hidden p-6 text-ivory-50 lg:min-h-[34rem] lg:p-12',
            )}
        >
            <div className="grid max-w-md justify-items-start gap-4">
                <MiddotLabel className="text-sm text-foil-500">
                    {t(`store.collections.${panel.gender}`)}
                </MiddotLabel>
                <h2 className="font-display text-4xl font-medium lg:text-5xl">
                    {t(panel.title)}
                </h2>
                <p className="text-base text-ivory-100">{t(panel.body)}</p>
                <Button asChild tone="field">
                    <a href={`/${locale}#${panel.gender}`}>{t(panel.cta)}</a>
                </Button>
            </div>
            <div
                aria-hidden="true"
                className="flex items-end justify-end gap-4 text-ivory-100 transition-transform duration-(--dur-3) ease-out group-focus-within:-translate-y-2 group-hover:-translate-y-2 motion-reduce:transition-none"
            >
                {panel.bottles.map((shape, i) => (
                    <PlaceholderBottle
                        key={shape + i}
                        shape={shape}
                        className={cn(
                            'w-auto opacity-80',
                            i === 1 ? 'h-36 lg:h-44' : 'h-28 lg:h-36',
                        )}
                    />
                ))}
            </div>
        </div>
    );
}

export function TwoBoxesHero() {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <section className="grid lg:grid-cols-[13fr_var(--spine)_13fr]">
            <h1 className="sr-only">{t('store.hero.heading')}</h1>
            <BoxPanel panel={panels[0]} />
            <div
                data-gender="unisex"
                className="relative flex items-center justify-between gap-4 bg-ink-900 px-4 text-foil-500 max-lg:h-12 lg:flex-col lg:justify-start lg:gap-8 lg:px-0 lg:py-10"
            >
                <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-1/2 h-px bg-foil-500 opacity-50 lg:inset-x-auto lg:inset-y-0 lg:start-1/2 lg:h-auto lg:w-px"
                />
                <MonogramDraw className="relative h-7 w-auto bg-ink-900 px-1 lg:h-10 lg:px-0 lg:py-2" />
                <a
                    href={`/${locale}#unisex`}
                    className="relative bg-ink-900 px-2 text-sm text-ivory-50 underline-offset-4 outline-none hover:text-foil-500 hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500 lg:py-2"
                >
                    {t('store.collections.unisex')}
                </a>
                <span className="relative bg-ink-900 px-2 price text-xs text-foil-500 lg:mt-auto lg:py-2">
                    {t('store.hero.index')}
                </span>
            </div>
            <BoxPanel panel={panels[1]} />
        </section>
    );
}
