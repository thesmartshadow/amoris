// P10a-fixes #2 (design lab, local only): the collection header's ombré, OLD vs C. Both are drawn
// by the production components on the real pages: `?edge=ombre` (shared by the server in the
// local environment only) switches the store to C, `?tier=` pins the night's tier (high / mid =
// the live 3D bottle, low = the stills). Lab copy, not store copy.
import { Head, usePage } from '@inertiajs/react';
import { MiddotLabel } from '@/components/brand/middot-label';
import '../../../css/design-lab.css';

const variants = [
    {
        edge: null,
        name: 'OLD — the current fade',
        note: 'Field → ivory with the stops mixed through ivory’s hue: grey / mauve midtones; the bottle stands in the fade.',
    },
    {
        edge: 'ombre',
        name: 'C — Ombré',
        note: 'Pre-computed OKLCH stops, one hue per gender, lightness eased up, chroma eased down to a tinted paper; ≤ 2 % grain. The bottle stands wholly on the dark field, on a floor; the band starts below it and flows into the listing.',
    },
] as const;

const pages = [
    { path: 'collections/men', label: 'Men' },
    { path: 'collections/women', label: 'Women' },
    { path: 'collections/unisex', label: 'Unisex (always the DOM field)' },
    { path: '', label: 'Home — the paper sections’ band' },
] as const;

const tiers = [
    { tier: 'high', label: '3D high' },
    { tier: 'mid', label: '3D mid' },
    { tier: 'low', label: 'stills' },
] as const;

export default function EdgeLab() {
    const { locale } = usePage<{ locale: string }>().props;
    const locales = [locale, locale === 'ar' ? 'en' : 'ar'];
    const href = (
        l: string,
        path: string,
        edge: string | null,
        tier: string,
    ) => {
        const q = new URLSearchParams({ tier });
        if (edge) {
            q.set('edge', edge);
        }

        return `/${l}${path ? `/${path}` : ''}?${q.toString()}`;
    };

    return (
        <>
            <Head title="Header ombré — OLD / C" />
            <main className="min-h-svh bg-ivory-50 px-4 py-12 text-ink-900 lg:px-12">
                <MiddotLabel className="text-sm text-foil-ink">
                    P10a-fixes · design lab
                </MiddotLabel>
                <h1 className="mt-2 font-display text-3xl font-medium lg:text-5xl">
                    Header ombré
                </h1>
                <p className="mt-4 max-w-[60ch] text-base leading-[1.8] text-ink-600">
                    The same pages, the old fade and variant C. Reduced motion
                    draws the stills. C also recolours the product cards’
                    backdrops and the pour between pages.
                </p>
                <div className="mt-10 grid gap-10 lg:grid-cols-2">
                    {variants.map((v) => (
                        <section
                            key={v.name}
                            className="border-t border-foil-500 pt-6"
                        >
                            <h2 className="font-display text-2xl">{v.name}</h2>
                            <p className="mt-2 max-w-[56ch] text-base leading-[1.8] text-ink-600">
                                {v.note}
                            </p>
                            <ul className="mt-6 grid gap-4">
                                {pages.map((p) => (
                                    <li key={p.label}>
                                        <div className="text-base font-medium">
                                            {p.label}
                                        </div>
                                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                            {locales.map((l) =>
                                                tiers.map((t) => (
                                                    <a
                                                        key={`${l}-${t.tier}`}
                                                        href={href(
                                                            l,
                                                            p.path,
                                                            v.edge,
                                                            t.tier,
                                                        )}
                                                        className="underline decoration-foil-ink underline-offset-4"
                                                    >
                                                        {l.toUpperCase()} ·{' '}
                                                        {t.label}
                                                    </a>
                                                )),
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            </main>
        </>
    );
}
