// Every brand with perfumes on sale (P05); the AMORIS house line first, marked as such.
import { Link } from '@inertiajs/react';
import { StoreHead } from '@/components/store/store-head';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';

type Props = {
    brands: {
        slug: string;
        name: string;
        house: boolean;
        count: number;
        href: string;
    }[];
};

export default function Brands({ brands }: Props) {
    const t = useT();
    const format = useFormat();

    return (
        <>
            <StoreHead title={t('store.brands.title')} />
            <main
                id="main"
                className={`min-h-svh bg-ivory-50 text-ink-900 ${CHROME_OFFSET}`}
            >
                <div className="mx-auto grid max-w-[calc(1360px+6rem)] gap-8 px-4 py-10 lg:px-12 lg:py-14">
                    <h1 className="font-display text-3xl font-medium lg:text-5xl">
                        {t('store.brands.title')}
                    </h1>
                    <ul className="grid border-t border-sand-300 lg:grid-cols-2 lg:gap-x-12">
                        {brands.map((b) => (
                            <li
                                key={b.slug}
                                className="border-b border-sand-300"
                            >
                                <Link
                                    href={b.href}
                                    className="flex min-h-16 items-baseline justify-between gap-4 py-4 outline-none hover:text-foil-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foil-ink"
                                >
                                    <span className="grid">
                                        <bdi className="font-display text-xl">
                                            {b.name}
                                        </bdi>
                                        {b.house && (
                                            <span className="text-sm text-foil-ink">
                                                {t('store.listing.house')}
                                            </span>
                                        )}
                                    </span>
                                    <span className="text-sm text-ink-600">
                                        {t('store.brands.count', {
                                            count: format.number(b.count),
                                        })}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </main>
        </>
    );
}

Brands.layout = StoreLayout;
