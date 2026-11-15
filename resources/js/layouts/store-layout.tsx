// The storefront's persistent layout (P04): the motion gate fed by the owner's settings, the
// fixed chrome (announcement + header, usable from the first frame, above the S0 cover),
// the page and the footer. Inertia keeps it mounted across visits, so the header never
// re-renders its way through a pour.
import { usePage } from '@inertiajs/react';
import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { SAFE_SIDES } from '@/components/store/night/night-page';
import { SiteFooter } from '@/components/store/site-footer';
import { SiteHeader } from '@/components/store/site-header';
import { useT } from '@/lib/i18n';
import { defaultExperience, ExperienceProvider } from '@/lib/motion/experience';
import type {
    ExperienceSettings,
    ExperienceStorage,
} from '@/lib/motion/experience';

/** chrome height: header (56 px phones / 80 px desktop) + the announcement when shown */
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
    const { shell } = usePage().props;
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

    return (
        <ExperienceProvider initial={initial} storage={experienceStorage}>
            <div
                className="min-h-screen bg-navy-950 text-ivory-50"
                style={
                    {
                        '--announce-h': announcement ? '2.25rem' : '0px',
                    } as CSSProperties
                }
            >
                <a
                    href="#main"
                    className="fixed start-2 top-2 z-[60] -translate-y-24 bg-ivory-50 px-4 py-3 text-sm text-ink-900 outline-none focus-visible:translate-y-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                >
                    {t('store.header.skip')}
                </a>
                <div
                    className="fixed inset-x-0 top-0 z-50 bg-navy-950 pt-[env(safe-area-inset-top)]"
                    // the notch is physical: left / right insets, not logical ones
                    style={SAFE_SIDES}
                >
                    {announcement && (
                        <AnnouncementBar announcement={announcement} />
                    )}
                    <SiteHeader />
                </div>
                {children}
                <SiteFooter />
            </div>
        </ExperienceProvider>
    );
}
