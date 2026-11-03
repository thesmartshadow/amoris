import { Head, usePage } from '@inertiajs/react';
import type { CSSProperties } from 'react';
import { Monogram } from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { formatPrice } from '@/lib/format-price';
import type { DigitStyle, Locale } from '@/lib/format-price';
import '../../../css/design-lab.css';

type Pairing = {
    key: string;
    arDisplay: string;
    text: string;
    latDisplay: string;
    latHeading: string;
    price: string;
    note: string;
};

// P01a: the adopted pairing first, then the specimens it was chosen from (DESIGN.md §5).
const pairings: Pairing[] = [
    {
        key: 'Chosen', // shown as «المعتمد» on /ar
        arDisplay: 'Alexandria',
        text: 'Readex Pro',
        latDisplay: 'Josefin Sans',
        latHeading: 'Readex Pro',
        price: 'Alexandria',
        note: 'Alexandria display · Readex Pro text · Josefin caps labels · Alexandria tabular prices',
    },
    {
        key: 'A1',
        arDisplay: 'Alexandria',
        text: 'Readex Pro',
        latDisplay: 'Lexend Zetta',
        latHeading: 'Alexandria',
        price: 'Readex Pro',
        note: 'Kufi line · wide Latin labels',
    },
    {
        key: 'A2',
        arDisplay: 'Alexandria',
        text: 'Readex Pro',
        latDisplay: 'Syncopate',
        latHeading: 'Alexandria',
        price: 'Readex Pro',
        note: 'Kufi line · extended Latin caps',
    },
    {
        key: 'B',
        arDisplay: 'Reem Kufi',
        text: 'IBM Plex Sans Arabic',
        latDisplay: 'Josefin Sans',
        latHeading: 'Reem Kufi',
        price: 'IBM Plex Sans Arabic',
        note: 'Angular Kufi · Plex text',
    },
];

const copy = {
    ar: {
        title: 'عينات الخطوط',
        heading: 'عطور رجالية ونسائية من دور عالمية',
        body: 'عطر Sauvage من Dior بحجم 100 مل، بتركيز أو دو بارفان. نفحات عليا من البرغموت والفلفل، وقلب من اللافندر، وقاعدة من العنبر. التوصيل داخل العراق والدفع عند الاستلام.',
        mixed: 'عطر Sauvage من Dior بحجم 100 مل',
        card: { name: 'سوفاج', sizes: '60 · 100 · 200 مل', stock: 'متوفر' },
        labels: ['رجالي', 'نسائي', 'للجنسين'],
        small: 'الأسعار تشمل الضريبة. أجور التوصيل تُحدد حسب المحافظة.',
        prices: 'الأسعار',
        latin: 'أرقام لاتينية',
        indic: 'أرقام عربية',
        weights: 'الأوزان',
    },
    en: {
        title: 'Type specimens',
        heading: "Men's and women's perfumes from world houses",
        body: 'Sauvage by Dior, 100 ml, eau de parfum. Top notes of bergamot and pepper, a lavender heart and an amber base. Delivery across Iraq, cash on delivery.',
        mixed: 'Sauvage by Dior, 100 ml',
        card: {
            name: 'Sauvage',
            sizes: '60 · 100 · 200 ml',
            stock: 'In stock',
        },
        labels: ['Men', 'Women', 'Unisex'],
        small: 'Prices include tax. Delivery cost depends on the governorate.',
        prices: 'Prices',
        latin: 'Latin digits',
        indic: 'Arabic-Indic digits',
        weights: 'Weights',
    },
} as const;

const priceList = [185000, 92500, 1250000, 47000, 111000, 888000];

const stack = (...families: string[]) =>
    families.map((f) => `'${f}'`).join(', ') + ', sans-serif';

