// AMORIS Night — the scenes' DOM (P01d STORYBOARD v3, promoted in P04): the S2 hero (two
// worlds), S3 story and S4 Collection on the fixed canvas, and the collection page the pour
// lands on. On LOW / reduced (or when S3/S4 are not in lab order) the scenes render their
// stills + DOM. Shop surfaces (cards) stay calm.
import { BrandName } from '@/components/store/brand-name';
import { router, usePage } from '@inertiajs/react';
import { ArrowLeftIcon } from 'lucide-react';
import type { PointerEvent, Ref } from 'react';
import { useLayoutEffect, useRef } from 'react';
import type { NightStore } from '@/components/night/store';
import type { BottleGender } from '@/components/signature/three/materials';
import { ListingBody } from '@/components/store/listing/listing-body';
import { useIsClient } from '@/lib/client-only';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type {
    CollectionSection,
    ListingProps,
    StoreCard as Card,
    StorySection,
} from '@/types/store';
import { useHeaderEdge } from './header-edge';
import type { NightPageContext } from './night-page';
import { useNightStore, useOptionalNightStore } from './stage';

/** Words as inline-blocks: the film reveals them one by one; Arabic letters are never split. */
function Words({ text }: { text: string }) {
    return text.split(' ').map((word, i) => (
        <span key={i}>
            {i > 0 && ' '}
            <span data-night-word="" className="inline-block">
                {word}
            </span>
        </span>
    ));
}

/** The collection title, word by word (each word moves whole: Arabic never splits). */
function TitleWords({ text }: { text: string }) {
    return text.split(' ').map((word, i) => (
        <span key={i}>
            {i > 0 && ' '}
            <span data-title-word="" className="inline-block">
                {word}
            </span>
        </span>
    ));
}

function World({
    gender,
    store,
    context,
}: {
    gender: BottleGender;
    store: NightStore;
    context: NightPageContext;
}) {
    const t = useT();

    return (
        <div
            data-gender={gender}
            className={cn(
                // phones (critic P04 D5): both worlds share the hero's rows (subgrid), so the
                // headlines start on one line and the CTAs sit on another, whatever the wrap
                'relative px-4 pb-8 max-lg:row-span-3 max-lg:grid max-lg:grid-rows-subgrid max-lg:gap-y-4 lg:flex lg:flex-col lg:justify-between lg:gap-4 lg:px-12 lg:pt-[calc(7rem+var(--announce-h,0px))] lg:pb-14',
                // each world's text hugs its outer edge; the bottles own the middle
                gender === 'women' && 'items-end max-lg:justify-items-end',
            )}
        >
            {/* the two lines are one sentence: read once, by the hero's h2 (owner, P05) */}
            <p
                aria-hidden
                data-display-heading=""
                className={cn(
                    'w-max max-w-[min(15rem,30vw)] font-display text-[clamp(1.25rem,2.8vw,2.5rem)] leading-[1.3] font-medium text-balance text-ivory-50 max-lg:row-start-2 max-lg:max-w-[40vw] max-lg:self-start [@media(max-height:31rem)]:max-w-[28vw]',
                    // each world's text aligns to its outer edge, so the two columns mirror
                    gender === 'women' ? 'text-end' : 'text-start',
                )}
            >
                <Words text={t(`store.night.${gender}.title`)} />
            </p>
            <a
                data-night-cue=""
                href={context.hrefs[gender]}
                onClick={(e) => context.go(e, gender)}
                onPointerEnter={(e) =>
                    router.prefetch(
                        e.currentTarget.href,
                        {},
                        { cacheFor: '30s' },
                    )
                }
                onFocus={() => {
                    store.focus = gender;
                    store.wake();
                }}
                onBlur={() => {
                    store.focus = null;
                    store.wake();
                }}
                // P04 (critic r3 §3.5): a wrapped label stays centred
                className="inline-flex min-h-11 w-max max-w-full items-center justify-center border border-foil-500 px-5 text-center text-sm text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500 max-lg:row-start-3 max-lg:min-w-[8.5rem] lg:px-7"
            >
                {t(`store.night.${gender}.cta`)}
            </a>
        </div>
    );
}

