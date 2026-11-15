// The top bar (spec §3): the owner's announcement (DOMAIN §9 content.announcement — text per
// locale, optional link, colour navy / wine / ivory). Without props it shows the lab copy.
import { InlineMiddot } from '@/components/brand/middot-label';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Shell } from '@/types/store';

type Announcement = NonNullable<Shell['announcement']>;

const TONE: Record<Announcement['color'], { bar: string; dot: string }> = {
    navy: { bar: 'bg-navy-900 text-ivory-50', dot: 'text-foil-500' },
    wine: { bar: 'bg-wine-900 text-ivory-50', dot: 'text-foil-500' },
    ivory: { bar: 'bg-ivory-100 text-ink-900', dot: 'text-foil-ink' },
};

export function AnnouncementBar({
    announcement,
}: {
    announcement?: Announcement;
}) {
    const t = useT();
    const tone = TONE[announcement?.color ?? 'ivory'];
    const text = (
        <span className="text-balance">
            <span className={tone.dot}>
                <InlineMiddot />
            </span>
            {announcement?.text ?? t('store.announcement')}
            <span className={tone.dot}>
                <InlineMiddot />
            </span>
        </span>
    );

    return (
        // a landmark of its own: it sits above the header, outside <header>
        <p
            role="region"
            aria-label={t('store.announcement_label')}
            data-testid="announcement"
            className={cn(
                'flex min-h-9 items-center justify-center px-4 py-1.5 text-center text-sm [view-transition-name:site-announcement]',
                tone.bar,
            )}
        >
            {announcement?.link ? (
                <a
                    href={announcement.link}
                    className="underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                >
                    {text}
                </a>
            ) : (
                text
            )}
        </p>
    );
}
