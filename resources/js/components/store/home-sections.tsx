// Paper sections of the home (spec §3): product rails, categories / brands, banners. Round 4
// (P01d): a rail is a paper page sliding over the night — entry edge = the house ombré with a
// foil lip, exit edge = a hard foil lip; one row only (phones: a 1¼-card swipe row; wide: a
// two-column first card + three), so the film resumes within a swipe.
import { Link } from '@inertiajs/react';
import { FieldEdge, useHeaderEdge } from '@/components/store/night/header-edge';
import { SectionOpener } from '@/components/store/section-opener';
import { StoreCard } from '@/components/store/store-card';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Banner, LinkListSection, ProductSection } from '@/types/store';

/** the section's number in the page, Latin like the packaging ("02") */
export function sectionIndex(n: number): string {
    return String(n).padStart(2, '0');
}

/** P04 perf: below every night scene (nothing measures their position), a section skips
 *  style / layout / paint until it nears the viewport; it stays in the accessibility tree. */
const DEFERRED =
    '[content-visibility:auto] [contain-intrinsic-size:auto_44rem]';

function PaperEdges({
    children,
    labelledBy,
    deferred = false,
}: {
    children: React.ReactNode;
    labelledBy: string;
    deferred?: boolean;
}) {
    const edge = useHeaderEdge();

    return (
        <section
            aria-labelledby={labelledBy}
            className={cn(
                'relative bg-ivory-50 pb-10 text-ink-900 lg:pb-12',
                deferred && DEFERRED,
            )}
        >
            {/* the box edge: the same foil lip as the exit edge, so the paper reads as a fold
                of the box sliding over the night, not a crop (critic r4c D3). P10a-fixes: the
                navy band ends on the header edge (cut / flap), never fading onto the paper */}
            {edge === 'fade' ? (
                <div
                    aria-hidden
                    data-paper-edge=""
                    className="h-28 border-t-[1.5px] border-foil-500/70 [background:var(--ombre-men)] max-lg:h-20"
                />
            ) : edge === 'cut' ? (
                // the cut: the paper's foil lip is the edge itself, with room before the opener
                // (critic: no empty navy strip stacking three rules)
                <div
                    aria-hidden
                    data-paper-edge=""
                    className="border-t-[1.5px] border-foil-500/70 pb-10 lg:pb-14"
                />
            ) : (
                // the flap hangs from the lip; the opener starts 40 / 56 px below its bottom
                <div
                    aria-hidden
                    data-paper-edge=""
                    data-gender="men"
                    className="border-t-[1.5px] border-foil-500/70 pb-[calc(16px+2.5rem)] lg:pb-[calc(28px+3.5rem)]"
                >
                    <div className="relative">
                        <FieldEdge edge="flap" />
                    </div>
                </div>
            )}
            {children}
            <div
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[1.5px] bg-foil-500/70"
            />
        </section>
    );
}

function Heading({
    id,
    index,
    title,
    subtitle,
}: {
    id: string;
    index: string;
    title: string;
    subtitle: string | null;
}) {
    return (
        <>
            <SectionOpener index={index} />
            <div className="-mt-3 grid gap-1">
                <h2 id={id} className="font-display text-3xl">
                    {title}
                </h2>
                {subtitle && (
                    <p className="max-w-prose text-base text-ink-600">
                        {subtitle}
                    </p>
                )}
            </div>
        </>
    );
}

