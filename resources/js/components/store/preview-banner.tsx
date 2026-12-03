// The client preview on Render (AMORIS_PREVIEW, docs/PREVIEW-RENDER.md): one quiet line above the
// chrome saying the data is for display only. The server shares `preview` only there.
import { useT } from '@/lib/i18n';

export function PreviewBanner() {
    const t = useT();

    return (
        <p
            role="note"
            aria-label={t('store.preview_banner_label')}
            data-testid="preview-banner"
            className="flex min-h-6 items-center justify-center border-b border-foil-500 bg-ivory-100 px-4 py-0.5 text-center text-xs text-ink-900"
        >
            {t('store.preview_banner')}
        </p>
    );
}