/** S2: the two worlds. A finger swipes between them (pan-y keeps vertical scroll native). */
export function NightHero({ context }: { context: NightPageContext }) {
    const t = useT();
    const store = useNightStore();
    const last = useRef({ x: 0, t: 0 });

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        const x = e.clientX / window.innerWidth;
        // the world under the pointer carries the reader through the story
        const pointed: BottleGender = x > 0.5 === store.rtl ? 'men' : 'women';
        if (pointed !== context.storyGender) {
            context.setStoryGender(pointed);
            store.storyGender = pointed;
            // round 4: a finger dragging the seam across feels the worlds change (Android;
            // iOS has no Vibration API, it degrades to nothing)
            if (e.pointerType === 'touch') {
                try {
                    navigator.vibrate?.(8);
                } catch {
                    // not allowed: no haptic
                }
            }
        }
        const now = performance.now();
        const dt = Math.max(1, now - last.current.t) / 1000;
        const vx = (x - last.current.x) / dt;
        last.current = { x, t: now };
        store.pointer = {
            x,
            y: 1 - e.clientY / window.innerHeight,
            vx: Math.max(-3, Math.min(3, vx)),
            t: now,
        };
        store.wake();
    };

    return (
        <section
            ref={context.heroRef}
            data-scene="hero"
            aria-labelledby="night-hero-title"
            onPointerMove={onPointerMove}
            onPointerLeave={() => {
                store.pointer = null;
                store.wake();
            }}
            // round 4: on release the seam stays open toward the world the finger chose
            onPointerUp={(e) => {
                if (e.pointerType === 'touch') {
                    store.focus = context.storyGender;
                    store.pointer = null;
                    store.wake();
                }
            }}
            onPointerCancel={() => {
                store.pointer = null;
                store.wake();
            }}
            // the hero's words leave as the story bottle takes the centre (first 10 %)
            style={{
                opacity:
                    'clamp(0, calc(1 - var(--night-story, 0) * 10 - var(--night-hero, 0) * 10), 1)',
            }}
            className="relative grid h-svh touch-pan-y grid-cols-2 overflow-x-clip max-lg:grid-rows-[1fr_auto_auto]"
        >
            {/* the page's one h1 (spec §3 main heading), for readers and search engines */}
            <h1 id="night-hero-title" className="sr-only">
                {t('store.hero.heading')}
            </h1>
            {/* the two worlds' headline as ONE heading (owner, P05): screen readers hear one
                sentence; the visible lines below are its picture. The pour back focuses it. */}
            <h2 id="night-worlds-title" tabIndex={-1} className="sr-only">
                {`${t('store.night.men.title')} ${t('store.night.women.title')}`}
            </h2>
            <World gender="men" store={store} context={context} />
            <World gender="women" store={store} context={context} />
            <p
                data-night-cue=""
                lang="en"
                dir="ltr"
                aria-hidden
                // round 4b: on wide screens the label is the box's spine print, set
                // vertically inside the seam (the scene keeps it centred on the moving spine)
                className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center font-label text-[0.6875rem] tracking-[0.24em] text-ivory-50/80 uppercase max-lg:text-[0.625rem] max-lg:tracking-[0.18em] [@media(max-height:31rem)]:top-16 [@media(max-height:31rem)]:text-[0.5625rem] [@media(max-height:31rem)]:tracking-[0.12em]" // design-ok: latin-only label
            >
                <span
                    // the narrow vertical print moves with the seam (the full-width row would
                    // widen the page)
                    ref={(el) => {
                        store.seamLabel = el;
                    }}
                    className="[writing-mode:vertical-rl]"
                >
                    {t('store.night.label')}
                </span>
            </p>
        </section>
    );
}

const BRAND_LABEL =
    'font-label text-[0.6875rem] tracking-[0.24em] text-foil-500 uppercase'; // design-ok: latin-only brand label

