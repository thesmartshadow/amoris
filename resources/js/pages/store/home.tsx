// The home page from `home_sections` (spec §3, DOMAIN §1): the owner's sections in the owner's
// order; the server drops hidden and empty ones. With the night hero first, the page is the
// approved AMORIS Night (P01d): S2 hero → paper rails over the night → S3 story → S4
// Collection, the canvas fixed behind. S3 + S4 run on the canvas only when they follow each
// other (lab order); anywhere else they render their stills + DOM.
import { usePage } from '@inertiajs/react';
import { createRef, Suspense } from 'react';
import type { ReactNode } from 'react';
import {
    Banners,
    LinkList,
    ProductRail,
} from '@/components/store/home-sections';
import { TwoBoxesHero } from '@/components/store/hero/two-boxes';
import { NightPage } from '@/components/store/night/night-page';
import type {
    NightHrefs,
    NightPageContext,
} from '@/components/store/night/night-page';
import {
    CollectionScene,
    NightHero,
    StoryScene,
} from '@/components/store/night/night-sections';
import { heroIsNight, NightStage } from '@/components/store/night/stage';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import { collection, home } from '@/routes/store';
import type { Banner, HomeSection } from '@/types/store';

type Props = {
    sections: HomeSection[];
    banners: Banner[];
    /** P09: canonical + Store / WebSite JSON-LD */
    seo: { canonical: string; jsonLd: string };
};

/** S3 directly followed by S4: the scroll story can drive the canvas */
function storyThenCollection(sections: HomeSection[]): boolean {
    const i = sections.findIndex((s) => s.type === 'night_story');

    return i >= 0 && sections[i + 1]?.type === 'night_collection';
}

/** without the night hero: plain links, no canvas */
function staticContext(hrefs: NightHrefs): NightPageContext {
    return {
        go: () => undefined,
        hrefs,
        live: false,
        liveStory: false,
        heroRef: createRef(),
        storyRef: createRef(),
        collectionRef: createRef(),
        storyGender: 'men',
        setStoryGender: () => undefined,
    };
}

function Sections({
    sections,
    banners,
    context,
}: Omit<Props, 'seo'> & { context: NightPageContext }) {
    let paper = 1;
    const out: ReactNode[] = [];
    // sections after the last night scene render lazily (nothing measures their position)
    const lastScene = sections.reduce(
        (last, s, i) =>
            s.type === 'hero' ||
            s.type === 'night_story' ||
            s.type === 'night_collection'
                ? i
                : last,
        -1,
    );

    sections.forEach((section, i) => {
        switch (section.type) {
            case 'hero':
                out.push(
                    section.variant === 'night' ? (
                        <NightHero key={section.id} context={context} />
                    ) : (
                        <div key={section.id} className={CHROME_OFFSET}>
                            <TwoBoxesHero />
                        </div>
                    ),
                );
                break;
            case 'night_story':
                out.push(
                    <StoryScene
                        key={section.id}
                        section={section}
                        context={context}
                    />,
                );
                break;
            case 'night_collection':
                out.push(
                    <CollectionScene
                        key={section.id}
                        section={section}
                        context={context}
                    />,
                );
                break;
            case 'categories':
            case 'brands':
                paper += 1;
                out.push(
                    <LinkList
                        key={section.id}
                        section={section}
                        index={paper}
                        deferred={i > lastScene}
                    />,
                );
                break;
            default:
                paper += 1;
                out.push(
                    <ProductRail
                        key={section.id}
                        section={section}
                        index={paper}
                        deferred={i > lastScene}
                    />,
                );
        }
        // the owner's banners come right after the hero
        if (i === 0 && section.type === 'hero' && banners.length > 0) {
            out.push(<Banners key="banners" banners={banners} />);
        }
    });

    // …or first, without one
    if (banners.length > 0 && sections[0]?.type !== 'hero') {
        out.unshift(<Banners key="banners" banners={banners} />);
    }

    // P04 (phone telemetry): one Suspense boundary per section — React hydrates each one on
    // its own instead of the whole page in one long task (the server HTML is unchanged)
    return out.map((node, i) => (
        <Suspense key={i} fallback={null}>
            {node}
        </Suspense>
    ));
}

export default function Home({ sections, banners, seo }: Props) {
    const t = useT();
    const { locale } = usePage().props;
    const hrefs: NightHrefs = {
        night: home.url({ locale }),
        men: collection.url({ locale, gender: 'men' }),
        women: collection.url({ locale, gender: 'women' }),
    };
    const night = heroIsNight(sections);

    return (
        <>
            <StoreHead
                title={t('store.home.title')}
                canonical={seo.canonical}
                jsonLd={seo.jsonLd}
            />
            {night ? (
                <NightPage
                    view="night"
                    hrefs={hrefs}
                    liveStory={storyThenCollection(sections)}
                    thumbBar
                >
                    {(context) => (
                        <Sections
                            sections={sections}
                            banners={banners}
                            context={context}
                        />
                    )}
                </NightPage>
            ) : (
                <main
                    id="main"
                    className={
                        sections[0]?.type === 'hero' ? '' : CHROME_OFFSET
                    }
                >
                    {/* the hero carries the page's h1; without one it is here */}
                    {sections[0]?.type !== 'hero' && (
                        <h1 className="sr-only">{t('store.hero.heading')}</h1>
                    )}
                    <Sections
                        sections={sections}
                        banners={banners}
                        context={staticContext(hrefs)}
                    />
                </main>
            )}
        </>
    );
}

Home.layout = [StoreLayout, NightStage];
