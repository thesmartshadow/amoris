// The storefront's persistent layout (P04): the motion gate fed by the owner's settings, the
// fixed chrome (announcement + header, usable from the first frame, above the S0 cover),
// the page and the footer. Inertia keeps it mounted across visits, so the header never
// re-renders its way through a pour.
import { usePage } from '@inertiajs/react';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { useCartMergedNotice } from '@/components/store/cart-feedback';
import { CartHost } from '@/components/store/cart/cart-host';
import { PreviewBanner } from '@/components/store/preview-banner';
import { SAFE_SIDES } from '@/components/store/chrome';
import { SearchHost } from '@/components/store/search/search-host';
import { SiteFooter } from '@/components/store/site-footer';
import { SiteHeader } from '@/components/store/site-header';
import { useT } from '@/lib/i18n';
import { defaultExperience, ExperienceProvider } from '@/lib/motion/experience';
import type {
    ExperienceSettings,
    ExperienceStorage,
} from '@/lib/motion/experience';

/** chrome height: header (56 px phones / 80 px desktop) + the announcement (and the preview banner) when shown */
export const CHROME_OFFSET =
    'pt-[calc(3.5rem+var(--announce-h,0px))] lg:pt-[calc(5rem+var(--announce-h,0px))]';

export function StoreLayout({
    children,
    experienceStorage = null,
}: {
    children: ReactNode;
    /** design lab: the dev panel's toggles persist per browser on top of the settings */
    experienceStorage?: ExperienceStorage | null;
}) {
    const t = useT();
    const { shell, preview } = usePage().props;
    useCartMergedNotice();
    const experience = shell?.experience;
    const initial = useMemo<ExperienceSettings>(
        () =>
            experience
                ? {
                      enable3dHero: experience.enable3d,
                      enableIntroAnimation: experience.enableIntro,
                      motionLevel: experience.motionLevel,
                      forceReducedMotion: false,
                  }
                : defaultExperience,
        [experience],
    );
    const announcement = shell?.announcement ?? null;
    const root = useRef<HTMLDivElement>(null);
    const bar = useRef<HTMLDivElement>(null);
    // the owner's text can wrap (two lines on a phone): the chrome offset follows the bar's
    // real height instead of the one-line estimate the server renders with
    useEffect(() => {
        const el = bar.current;
        const host = root.current;
        if (!el || !host || typeof ResizeObserver === 'undefined') {
            return;
        }
        // on <html> too: its scroll-padding keeps anchors clear of the chrome
        const write = () => {
            for (const target of [host, document.documentElement]) {
                target.style.setProperty(
                    '--announce-h',
                    `${el.offsetHeight}px`,
                );
            }
        };
        const observer = new ResizeObserver(write);
        observer.observe(el);
        write();

        return () => {
            observer.disconnect();
            document.documentElement.style.removeProperty('--announce-h');
        };
    }, [announcement, preview]);

    return (
        <ExperienceProvider initial={initial} storage={experienceStorage}>
            <div
                ref={root}
                className="min-h-screen bg-navy-950 text-ivory-50"
                style={
                    {
                        // the preview banner (1.5rem) stacks above the announcement
                        '--announce-h': `calc(${announcement ? '2.25rem' : '0px'} + ${preview ? '1.5rem' : '0px'})`,
                    } as CSSProperties
                }
            >
                <a
                    href="#main"
                    onClick={(e) => {
                        // P09 (a11y A10): while the night film's cover holds the page (inert),
                        // the content cannot take focus: the skip link goes to "skip the film"
                        const main = document.getElementById('main');
                        const skipFilm =
                            document.querySelector<HTMLElement>(
                                '[data-night-skip]',
                            );
                        if (main?.closest('[inert]') && skipFilm) {
                            e.preventDefault();
                            skipFilm.focus();
                        }
                    }}
                    className="fixed start-2 top-2 z-[60] -translate-y-24 bg-ivory-50 px-4 py-3 text-sm text-ink-900 outline-none focus-visible:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink"
                >
                    {t('store.header.skip')}
                </a>
                <div
                    className="fixed inset-x-0 top-0 z-50 bg-navy-950 pt-[env(safe-area-inset-top)]"
                    // the notch is physical: left / right insets, not logical ones
                    style={SAFE_SIDES}
                >
                    {(announcement || preview) && (
                        <div ref={bar}>
                            {preview && <PreviewBanner />}
                            {announcement && (
                                <AnnouncementBar announcement={announcement} />
                            )}
                        </div>
                    )}
                    <SiteHeader />
                </div>
                {children}
                <SearchHost />
                <CartHost />
                {/* hydrated on its own (one boundary per region, P04) */}
                <Suspense fallback={null}>
                    <SiteFooter />
                </Suspense>
            </div>
        </ExperienceProvider>
    );
}