function ScriptBlock({ pairing, lang }: { pairing: Pairing; lang: Locale }) {
    const t = copy[lang];
    const ar = lang === 'ar';
    const heading: CSSProperties = {
        fontFamily: stack(ar ? pairing.arDisplay : pairing.latHeading),
    };
    const text: CSSProperties = {
        fontFamily: stack(pairing.text),
        fontSize: ar ? '1.08rem' : '1rem',
        lineHeight: ar ? 1.85 : 1.55,
    };
    const label: CSSProperties = { fontFamily: stack(pairing.latDisplay) };
    const price: CSSProperties = {
        fontFamily: stack(pairing.price),
        fontVariantNumeric: 'tabular-nums',
    };
    const digitStyles: DigitStyle[] = ar
        ? ['latin', 'arabic_indic']
        : ['latin'];

    return (
        <div
            lang={lang}
            dir={ar ? 'rtl' : 'ltr'}
            className="grid gap-8 border-t border-sand-300 py-8"
        >
            <h3 style={heading} className="text-3xl font-medium md:text-5xl">
                {t.heading}
            </h3>

            <div
                style={heading}
                className="flex flex-wrap gap-x-6 gap-y-2 text-xl text-ink-600"
            >
                <span className="sr-only">{t.weights}</span>
                {[300, 400, 500, 600, 700].map((w) => (
                    <span key={w} style={{ fontWeight: w }}>
                        {ar ? 'أموريس' : 'Amoris'} {w}
                    </span>
                ))}
            </div>

            <p style={text} className="max-w-[62ch] text-ink-900">
                {t.body}
            </p>

            <div className="grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr]">
                <article
                    data-gender="men"
                    className="grid gap-2 border-t border-g-line bg-g-tint p-5"
                    style={text}
                >
                    <span className="text-xs text-ink-600">
                        <bdi
                            dir="ltr"
                            lang="en"
                            style={label}
                            className="label-caps"
                        >
                            Dior
                        </bdi>
                    </span>
                    <span style={heading} className="text-2xl text-ink-900">
                        {t.card.name}
                    </span>
                    <span style={label}>
                        <MiddotLabel latin className="text-xs">
                            Eau de Parfum
                        </MiddotLabel>
                    </span>
                    <span className="text-sm text-ink-600">{t.card.sizes}</span>
                    <span
                        style={price}
                        className="text-lg font-medium text-ink-900"
                    >
                        {formatPrice(185000, lang)}
                    </span>
                    <span className="text-sm text-ink-600">{t.card.stock}</span>
                </article>

                <div className="grid gap-6" style={text}>
                    <div className="flex flex-wrap gap-8">
                        {digitStyles.map((d) => (
                            <figure key={d} className="grid gap-1">
                                <figcaption className="num-col text-sm text-ink-600">
                                    {t.prices} —{' '}
                                    {d === 'latin' ? t.latin : t.indic}
                                </figcaption>
                                {priceList.map((p) => (
                                    // units digit at the physical right in both directions
                                    <span
                                        key={p}
                                        style={price}
                                        className="num-col text-lg text-ink-900"
                                    >
                                        {formatPrice(p, lang, d)}
                                    </span>
                                ))}
                            </figure>
                        ))}
                    </div>
                    <p className="text-xl text-ink-900">{t.mixed}</p>
                    <p className="flex flex-wrap gap-4 text-sm text-ink-900">
                        {t.labels.map((l) =>
                            ar ? (
                                <MiddotLabel key={l}>{l}</MiddotLabel>
                            ) : (
                                <span key={l} style={label}>
                                    <MiddotLabel latin>{l}</MiddotLabel>
                                </span>
                            ),
                        )}
                    </p>
                    <div className="grid gap-1 text-ink-600">
                        <span className="text-xs">{t.small}</span>
                        <span className="text-[13px]">{t.small}</span>
                        <span className="text-sm">{t.small}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function TypeSpecimens() {
    const { locale } = usePage().props;
    const order: Locale[] = locale === 'ar' ? ['ar', 'en'] : ['en', 'ar'];

    return (
        <>
            <Head title={copy[locale].title} />
            <main className="min-h-screen bg-ivory-50 px-4 py-10 text-ink-900 md:px-12">
                <header className="mb-10 flex items-center gap-4">
                    <Monogram title="" className="h-10 w-auto text-foil-ink" />
                    <h1 className="font-display text-2xl">
                        {copy[locale].title}
                    </h1>
                </header>
                {pairings.map((p) => (
                    <section key={p.key} data-pairing={p.key} className="mb-16">
                        <h2
                            className="flex flex-wrap items-baseline gap-x-4 text-sm text-ink-600"
                            lang="en"
                            dir="ltr"
                        >
                            <span className="text-2xl text-ink-900">
                                {p.key}
                            </span>
                            <span>{p.note}</span>
                        </h2>
                        {order.map((l) => (
                            <ScriptBlock key={l} pairing={p} lang={l} />
                        ))}
                    </section>
                ))}
            </main>
        </>
    );
}
