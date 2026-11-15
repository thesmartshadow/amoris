// Direction 1 — The Two Boxes: the navy and wine boxes side by side, joined by
// the spine — drawn as the box's fold (foil fold lines, tuck-slot dielines) and
// carrying the third choice, «للجنسين». Each panel is one link to its collection.
import { usePage } from '@inertiajs/react';
import { MonogramDraw } from '@/components/brand/monogram-draw';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { collection } from '@/routes/store';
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

const stretched =
    "after:absolute after:inset-0 after:content-[''] focus-visible:after:outline focus-visible:after:outline-1 focus-visible:after:-outline-offset-8 focus-visible:after:outline-foil-500";

function BoxPanel({ panel }: { panel: Panel }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            className={cn(
                panel.field,
                'group relative grid content-between gap-6 overflow-hidden p-4 text-ivory-50 lg:min-h-[34rem] lg:gap-8 lg:p-12',
            )}
        >
            <div className="grid justify-items-start gap-3 lg:gap-4">
                <MiddotLabel className="text-sm text-foil-500">
                    {t(`store.collections.${panel.gender}`)}
                </MiddotLabel>
                <h2 className="font-display text-2xl font-medium text-balance lg:text-5xl">
                    {t(panel.title)}
                </h2>
                <p className="max-w-md text-base text-ivory-100 max-lg:hidden">
                    {t(panel.body)}
                </p>
                <Button
                    asChild
                    tone="field"
                    className="mt-1 px-5 focus-visible:outline-none lg:px-8"
                >
                    <a
                        href={collection.url({ locale, gender: panel.gender })}
                        className={stretched}
                    >
                        {t(panel.cta)}
                    </a>
                </Button>
            </div>
            <div
                aria-hidden="true"
                className={cn(
                    'flex items-end gap-4 text-ivory-100',
                    panel.gender === 'men' ? 'justify-start' : 'justify-end',
                    'transition-transform duration-(--dur-3) ease-out group-focus-within:-translate-y-2 group-hover:-translate-y-2 motion-reduce:transition-none max-lg:hidden',
                )}
            >
                {panel.bottles.map((shape, i) => (
                    <PlaceholderBottle
                        key={shape + i}
                        shape={shape}
                        className={cn(
                            'w-auto opacity-80',
                            i === 1 ? 'h-44' : 'h-36',
                        )}
                    />
                ))}
            </div>
        </div>
    );
}

/** Tuck-slot marks from the packaging dieline (top and bottom rectangles across the spine).
 *  The middle slot is the «للجنسين» button itself, so the two never collide. */
function TuckSlots() {
    const slot =
        'absolute inset-x-[18%] h-10 border border-line-on-field opacity-60';

    return (
        <span aria-hidden="true" className="max-lg:hidden">
            <span className={`${slot} top-[14%]`} />
            <span className={`${slot} bottom-[12%]`} />
        </span>
    );
}

export function TwoBoxesHero() {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <section className="grid grid-cols-2 lg:grid-cols-[13fr_var(--spine)_13fr]">
            <h1 className="sr-only">{t('store.hero.heading')}</h1>
            <BoxPanel panel={panels[0]} />
            <div
                data-gender="unisex"
                className="relative col-span-2 row-start-2 flex items-center justify-between gap-3 border-y border-foil-500/60 bg-ink-900 px-4 py-2 text-foil-500 lg:col-span-1 lg:row-start-auto lg:flex-col lg:justify-center lg:gap-8 lg:border-x lg:border-y-0 lg:px-0 lg:py-10"
            >
                <TuckSlots />
                <MonogramDraw className="relative h-8 w-auto bg-ink-900 lg:h-10 lg:py-1" />
                <Button
                    asChild
                    tone="field"
                    variant="secondary"
                    className="relative z-10 border-foil-500 bg-ink-900 px-4 lg:w-[calc(100%+1.5rem)] lg:px-0"
                >
                    <a
                        href={collection.url({ locale, gender: 'unisex' })}
                        aria-label={t('store.hero.browse_unisex')}
                    >
                        {t('store.collections.unisex')}
                    </a>
                </Button>
                <span
                    lang="en"
                    className="relative bg-ink-900 label-caps text-sm text-foil-500 lg:py-1"
                >
                    {t('store.hero.index')}
                </span>
            </div>
            <BoxPanel panel={panels[1]} />
        </section>
    );
}