/** S4 card on the field: the plinth is the picture; text on navy (StoreCard is for paper). */
function NightCard({ product }: { product: Card }) {
    const t = useT();
    const format = useFormat();
    const size = product.sizes[0];

    return (
        <article
            data-gender={product.gender}
            // §7 gender coding: the card takes its world's field, a --g-line top hairline and a
            // text chip (colour is never the only signal)
            className={cn(
                'relative grid gap-1 border border-t-2 border-line-on-field border-t-(--g-line) p-4 text-ivory-50 [@media(max-height:31rem)]:p-2',
                product.gender === 'women' ? 'bg-wine-950' : 'bg-navy-950',
            )}
        >
            <p className="text-xs text-ivory-50/80">
                <span aria-hidden>·</span>
                {t(`store.collections.${product.gender}`)}
                <span aria-hidden>·</span>
            </p>
            {/* the Latin brand keeps its direction but aligns with the card's (RTL) start */}
            <p className={BRAND_LABEL}>
                <BrandName name={product.brand} />
            </p>
            <h3 className="font-display text-lg leading-[1.4]">
                <a
                    href={product.href}
                    className="outline-none after:absolute after:inset-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                >
                    <bdi>{product.name}</bdi>
                </a>
            </h3>
            {size && (
                <>
                    <p className="text-sm text-ivory-50/80 [@media(max-height:31rem)]:hidden">
                        <span aria-hidden>·</span>
                        {t('store.night.story.b.meta', {
                            size: format.number(size.ml),
                        })}
                        <span aria-hidden>·</span>
                    </p>
                    <p className="price text-base">
                        {format.price(size.price)}
                    </p>
                </>
            )}
        </article>
    );
}

const HEADING =
    'mb-3 font-display text-[clamp(1.5rem,3vw,2.5rem)] leading-[1.3] font-medium';

function blockClass(live: boolean) {
    // phones: the chapter text sits on a solid navy band across the width, never on the
    // bottle's print (the 3D fills the narrow frame)
    return cn(
        live ? 'absolute' : 'relative',
        'max-w-[min(26rem,80vw)] px-4 max-lg:inset-x-0 max-lg:max-w-none max-lg:border-y max-lg:border-line-on-field max-lg:bg-navy-950 max-lg:py-5 lg:px-12',
        // LOW / reduced: a navy band with the chapter's still at a readable size
        !live &&
            'lg:max-w-[min(36rem,45vw)] lg:border lg:border-line-on-field lg:bg-navy-950 lg:p-6',
    );
}

/** LOW / reduced: each chapter shows its still (rendered from the same camera keys) */
function Still({
    name,
    live,
}: {
    name: 'a' | 'b' | 'c' | 's4';
    live: boolean;
}) {
    const { locale } = usePage().props;
    if (live) {
        return null;
    }

    return (
        <img
            src={`/images/amoris/night/story-${locale === 'ar' ? 'ar' : 'en'}-${name}.avif`}
            alt=""
            loading="lazy"
            decoding="async"
            width={1280}
            height={800}
            className="mb-4 aspect-[16/10] w-full border border-line-on-field object-cover"
        />
    );
}

/** S3 (STORYBOARD v3): transparent text over the fixed canvas; nothing pinned. Each chapter's
 *  text sits where its camera hold is. The notes are a real <dl> from the story product; on a
 *  live canvas the scene anchors each group to the monogram, otherwise it stays in flow. */
