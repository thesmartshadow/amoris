import { Head, usePage } from '@inertiajs/react';
import {
    Lockup,
    Monogram,
    MonogramFramed,
    Wordmark,
    WordmarkFragrance,
} from '@/components/brand/logo';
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

function Section({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section className="grid gap-6 border-t border-sand-300 py-10">
            <h2 className="text-lg text-ink-600">{title}</h2>
            {children}
        </section>
    );
}

export default function BrandLab() {
    const { locale } = usePage().props;
    const t = copy[locale];

    return (
        <>
            <Head title={t.title} />
            <main className="min-h-screen bg-ivory-50 px-4 py-10 text-ink-900 md:px-12">
                <h1 className="mb-6 text-2xl">{t.title}</h1>

                <Section title={t.logo}>
                    <div className="grid gap-px bg-sand-300 md:grid-cols-3">
                        <div className="grid place-items-center gap-8 field-navy px-6 py-10 text-foil-500">
                            <Lockup className="h-64 w-auto" />
                        </div>
                        <div className="grid place-items-center gap-8 field-wine px-6 py-10 text-foil-500">
                            <MonogramFramed className="h-40 w-auto" />
                            <WordmarkFragrance className="h-12 w-auto" />
                        </div>
                        <div className="grid place-items-center gap-8 bg-ivory-100 px-6 py-10 text-foil-ink">
                            <Monogram className="h-24 w-auto" />
                            <Wordmark className="h-8 w-auto" />
                        </div>
                    </div>
                </Section>

                <Section title={t.sizes}>
                    <div className="flex flex-wrap items-end gap-10 text-navy-900">
                        <Monogram className="h-6 w-auto" />
                        <Monogram className="h-8 w-auto" />
                        <Monogram className="h-12 w-auto" />
                        <Wordmark className="h-[15px] w-auto" />
                        <Wordmark className="h-6 w-auto" />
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
                                        className="h-36 w-auto text-ivory-100"
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                className="foil-sheen border border-foil-500 bg-navy-900 px-10 py-3 text-ivory-50 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                            >
                                {t.cta}
                            </button>
                            <button
                                type="button"
                                className="border border-navy-600 px-10 py-3 text-ivory-100 hover:border-foil-500"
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
                                className="grid place-items-center gap-4 border-t border-g-line bg-g-tint px-4 py-8"
                            >
                                <PlaceholderBottle
                                    shape={b.shape}
                                    className="h-48 w-auto text-g-field"
                                />
                                <figcaption className="text-sm text-ink-600">
                                    ·{t[b.gender]}·
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </Section>
            </main>
        </>
    );
}
