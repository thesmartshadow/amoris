// P01c design lab: the signature experience — unboxing intro, widening Two Boxes
// with the AMORIS bottles, scroll story, product card motion. `?studio=<gender>`
// shows one bottle on its own (stills capture, comparison with the photos).
import { Head, usePage } from '@inertiajs/react';
import { lazy, Suspense, useState } from 'react';
import type { ComponentType } from 'react';
import type {
    BottleGender,
    GlassTier,
} from '@/components/signature/three/materials';
import type { HeroState } from '@/components/signature/hero-state';
import { Intro } from '@/components/signature/intro';
import { SignatureHero } from '@/components/signature/signature-hero';
import type { MobileVariant } from '@/components/signature/signature-hero';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { SiteHeader } from '@/components/store/site-header';
import { useIsClient } from '@/lib/client-only';
import { ExperienceProvider } from '@/lib/motion/experience';

type StudioProps = { gender: BottleGender; tier?: GlassTier; angle?: number };

const Nothing: ComponentType<StudioProps> = () => null;
const BottleStudio = lazy(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: Nothing })
        : import('@/components/signature/three/studio'),
);

function Studio({ query }: { query: URLSearchParams }) {
    const isClient = useIsClient();
    const gender = query.get('studio') === 'men' ? 'men' : 'women';
    const tier = query.get('tier') === 'high' ? 'high' : 'low';
    const angle = Number(query.get('angle') ?? 0);
    const backdrop = query.get('bg') ?? 'none';

    return (
        <main
            data-gender={gender}
            className={
                backdrop === 'ombre'
                    ? 'h-screen bg-ivory-50 ombre'
                    : backdrop === 'paper'
                      ? 'h-screen bg-ivory-50'
                      : 'h-screen'
            }
        >
            {isClient && (
                <Suspense fallback={null}>
                    <BottleStudio gender={gender} tier={tier} angle={angle} />
                </Suspense>
            )}
        </main>
    );
}

function Lab({ mobile }: { mobile: MobileVariant }) {
    const { locale } = usePage().props;
    const [hero, setHero] = useState<HeroState | null>(null);

    return (
        <div className="min-h-screen bg-ivory-50 text-ink-900">
            <Intro
                rise={hero?.rise}
                rtl={locale === 'ar'}
                ready={hero !== null}
            />
            <AnnouncementBar />
            <SiteHeader cartCount={2} />
            <main>
                <SignatureHero mobile={mobile} onState={setHero} />
                <div className="h-[120vh]" />
            </main>
        </div>
    );
}

export default function SignatureLab() {
    const { url } = usePage();
    const query = new URLSearchParams(url.split('?')[1] ?? '');

    return (
        <ExperienceProvider>
            <Head title="P01c" />
            {query.has('studio') ? (
                <Studio query={query} />
            ) : (
                <Lab mobile={query.get('mobile') === 'snap' ? 'snap' : 'tap'} />
            )}
        </ExperienceProvider>
    );
}