export function ProductRail({
    section,
    index,
    deferred = false,
}: {
    section: ProductSection;
    index: number;
    /** after the last night scene: render lazily (content-visibility) */
    deferred?: boolean;
}) {
    const [featured, ...rest] = section.products;
    const id = `section-${section.id}`;
    // phones 1¼ cards; short landscape screens 4-up so a card fits the height
    const cell =
        'shrink-0 snap-start max-lg:w-[78%] max-lg:[@media(max-height:31rem)]:w-[22%] lg:min-w-0';

    return (
        <PaperEdges labelledBy={id} deferred={deferred}>
            <div
                data-section={section.type}
                className="mx-auto grid w-full max-w-[1360px] gap-6 px-4 lg:px-12"
            >
                <Heading
                    id={id}
                    index={sectionIndex(index)}
                    title={section.title}
                    subtitle={section.subtitle}
                />
                <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 lg:grid lg:grid-cols-5 lg:gap-6 lg:overflow-visible lg:pb-0">
                    {/* §9: never an identical 4-up row — the first card is wide (two columns)
                        with the siblings' frame height and bottle scale (critic r4d) */}
                    {featured && (
                        <li className={cn(cell, 'lg:col-span-2')}>
                            <StoreCard product={featured} wide />
                        </li>
                    )}
                    {rest.map((p) => (
                        <li key={p.id} className={cell}>
                            <StoreCard product={p} />
                        </li>
                    ))}
                </ul>
            </div>
        </PaperEdges>
    );
}

/** Categories (men / women / unisex + the owner's extra ones) or brands: words, not tiles. */
export function LinkList({
    section,
    index,
    deferred = false,
}: {
    section: LinkListSection;
    index: number;
    /** after the last night scene: render lazily (content-visibility) */
    deferred?: boolean;
}) {
    const id = `section-${section.id}`;

    return (
        <PaperEdges labelledBy={id} deferred={deferred}>
            <div
                data-section={section.type}
                className="mx-auto grid w-full max-w-[1360px] gap-6 px-4 lg:px-12"
            >
                <Heading
                    id={id}
                    index={sectionIndex(index)}
                    title={section.title}
                    subtitle={section.subtitle}
                />
                <ul className="grid border-t border-sand-300 sm:grid-cols-2 lg:grid-cols-3">
                    {section.items.map((item) => (
                        <li
                            key={item.href}
                            data-gender={item.gender ?? undefined}
                            className="border-b border-sand-300 sm:odd:border-e lg:border-e lg:[&:nth-child(3n)]:border-e-0"
                        >
                            <Link
                                href={item.href}
                                className={cn(
                                    'flex min-h-16 items-center justify-between gap-4 px-1 font-display text-xl outline-none hover:text-foil-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foil-ink sm:px-4',
                                    item.gender && 'border-s-2 border-s-g-line',
                                )}
                            >
                                <span>{item.label}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </PaperEdges>
    );
}

/** Spec §3 "main image with a title, text and button": the owner's banners, a framed image
 *  with its copy beside it (stacked on phones). Only rendered when a banner has an image. */
export function Banners({ banners }: { banners: Banner[] }) {
    const t = useT();

    return (
        <section
            aria-label={t('store.banners.label')}
            className="relative grid gap-px bg-sand-300 text-ink-900"
        >
            {banners.map((banner) => (
                <article
                    key={banner.id}
                    className="grid items-center gap-6 bg-ivory-50 px-4 py-10 lg:grid-cols-[3fr_2fr] lg:gap-12 lg:px-12"
                >
                    <picture className="block border border-sand-300 p-2">
                        {banner.mobile && (
                            <source
                                media="(max-width: 767px)"
                                srcSet={banner.mobile.srcset}
                            />
                        )}
                        <img
                            src={banner.desktop.src}
                            srcSet={banner.desktop.srcset}
                            sizes="(min-width: 1024px) 60vw, 100vw"
                            // the title is the heading beside it: the image is not described twice
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="block w-full"
                        />
                    </picture>
                    <div className="grid content-center gap-3">
                        {banner.title && (
                            <h2 className="font-display text-3xl text-balance">
                                {banner.title}
                            </h2>
                        )}
                        {banner.subtitle && (
                            <p className="max-w-prose text-base text-ink-600">
                                {banner.subtitle}
                            </p>
                        )}
                        {banner.ctaUrl && banner.ctaLabel && (
                            <a
                                href={banner.ctaUrl}
                                className="inline-flex min-h-11 w-max items-center border border-ink-900 px-5 text-sm outline-none hover:border-foil-ink hover:text-foil-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foil-ink"
                            >
                                {banner.ctaLabel}
                            </a>
                        )}
                    </div>
                </article>
            ))}
        </section>
    );
}
