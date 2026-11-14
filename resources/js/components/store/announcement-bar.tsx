import { InlineMiddot } from '@/components/brand/middot-label';
import { useT } from '@/lib/i18n';

export function AnnouncementBar() {
    const t = useT();

    return (
        <p className="flex min-h-9 items-center justify-center bg-ivory-100 px-4 py-1.5 text-center text-sm text-ink-900 [view-transition-name:site-announcement]">
            <span className="text-balance">
                <span className="text-foil-ink">
                    <InlineMiddot />
                </span>
                {t('store.announcement')}
                <span className="text-foil-ink">
                    <InlineMiddot />
                </span>
            </span>
        </p>
    );
}
