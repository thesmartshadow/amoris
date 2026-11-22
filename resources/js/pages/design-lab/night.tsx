// P01d design lab: "AMORIS Night" (docs/design/STORYBOARD.md), local-only. Since P04 the
// page is a thin wrapper over the production components (components/store/night/*): the lab
// fixtures are mapped to the same props the store gets from the server, and the lab adds its
// tooling on top — the dev panel, the phone HUD + telemetry (?debug=1), the measurement
// switches (?perf=, ?capture=1), ?tier=high|mid|low|auto, ?film=1|0 and ?t=<s> (freeze the film).
// None of it is imported by a store page.
import { usePage } from '@inertiajs/react';
import { lazy, Suspense, useEffect } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { configureNight } from '@/components/night/config';
import type { Film } from '@/components/night/film-driver';
import { perfConfig } from '@/components/night/perf/flags';
import { monitor } from '@/components/night/perf/monitor';
import type { NightStore } from '@/components/night/store';
import type { BottleGender } from '@/components/signature/three/materials';
import { DevPanel } from '@/components/signature/dev-panel';
import { ProductRail } from '@/components/store/home-sections';
import { NightPage } from '@/components/store/night/night-page';
import type { NightHrefs } from '@/components/store/night/night-page';
import {
    CollectionPageBody,
    CollectionScene,
    NightHero,
    StoryScene,
} from '@/components/store/night/night-sections';
import { NightStage, useStage } from '@/components/store/night/stage';
import { StoreHead } from '@/components/store/store-head';
import { useIsClient } from '@/lib/client-only';
import { houseProducts } from '@/lib/house-fixtures';
import type { HouseFixture } from '@/lib/house-fixtures';
import { useT } from '@/lib/i18n';
import { products } from '@/lib/store-fixtures';
import type { ProductFixture } from '@/lib/store-fixtures';
import { StoreLayout } from '@/layouts/store-layout';
import { labExperienceStorage } from '@/lib/motion/lab-storage';
import type {
    CollectionSection,
    ListingProps,
    ProductSection,
    StoreCard,
    StorySection,
} from '@/types/store';

declare global {
    interface Window {
        __nightStore?: NightStore;
        __nightThree?: unknown;
        __night?: { tier: string; frames: number; ready: boolean };
        __nightFilm?: Film;
        __nightQuality?: typeof monitor.quality;
        __nightStartup?: typeof monitor.startup;
    }
}

// the lab's measurement switches and capture hooks (never set by a store page)
if (typeof window !== 'undefined') {
    const { perf, debug } = perfConfig();
    configureNight({
        perf,
        capture: new URLSearchParams(location.search).has('capture'),
        lab: {
            Probe: debug
                ? lazy(() =>
                      import('@/components/night/perf/probe').then((m) => ({
                          default: m.PerfProbe,
                      })),
                  )
                : undefined,
            expose: (handles) => {
                window.__nightThree = handles;
                window.__night = {
                    tier: monitor.tier,
                    frames: 0,
                    ready: false,
                };
            },
            onFrame: (frames) => {
                if (window.__night) {
                    window.__night.frames = frames;
                }
            },
            onReady: () => {
                if (window.__night) {
                    window.__night.ready = true;
                }
                monitor.ready();
            },
            onQuality: (q) => {
                const level = q.level === 'low' ? -1 : q.level;
                monitor.quality = {
                    start: q.start ? level : monitor.quality.start,
                    level,
                    pinned: q.pinned,
                    reason: q.reason.slice(0, 60),
                    steps: q.steps,
                };
                window.__nightQuality = monitor.quality;
            },
            time: (name, ms) => {
                if (monitor.startup.length < 300) {
                    monitor.startup.push({
                        name,
                        ms,
                        at: Math.round(performance.now()),
                    });
                }
                window.__nightStartup = monitor.startup;
            },
            onFrozenFilm: (film) => {
                window.__nightFilm = film as Film;
            },
        },
    });
}

/** ?debug=1: the phone HUD + telemetry, never in the SSR bundle */
const PerfHud = lazy<ComponentType>(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: () => null })
        : import('@/components/night/perf/hud').then((m) => ({
              default: m.PerfHud,
          })),
);

function useQuery(): URLSearchParams {
    const { url } = usePage();

    return new URLSearchParams(url.split('?')[1] ?? '');
}

/** lab fixtures → the store's card payload (placeholder data until the client's sheet) */
function card(
    product: ProductFixture | HouseFixture,
    locale: 'ar' | 'en',
): StoreCard {
    return {
        id: product.id,
        slug: String(product.id),
        name: product.name[locale],
        brand: product.brand,
        house: 'house' in product,
        gender: product.gender,
        concentration: product.concentration,
        sizes: product.sizes.map((s) => ({
            ml: s.ml,
            price: s.price,
            compareAt: s.compareAt ?? null,
            inStock: s.inStock,
        })),
        inStock: product.sizes.some((s) => s.inStock),
        href: `/${locale}/design-lab/signature/product/${product.id}`,
        image: null,
    };
}

