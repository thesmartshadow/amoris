// Store error pages (404, 403, 419, 429, 500, 503) in the brand style: the navy field with
// the foil monogram, a short reason and the way home. Rendered by App\Http\StoreErrorPages
// with the real status code, in the URL's locale.
import { Link, usePage } from '@inertiajs/react';
import { StoreHead } from '@/components/store/store-head';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import { collection, home } from '@/routes/store';

type Props = { status: number };

const KNOWN = [403, 404, 419, 429, 500, 503];
/** 410 Gone (a product or brand no longer on sale, P09) reads like "not found" */
const COPY: Record<number, number> = { 410: 404 };

export default function StoreError({ status }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const code = KNOWN.includes(status) || status in COPY ? status : 500;
    const copy = COPY[code] ?? code;
    const title = t(`store.error.${copy}.title` as MessageKey);

    return (
        <>
            <StoreHead title={title} robots="noindex" alternates={false} />
            <main
                id="main"
                className={`grid min-h-[80svh] place-items-center field-navy px-4 ${CHROME_OFFSET}`}
            >
                <div className="grid max-w-[34rem] justify-items-start gap-5 py-16">
                    <p className="text-sm text-foil-500">
                        <span aria-hidden>·</span>
                        {t('store.error.code', { code: format.number(code) })}
                        <span aria-hidden>·</span>
                    </p>
                    <h1 className="font-display text-[clamp(1.75rem,4vw,3rem)] leading-[1.25] text-balance">
                        {title}
                    </h1>
                    <p className="text-base leading-[1.8] text-ivory-50/85">
                        {t(`store.error.${copy}.body` as MessageKey)}
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <Link
                            href={home.url({ locale })}
                            className="inline-flex min-h-11 items-center border border-foil-500 px-5 text-sm outline-none hover:bg-navy-800 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                        >
                            {t('store.error.home')}
                        </Link>
                        {copy === 404 &&
                            (['men', 'women'] as const).map((g) => (
                                <Link
                                    key={g}
                                    href={collection.url({ locale, gender: g })}
                                    className="inline-flex min-h-11 items-center px-3 text-sm underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-foil-500"
                                >
                                    {t(`store.collections.${g}`)}
                                </Link>
                            ))}
                    </div>
                </div>
            </main>
        </>
    );
}

StoreError.layout = StoreLayout;
