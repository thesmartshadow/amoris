// P01d design lab: "AMORIS Night", the cinematic home experience
// (docs/design/STORYBOARD.md). Stub until the S2 vertical slice lands.
import { Head } from '@inertiajs/react';
import { useT } from '@/lib/i18n';

export default function NightLab({ collection }: { collection?: string }) {
    const t = useT();

    return (
        <>
            <Head title={t('lab.night.title')} />
            <main className="grid min-h-screen place-items-center bg-navy-950 text-ivory-50">
                <p>
                    {t('lab.night.title')}
                    {collection ? ` · ${collection}` : ''}
                </p>
            </main>
        </>
    );
}