function labSections(locale: 'ar' | 'en', t: ReturnType<typeof useT>) {
    const rail: ProductSection = {
        id: 2,
        type: 'bestsellers',
        title: t('store.night.rail.title'),
        subtitle: null,
        products: [...houseProducts, ...products]
            .slice(0, 4)
            .map((p) => card(p, locale)),
    };
    const notes = (gender: BottleGender) => {
        const fixture = houseProducts.find((p) => p.gender === gender);

        return fixture
            ? { product: card(fixture, locale), ...fixture.houseNotes[locale] }
            : null;
    };
    const story: StorySection = {
        id: 3,
        type: 'night_story',
        title: t('store.section.night_story'),
        subtitle: null,
        chapters: ['shoulder', 'base', 'notes'],
        notes: { men: notes('men'), women: notes('women') },
    };
    const collection: CollectionSection = {
        id: 4,
        type: 'night_collection',
        title: t('store.night.collection.title'),
        subtitle: null,
        products: houseProducts.map((p) => card(p, locale)),
    };

    return { rail, story, collection };
}

function Night() {
    const { locale, collection } = usePage<{ collection?: BottleGender }>()
        .props;
    const t = useT();
    const query = useQuery();
    const isClient = useIsClient();
    const { store, tier } = useStage();
    useEffect(() => {
        if (tier !== null) {
            monitor.tier = tier;
        }
    }, [tier]);
    const lang = locale === 'ar' ? 'ar' : 'en';
    const hrefs: NightHrefs = {
        night: `/${locale}/design-lab/night`,
        men: `/${locale}/design-lab/night/collection/men`,
        women: `/${locale}/design-lab/night/collection/women`,
    };
    const { rail, story, collection: s4 } = labSections(lang, t);
    if (isClient) {
        // lab capture hook: frame strips set the film time directly (?t=)
        window.__nightStore = store;
    }

    return (
        <>
            <NightPage
                view={collection ?? 'night'}
                hrefs={hrefs}
                liveStory
                thumbBar
            >
                {(context) =>
                    collection ? (
                        <CollectionPageBody
                            gender={collection}
                            listing={fixtureListing(
                                [...houseProducts, ...products]
                                    .filter((p) => p.gender === collection)
                                    .map((p) => card(p, lang)),
                            )}
                            context={context}
                        />
                    ) : (
                        // one Suspense boundary per section, as the store home (P04)
                        <>
                            <Suspense fallback={null}>
                                <NightHero context={context} />
                            </Suspense>
                            <Suspense fallback={null}>
                                <ProductRail section={rail} index={2} />
                            </Suspense>
                            <Suspense fallback={null}>
                                <StoryScene section={story} context={context} />
                            </Suspense>
                            <Suspense fallback={null}>
                                <CollectionScene
                                    section={s4}
                                    context={context}
                                />
                            </Suspense>
                        </>
                    )
                }
            </NightPage>
            {/* ?clean=1: evidence captures without the lab's dev toggle */}
            {!query.has('clean') && (
                <DevPanel onReplayIntro={() => undefined} />
            )}
            {isClient && perfConfig().debug && (
                <Suspense fallback={null}>
                    <PerfHud />
                </Suspense>
            )}
        </>
    );
}

/** the stage with the lab's forced tier (?tier=, held for the session) and frozen film (?t=) */
function LabStage({ children }: { children: ReactNode }) {
    const query = useQuery();
    const { collection } = usePage<{ collection?: BottleGender }>().props;
    const forcedTier = (() => {
        const q = query.get('tier');
        if (typeof window === 'undefined') {
            return q;
        }
        try {
            // ?tier=auto: back to the live quality (no pinned rung)
            if (q === 'auto') {
                sessionStorage.removeItem('amoris.night.tier');

                return null;
            }
            if (q) {
                sessionStorage.setItem('amoris.night.tier', q);
            }

            return q ?? sessionStorage.getItem('amoris.night.tier');
        } catch {
            return q === 'auto' ? null : q;
        }
    })();
    const freezeAt = query.has('t') ? Number(query.get('t')) : null;

    return (
        <NightStage
            forcedTier={forcedTier}
            freezeAt={freezeAt}
            view={collection ?? 'night'}
        >
            {children}
        </NightStage>
    );
}

export default function NightLab() {
    const t = useT();

    return (
        <>
            <StoreHead title={t('store.night.title')} />
            <Night />
        </>
    );
}

NightLab.layout = (page: ReactNode) => (
    <StoreLayout experienceStorage={labExperienceStorage}>
        <LabStage>{page}</LabStage>
    </StoreLayout>
);

/** lab fixtures as a one-page listing (P05: the collection body is a full listing) */
function fixtureListing(cards: StoreCard[]): ListingProps {
    return {
        listing: {
            kind: 'gender',
            title: '',
            countIn: 'all',
            defaultSort: 'featured',
            sorts: ['featured'],
        },
        products: {
            data: cards,
            current_page: 1,
            last_page: 1,
            next_page_url: null,
            prev_page_url: null,
        },
        total: cards.length,
        filters: {
            sort: 'featured',
            gender: null,
            category: null,
            brands: [],
            min: null,
            max: null,
            sizes: [],
            inStock: false,
            q: '',
        },
        seo: { canonical: '', robots: null, prev: null, next: null },
    };
}
