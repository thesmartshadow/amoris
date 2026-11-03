import { Head, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import {
    Lockup,
    Monogram,
    Wordmark,
    WordmarkFragrance,
} from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import type { BottleShape } from '@/components/brand/placeholder-bottle';
import '../../../css/design-lab.css';

const copy = {
    ar: {
        title: 'الهوية: الشعار والمواد',
        logo: 'الشعار — إعادة بناء بانتظار الملف الأصلي',
        sizes: 'أصغر الأحجام',
        fields: 'الخطوط المائلة على الحقول',
        foil: 'الذهب: خط، إطار، زر',
        cta: 'أضف إلى السلة',
        secondary: 'عرض التفاصيل',
        bottles: 'زجاجات مؤقتة على خلفيات الفئات',
        placeholder: 'صورة مؤقتة',
        tooSmall: 'صغير جداً — لا يُستخدم',
        men: 'رجالي',
        women: 'نسائي',
        unisex: 'للجنسين',
    },
    en: {
        title: 'Identity: logo and materials',
        logo: "Logo — reconstruction pending the client's vector",
        sizes: 'Minimum sizes',
        fields: 'Pinstripe fields',
        foil: 'Foil: rule, frame, button',
        cta: 'Add to cart',
        secondary: 'View details',
        bottles: 'Placeholder bottles on category backdrops',
        placeholder: 'Placeholder',
        tooSmall: 'Too small — do not use',
        men: 'Men',
        women: 'Women',
        unisex: 'Unisex',
    },
} as const;

const bottles: { shape: BottleShape; gender: 'men' | 'women' | 'unisex' }[] = [
    { shape: 'column', gender: 'men' },
    { shape: 'flacon', gender: 'women' },
    { shape: 'facet', gender: 'unisex' },
    { shape: 'slim', gender: 'men' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="grid gap-6 border-t border-sand-300 py-10">
            <h2 className="text-lg text-ink-600">{title}</h2>
            {children}
        </section>
    );
}

/** Dieline dimension line spanning exactly the measured edge (ticks at both ends). */
function Dieline({
    children,
    vertical = false,
}: {
    children: ReactNode;
    vertical?: boolean;
}) {
    return vertical ? (
        <span className="flex items-stretch gap-1 self-stretch text-xs text-ink-600">
            <span
                aria-hidden="true"
                className="relative w-2 border-y border-ink-600"
            >
                <span className="absolute inset-y-0 start-1/2 w-px bg-ink-600" />
            </span>
            <bdi dir="ltr" className="self-center price">
                {children}
            </bdi>
        </span>
    ) : (
        <span className="grid gap-1 text-xs text-ink-600">
            <span
                aria-hidden="true"
                className="relative h-2 w-full border-x border-ink-600"
            >
                <span className="absolute inset-x-0 top-1/2 h-px bg-ink-600" />
            </span>
            <bdi dir="ltr" className="text-center price">
                {children}
            </bdi>
        </span>
    );
}

export default function BrandLab() {
    const { locale } = usePage().props;
    const t = copy[locale];

    return (
        <>
            <Head title={t.title} />
            <main className="min-h-screen bg-ivory-50 px-4 py-10 text-ink-900 md:px-12">
                <h1 className="mb-6 font-display text-2xl">{t.title}</h1>

                <Section title={t.logo}>
                    <div className="grid gap-px bg-sand-300 md:grid-cols-3">
                        <div className="grid place-items-center field-navy px-6 py-10 text-foil-500">
                            <Lockup className="h-64 w-auto" />
                        </div>
                        <div className="grid place-items-center field-wine px-6 py-10 text-foil-500">
                            <Lockup className="h-64 w-auto" />
                        </div>
                        <div className="grid place-items-center bg-ivory-100 px-6 py-10 text-foil-ink">
                            <Lockup className="h-64 w-auto" />
                        </div>
                    </div>
                    <div className="grid place-items-center field-navy px-6 py-12 text-foil-500">
                        <WordmarkFragrance className="h-16 w-auto" />
                    </div>
                </Section>

                <Section title={t.sizes}>
                    <div className="flex flex-wrap items-end gap-10 text-navy-900">
                        {[24, 32, 48].map((h) => (
                            <figure key={h} className="flex gap-2">
                                <Monogram
                                    style={{ height: h }}
                                    className="w-auto"
                                />
                                <Dieline vertical>{h} px</Dieline>
                            </figure>
                        ))}
                        <figure className="grid gap-2" style={{ width: 112 }}>
                            <Wordmark className="h-auto w-full" />
                            <Dieline>112 px</Dieline>
                        </figure>
                        {/* the failing size, kept as a counter-example (DESIGN §13) */}
                        <figure
                            className="grid gap-2 opacity-40"
                            style={{ width: 96 }}
                        >
                            <Wordmark className="h-auto w-full" title="" />
                            <Dieline>96 px</Dieline>
                            <figcaption className="text-xs text-ink-900">
                                {t.tooSmall}
                            </figcaption>
                        </figure>
                    </div>
                </Section>

                <Section title={t.fields}>
                    <div className="grid gap-px md:grid-cols-2">
                        <div className="h-56 field-navy" />
                        <div className="h-56 field-wine" />
                    </div>
                </Section>

                <Section title={t.foil}>
                    <div className="grid gap-10 field-navy px-6 py-10 text-ivory-50 md:px-12">
                        <div className="h-px w-full foil" />
                        <div className="flex flex-wrap items-center gap-10">
                            <div className="foil p-px">
                                <div className="grid h-44 w-36 place-items-center bg-navy-900">
                                    <PlaceholderBottle
                                        shape="column"
                                        label={t.placeholder}
                                        className="h-36 w-auto text-ivory-100"
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                className="foil-sheen border border-foil-500 bg-foil-500 px-10 py-3 text-navy-900 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                            >
                                {t.cta}
                            </button>
                            <button
                                type="button"
                                className="border border-line-on-field px-10 py-3 text-ivory-100 hover:border-foil-500"
                            >
                                {t.secondary}
                            </button>
                        </div>
                    </div>
                </Section>

                <Section title={t.bottles}>
                    <div className="grid grid-cols-2 gap-px bg-sand-300 md:grid-cols-4">
                        {bottles.map((b) => (
                            <figure
                                key={b.shape}
                                data-gender={b.gender}
                                className="grid place-items-center gap-3 border-t border-g-line bg-g-tint px-4 py-8"
                            >
                                <PlaceholderBottle
                                    shape={b.shape}
                                    label={t.placeholder}
                                    className="h-48 w-auto text-g-field"
                                />
                                <figcaption className="grid justify-items-center gap-1">
                                    <MiddotLabel
                                        latin={locale === 'en'}
                                        className="text-sm text-ink-900"
                                    >
                                        {t[b.gender]}
                                    </MiddotLabel>
                                    <span className="text-xs text-ink-600">
                                        {t.placeholder}
                                    </span>
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </Section>
            </main>
        </>
    );
}