export function StoryScene({
    section,
    context,
}: {
    section: StorySection;
    context: NightPageContext;
}) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const store = useNightStore();
    const live = context.liveStory;
    // the notes follow the story bottle; without a canvas the stills show the men's bottle,
    // so the notes must too (they are product facts, never mixed)
    const noteGender: BottleGender = live ? context.storyGender : 'men';
    const notes =
        section.notes[noteGender] ?? section.notes.men ?? section.notes.women;
    const ml = notes?.product.sizes[0]?.ml;
    const size = ml === undefined ? null : format.number(ml);
    const hasNotes =
        notes !== null &&
        (notes.top.length > 0 ||
            notes.heart.length > 0 ||
            notes.base.length > 0);
    // the notes are anchored to the 3D monogram on wide screens; on phones they stay in flow
    // client only: the server (and hydration) render the in-flow notes, the anchored labels
    // follow on the client (the page lays out live from the server on since P04)
    const isClient = useIsClient();
    const anchored =
        live && isClient && window.matchMedia('(min-width: 1024px)').matches;
    const place = (where: string) => (live ? where : '');
    const block = blockClass(live);
    const shown = new Set(section.chapters);

    return (
        <section
            ref={context.storyRef as Ref<HTMLElement>}
            data-scene="story"
            className={cn(
                'relative',
                live ? 'h-[320vh]' : 'grid gap-12 bg-navy-950 py-16 lg:gap-20',
            )}
            aria-label={section.title}
        >
            {shown.has('shoulder') && (
                <div
                    className={cn(
                        block,
                        place('end-0 top-[16vh]'),
                        !live && 'lg:justify-self-end',
                    )}
                >
                    <Still name="a" live={live} />
                    <h2 className={HEADING}>
                        {t('store.night.story.a.title')}
                    </h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('store.night.story.a.body')}
                    </p>
                </div>
            )}
            {shown.has('base') && (
                <div className={cn(block, place('start-0 top-[80vh]'))}>
                    <Still name="b" live={live} />
                    <h2 className={HEADING}>
                        {t('store.night.story.b.title')}
                    </h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('store.night.story.b.body')}
                    </p>
                    {size && (
                        <p className="mt-2 text-sm text-foil-500">
                            <span aria-hidden>·</span>
                            {t('store.night.story.b.meta', { size })}
                            <span aria-hidden>·</span>
                        </p>
                    )}
                </div>
            )}
            {shown.has('notes') && (
                <div
                    className={cn(
                        block,
                        // phones: below the monogram the notes build, never over it
                        place('start-0 top-[160vh] max-lg:top-[215vh]'),
                        !live && 'lg:justify-self-end',
                    )}
                >
                    <Still name="c" live={live} />
                    <h2 className={HEADING}>
                        {t('store.night.story.c.title')}
                    </h2>
                    <p className="text-base leading-[1.8] text-ivory-50/90">
                        {t('store.night.story.c.body')}
                    </p>
                    {hasNotes && notes && (
                        <dl
                            className={cn(
                                'mt-4 grid gap-2 text-sm',
                                anchored &&
                                    'pointer-events-none fixed inset-0 z-10 m-0 block',
                            )}
                        >
                            {(['top', 'heart', 'base'] as const).map((key) => (
                                <div
                                    key={key}
                                    ref={(el) => {
                                        store.labels[key] = anchored
                                            ? el
                                            : null;
                                    }}
                                    // anchored: the scene writes physical px; the row reads
                                    // leader · term · value in the page's direction (anchors on
                                    // the frame's end side: left in Arabic, so that row is
                                    // pulled left of it)
                                    style={
                                        anchored
                                            ? {
                                                  position: 'absolute',
                                                  top: 0,
                                                  left: 0,
                                              }
                                            : undefined
                                    }
                                    className={cn(
                                        'flex items-baseline gap-2',
                                        anchored &&
                                            'opacity-0 will-change-transform',
                                        anchored &&
                                            locale === 'ar' &&
                                            '-translate-x-full',
                                        notes[key].length === 0 && 'hidden',
                                    )}
                                >
                                    {/* a <dl> group holds dt + dd only: the leader and the
                                        middot are the term's pseudo-elements */}
                                    <dt
                                        className={cn(
                                            "flex items-baseline gap-2 text-foil-500 after:content-['·']",
                                            anchored &&
                                                "before:h-px before:w-6 before:self-center before:bg-foil-500 before:content-['']",
                                        )}
                                    >
                                        {t(`store.night.notes.${key}`)}
                                    </dt>
                                    <dd className="text-ivory-50">
                                        {notes[key].join(
                                            locale === 'ar' ? '، ' : ', ',
                                        )}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            )}
        </section>
    );
}

/** S4: the AMORIS Collection — house bottles on plinths. Round 4 (critic r4 D1): at rest
 *  nothing sits on a bottle. Desktop: the copy in the end column above the plinths, each
 *  card on its plinth's front face. Phones: one band at the bottom, bottles framed above. */
export function CollectionScene({
    section,
    context,
}: {
    section: CollectionSection;
    context: NightPageContext;
}) {
    const t = useT();
    const format = useFormat();
    const store = useNightStore();
    const live = context.liveStory;
    const ml = section.products[0]?.sizes[0]?.ml;
    const plinthHover = (gender: string) => {
        const g: BottleGender | null =
            gender === 'men' || gender === 'women' ? gender : null;

        return {
            onPointerEnter: () => {
                store.plinth = g;
                store.wake();
            },
            onPointerLeave: () => {
                store.plinth = null;
                store.wake();
            },
            onFocus: () => {
                store.plinth = g;
                store.wake();
            },
            onBlur: () => {
                store.plinth = null;
                store.wake();
            },
        };
    };

    return (
        <section
            ref={context.collectionRef as Ref<HTMLElement>}
            data-scene="s4"
            className={cn('relative', live ? 'h-[150vh]' : 'bg-navy-950 pb-16')}
            aria-labelledby={`night-collection-${section.id}`}
        >
            <div
                className={cn(
                    live
                        ? 'absolute inset-x-0 bottom-0 lg:inset-x-auto lg:end-0 lg:top-[64vh] lg:bottom-auto [@media(max-height:31rem)]:inset-x-auto [@media(max-height:31rem)]:end-0 [@media(max-height:31rem)]:w-[22rem] [@media(max-height:31rem)]:border-s'
                        : 'relative',
                    // short landscape screens: a compact band (critic r4c D2)
                    'px-4 max-lg:border-t max-lg:border-line-on-field max-lg:bg-navy-950 max-lg:pt-5 max-lg:pb-24 lg:px-12 [@media(max-height:31rem)]:pt-3 [@media(max-height:31rem)]:pb-16',
                )}
            >
                <div className="lg:mx-auto lg:max-w-4xl">
                    <Still name="s4" live={live} />
                </div>
                <div className={cn('lg:max-w-[16rem]', !live && 'lg:ms-auto')}>
                    <h2
                        id={`night-collection-${section.id}`}
                        className={cn(
                            HEADING,
                            '[@media(max-height:31rem)]:mb-2 [@media(max-height:31rem)]:text-xl',
                        )}
                    >
                        {section.title}
                    </h2>
                    {(section.subtitle || ml !== undefined) && (
                        <p className="mb-6 text-base text-ivory-50/90 lg:mb-0 lg:max-w-[22ch] [@media(max-height:31rem)]:hidden">
                            {section.subtitle ??
                                t('store.night.collection.body', {
                                    size: format.number(ml ?? 0),
                                })}
                        </p>
                    )}
                </div>
                <ul
                    className={cn(
                        'grid grid-cols-2 gap-4',
                        live
                            ? 'lg:hidden'
                            : 'lg:mx-auto lg:mt-8 lg:max-w-4xl lg:gap-[24vw]',
                    )}
                >
                    {section.products.map((p) => (
                        <li
                            key={p.id}
                            {...plinthHover(p.gender)}
                            className={cn(
                                p.gender === 'women' && 'col-start-2',
                            )}
                        >
                            <NightCard product={p} />
                        </li>
                    ))}
                </ul>
            </div>
            {live && (
                <ul className="absolute inset-x-0 bottom-[4vh] max-lg:hidden">
                    {section.products.map((p) => (
                        <li
                            key={p.id}
                            {...plinthHover(p.gender)}
                            // under its bottle: the plinths sit at ≈ 1/3 and 2/3 of the width
                            // at the S4 rest (the scene mirrors with the locale, so the logical
                            // start offset holds in both)
                            className={cn(
                                'absolute bottom-0 w-72',
                                p.gender === 'women'
                                    ? 'start-[calc(67%-9rem)]'
                                    : 'start-[calc(33%-9rem)]',
                            )}
                        >
                            <NightCard product={p} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

/** The collection a pour lands on: its header is drawn by the canvas (the pour becomes it);
 *  paper below. Shop surface: calm motion only. P10a-fixes #2 (lab until the owner chooses):
 *  OLD = the ombré fade · C' = an OKLCH ombré band onto ivory · D = no page gradient — a flat
 *  field, the bottle on a same-hue floor with a soft reflection, a straight cut + foil hairline. */
export function CollectionPageBody({
    gender,
    listing,
    context,
}: {
    gender: BottleGender | 'unisex';
    /** P05: the collection is a full listing (filters, sort, load more) */
    listing: ListingProps;
    context: NightPageContext | null;
}) {
    const t = useT();
    const edge = useHeaderEdge();
    const store = useOptionalNightStore();
    // without a canvas (LOW / reduced / unisex) the header draws its own field over paper
    const live = context?.live === true && gender !== 'unisex';
    const c = edge === 'ombre';
    const d = edge === 'flat';
    const bottle = gender !== 'unisex';
    const band = useRef<HTMLDivElement>(null);

    // C': the canvas draws the band where the DOM's is (page px at scroll 0)
    useLayoutEffect(() => {
        const el = band.current;
        if (!c || !store || !el) {
            return;
        }
        const measure = () => {
            const r = el.getBoundingClientRect();
            store.band = {
                top: r.top + window.scrollY,
                bottom: r.bottom + window.scrollY,
            };
            store.wake();
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        window.addEventListener('resize', measure);
        // the canvas's band scrolls with the page: draw a frame on every scroll
        const wake = () => store.wake();
        window.addEventListener('scroll', wake, { passive: true });

        return () => {
            ro.disconnect();
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', wake);
            store.band = null;
        };
    }, [c, store]);

    // D: the live stage scrolls with its header (a plain header: the cut never crosses the
    // bottle); OLD / C' keep the paper sliding over the still night
    useLayoutEffect(() => {
        if (!d || !live) {
            return;
        }
        // the canvas mounts with the stage (after this page's effects): find it on each frame
        const canvas = () =>
            document.querySelector<HTMLElement>('[data-night-canvas]');
        let frame = 0;
        const follow = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const el = canvas();
                if (el) {
                    el.style.transform = `translate3d(0, ${-window.scrollY}px, 0)`;
                }
            });
        };
        follow();
        window.addEventListener('scroll', follow, { passive: true });

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', follow);
            const el = canvas();
            if (el) {
                el.style.transform = '';
            }
        };
    }, [d, live]);

    return (
        <div data-gender={gender} className={cn(!live && 'bg-ivory-50')}>
            <header
                className={cn(
                    // P06 step 0: 38 svh below lg (was 55) so the first products show in the first
                    // screen; the title sits in the coloured part above the ombré's clear end
                    'relative flex h-[78svh] flex-col justify-end gap-4 px-4 pb-[30svh] max-lg:h-[38svh] max-lg:pb-[14svh] lg:px-12',
                    edge === 'fade' && !live && 'ombre',
                    // §7 unisex = ink field + foil line: the box's foil lip where the pour
                    // meets the paper (critic P04 D6)
                    edge === 'fade' &&
                        !bottle &&
                        'border-b-[1.5px] border-foil-500/70',
                    // C': the bottle on the field, the band (64 / 96 px) below it
                    c && bottle && 'max-lg:h-[46svh] max-lg:pb-[108px]',
                    c &&
                        !bottle &&
                        'max-lg:pb-[calc(64px+4svh)] lg:h-[52svh] lg:pb-[calc(96px+6svh)]',
                    c && !live && 'bg-(--c-field)',
                    // D (edge.ts FLAT_GEOMETRY): the field ends under the bottle's floor, on the
                    // box's straight cut and a 1px foil hairline; the reflection stays above it
                    d && 'overflow-hidden border-b border-foil-500',
                    d &&
                        bottle &&
                        'h-[66svh] pb-[18svh] max-lg:h-[39svh] max-lg:pb-[15svh]',
                    d &&
                        !bottle &&
                        'h-[36svh] pb-[8svh] max-lg:h-[26svh] max-lg:pb-[5svh]',
                    d && !live && 'bg-g-field',
                )}
            >
                {!live && bottle && (
                    <span
                        aria-hidden
                        className={cn(
                            'pointer-events-none absolute',
                            c
                                ? // as the canvas's: its base 84 / 152 px above the header's end
                                  // (band + gap); the image's base is 2 % above its bottom
                                  'end-[22.5vw] bottom-[calc(152px-0.98svh)] h-[49svh] max-lg:end-[3vw] max-lg:bottom-[calc(84px-0.54svh)] max-lg:h-[27svh]'
                                : d
                                  ? // as the canvas's: its base ≈ 5 / 3.5 svh above the cut
                                    'end-[22.5vw] bottom-[4svh] h-[49svh] max-lg:end-[3vw] max-lg:bottom-[3svh] max-lg:h-[27svh]'
                                  : 'end-[8vw] bottom-[24svh] h-[46svh] max-lg:end-[5vw] max-lg:bottom-[9svh] max-lg:h-[26svh]',
                        )}
                    >
                        <img
                            src={`/images/amoris/bottle-${gender}-front-640.avif`}
                            alt=""
                            width={640}
                            height={1560}
                            className="relative h-full w-auto"
                        />
                        {(c || d) && (
                            // its soft reflection on the field's floor (flipped at the base); the
                            // header clips it at the cut (D) / the band covers it (C')
                            <img
                                src={`/images/amoris/bottle-${gender}-front-640.avif`}
                                alt=""
                                width={640}
                                height={1560}
                                className="absolute start-0 top-[96%] h-full w-auto -scale-y-100 [mask-image:linear-gradient(to_top,black,transparent_8%)] opacity-30"
                            />
                        )}
                    </span>
                )}
                {c && (
                    // the ombré band (64 / 96 px), after the bottle (its reflection ends under it);
                    // drawn without a canvas, measured with one
                    <div
                        ref={band}
                        aria-hidden
                        data-ombre-band=""
                        className={cn(
                            'pointer-events-none absolute inset-x-0 bottom-0 h-16 lg:h-24',
                            live ? 'invisible' : 'ombre-c-band',
                        )}
                    />
                )}

                {context && (
                    <a
                        href={context.hrefs.night}
                        onClick={(e) => context.go(e, 'night')}
                        className="relative inline-flex min-h-11 w-max items-center text-sm text-ivory-50 underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                    >
                        {/* points back toward the start side: flips in RTL */}
                        <ArrowLeftIcon
                            aria-hidden
                            className="me-2 size-4 rtl:-scale-x-100"
                        />
                        {t('store.night.back')}
                    </a>
                )}
                <h1
                    tabIndex={-1}
                    data-night-title=""
                    // phones: the bottle stands at the end side of the header; the title keeps
                    // clear of its column (critic r4c D4: EN ran into it)
                    className="relative max-w-[18ch] font-display text-[clamp(1.75rem,4vw,3.5rem)] leading-[1.25] font-medium text-ivory-50 outline-none max-lg:max-w-[calc(100%-9.5rem)]"
                >
                    <TitleWords text={t(`store.night.${gender}.collection`)} />
                </h1>
            </header>
            <div className="relative bg-ivory-50 px-4 pt-6 pb-24 lg:px-12">
                <ListingBody {...listing} headingId="collection-products" />
            </div>
        </div>
    );
}
