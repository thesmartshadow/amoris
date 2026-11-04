// P01d design lab: "AMORIS Night", the cinematic home experience
// (docs/design/STORYBOARD.md). The DOM is the content; the canvas is a fixed layer
// behind it, loaded after first paint, only on HIGH/MID tiers and without reduced motion.
import { Head, usePage } from '@inertiajs/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ComponentType, PointerEvent } from 'react';
import type { BottleGender } from '@/components/signature/three/materials';
import { DevPanel } from '@/components/signature/dev-panel';
import { createNightStore } from '@/components/night/store';
import type { NightStore, NightTier } from '@/components/night/store';
import { detectNightTier } from '@/components/night/tier';
import { useIsClient, whenIdle } from '@/lib/client-only';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { ExperienceProvider, useMotionSafe } from '@/lib/motion/experience';

type SceneProps = { store: NightStore; tier: Exclude<NightTier, 'low'> };

const Nothing: ComponentType<SceneProps> = () => null;
const NightScene = lazy(() =>
    import.meta.env.SSR
        ? Promise.resolve({ default: Nothing })
        : import('@/components/night/three/night-scene'),
);

function useTier(): NightTier | null {
    const { url } = usePage();
    const [tier, setTier] = useState<NightTier | null>(null);
    const forced = new URLSearchParams(url.split('?')[1] ?? '').get('tier');

    useEffect(() => {
        let alive = true;
        const cancel = whenIdle(() => {
            void detectNightTier(forced).then((t) => alive && setTier(t));
        });

        return () => {
            alive = false;
            cancel();
        };
    }, [forced]);

    return tier;
}

function World({ gender, store }: { gender: BottleGender; store: NightStore }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            data-gender={gender}
            className={cn(
                'relative flex flex-col justify-end gap-4 px-4 pb-8 lg:justify-between lg:px-12 lg:pt-28 lg:pb-14',
                // each world's text hugs its outer edge; the bottles own the middle
                gender === 'women' && 'items-end',
            )}
        >
            <h2 className="w-max max-w-[min(24rem,34vw)] text-start font-display text-[clamp(1.25rem,3.4vw,3.25rem)] leading-[1.3] font-medium text-ivory-50 max-lg:max-w-[40vw]">
                {t(`lab.night.${gender}.title`)}
            </h2>
            <a
                href={`/${locale}/design-lab/night/collection/${gender}`}
                onFocus={() => {
                    store.focus = gender;
                    store.wake();
                }}
                onBlur={() => {
                    store.focus = null;
                    store.wake();
                }}
                className="inline-flex min-h-11 w-max items-center border border-foil-500 px-5 text-sm text-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500 lg:px-7"
            >
                {t(`lab.night.${gender}.cta`)}
            </a>
        </div>
    );
}

function Night() {
    const { locale } = usePage().props;
    const isClient = useIsClient();
    const { allow3d } = useMotionSafe();
    const tier = useTier();
    const [store] = useState(() => createNightStore(locale === 'ar'));
    const last = useRef({ x: 0, t: 0 });
    const live = isClient && allow3d && tier !== null && tier !== 'low';

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        const x = e.clientX / window.innerWidth;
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
        <div className="min-h-screen bg-navy-950 text-ivory-50">
            {live && (
                <div
                    className="pointer-events-none fixed inset-0"
                    data-night-canvas=""
                >
                    <Suspense fallback={null}>
                        <NightScene store={store} tier={tier} />
                    </Suspense>
                </div>
            )}
            <main className="relative">
                <section
                    aria-label="AMORIS"
                    onPointerMove={onPointerMove}
                    onPointerLeave={() => {
                        store.pointer = null;
                        store.wake();
                    }}
                    className="grid h-svh grid-cols-2"
                >
                    <World gender="men" store={store} />
                    <World gender="women" store={store} />
                </section>
            </main>
            <DevPanel onReplayIntro={() => undefined} />
        </div>
    );
}

export default function NightLab() {
    const t = useT();

    return (
        <ExperienceProvider>
            <Head title={t('lab.night.title')} />
            <Night />
        </ExperienceProvider>
    );
}
