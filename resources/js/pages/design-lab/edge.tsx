// P10a-fixes #2 (design lab, local only): the collection header's edge, A vs B. The variants are
// drawn by the production components (header-edge.tsx + the canvas) on the real collection pages:
// `?edge=` is shared by the server in the local environment only, `?tier=` pins the night's
// tier (high / mid = the live 3D bottle, low = the stills). Lab copy, not store copy.
import { Head, usePage } from '@inertiajs/react';
import { MiddotLabel } from '@/components/brand/middot-label';
import '../../../css/design-lab.css';

const variants = [
    {
        edge: 'cut',
        name: 'A — straight cut',
        note: 'Flat field, a clean cut at 70 % of the header with a 1px foil hairline (the box edge). The bottle crosses it and stands on the paper over a soft contact shadow.',
    },
    {
        edge: 'flap',
        name: 'B — folded flap',
        note: 'The same field ending in a shallow tuck flap from the dieline: angled shoulders (12 % of the width each), a flat bottom 16 px (phones) / 28 px (desktop) below, foil hairline along it. Same bottle rule.',
    },
] as const;

const pages = [
    { gender: 'men', label: 'Men' },
    { gender: 'women', label: 'Women' },
    { gender: 'unisex', label: 'Unisex (always the DOM field)' },
] as const;

const tiers = [
    { tier: 'high', label: 'live 3D (high)' },
    { tier: 'mid', label: 'live 3D (mid, phones)' },
    { tier: 'low', label: 'stills (low)' },
] as const;

export default function EdgeLab() {
    const { locale } = usePage<{ locale: string }>().props;
    const locales = [locale, locale === 'ar' ? 'en' : 'ar'];

    return (
        <>
            <Head title="Header edge — A / B" />
            <main className="min-h-svh bg-ivory-50 px-4 py-12 text-ink-900 lg:px-12">
                <MiddotLabel className="text-sm text-foil-ink">
                    P10a-fixes · design lab
                </MiddotLabel>
                <h1 className="mt-2 font-display text-3xl font-medium lg:text-5xl">
                    Header edge
                </h1>
                <p className="mt-4 max-w-[60ch] text-base leading-[1.8] text-ink-600">
                    The dark field no longer fades onto the paper. Reduced
                    motion draws the stills. The home's paper sections open with
                    the same edge (last link).
                </p>
                <div className="mt-10 grid gap-10 lg:grid-cols-2">
                    {variants.map((v) => (
                        <section
                            key={v.edge}
                            className="border-t border-foil-500 pt-6"
                        >
                            <h2 className="font-display text-2xl">{v.name}</h2>
                            <p className="mt-2 max-w-[56ch] text-base leading-[1.8] text-ink-600">
                                {v.note}
                            </p>
                            <ul className="mt-6 grid gap-4">
                                {pages.map((p) => (
                                    <li key={p.gender}>
                                        <div className="text-base font-medium">
                                            {p.label}
                                        </div>
                                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                            {locales.map((l) =>
                                                tiers.map((t) => (
                                                    <a
                                                        key={`${l}-${t.tier}`}
                                                        href={`/${l}/collections/${p.gender}?edge=${v.edge}&tier=${t.tier}`}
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
                                <li>
                                    <div className="text-base font-medium">
                                        Home — paper section band
                                    </div>
                                    <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                                        {locales.map((l) => (
                                            <a
                                                key={l}
                                                href={`/${l}?edge=${v.edge}`}
                                                className="underline decoration-foil-ink underline-offset-4"
                                            >
                                                {l.toUpperCase()}
                                            </a>
                                        ))}
                                    </div>
                                </li>
                            </ul>
                        </section>
                    ))}
                </div>
            </main>
        </>
    );
}
