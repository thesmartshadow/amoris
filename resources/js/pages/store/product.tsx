// The product page (SPEC §5, P05). Product header in the spine grid (DESIGN §4): gallery | spine |
// details on desktop; on phones the spine folds into a 48 px band between the gallery and the
// details. Gender coding on the whole header (data-gender); the AMORIS house line is labelled.
import { Link, usePage } from '@inertiajs/react';
import { Monogram } from '@/components/brand/logo';
import { MiddotLabel } from '@/components/brand/middot-label';
import { ProductBuy } from '@/components/store/product/product-buy';
import { ProductGallery } from '@/components/store/product/product-gallery';
import { LATIN, StoreCard } from '@/components/store/store-card';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import type { ProductDetail, StoreCard as Card } from '@/types/store';

type Props = {
    product: ProductDetail;
    similar: Card[];
    breadcrumbs: { name: string; href: string }[];
    seo: {
        title: string;
        description: string | null;
        canonical: string;
        image: string | null;
        jsonLd: string;
    };
};

export default function Product({ product, similar, breadcrumbs, seo }: Props) {
    const t = useT();
    const { locale } = usePage().props;
    // brands print like the packaging: the Latin name in tracked caps when there is one
    const brandName = LATIN.test(product.brand.latin)
        ? product.brand.latin
        : product.brand.name;
    const latin = LATIN.test(brandName);
    const notes = (['top', 'heart', 'base'] as const).filter(
        (tier) => product.notes[tier].length > 0,
    );

    return (
        <>
            <StoreHead
                title={seo.title}
                description={seo.description}
                canonical={seo.canonical}
                image={seo.image}
                jsonLd={seo.jsonLd}
                type="product"
            />
            <main
                id="main"
                className={`bg-ivory-50 pb-28 text-ink-900 lg:pb-24 ${CHROME_OFFSET}`}
            >
                <nav
                    aria-label={t('store.product.breadcrumb')}
                    className="mx-auto max-w-[calc(1360px+6rem)] px-4 pt-4 lg:px-12"
                >
                    <ol className="flex flex-wrap items-center gap-x-2 text-sm text-ink-600">
                        {breadcrumbs.map((crumb, i) => (
                            <li
                                key={crumb.href}
                                className="flex items-center gap-2"
                            >
                                {i > 0 && (
                                    <span
                                        aria-hidden
                                        className="inline-block size-[0.22em] bg-current [clip-path:circle(50%)]"
                                    />
                                )}
                                {i === breadcrumbs.length - 1 ? (
                                    <span
                                        aria-current="page"
                                        className="text-ink-900"
                                    >
                                        <bdi>{crumb.name}</bdi>
                                    </span>
                                ) : (
                                    <Link
                                        href={crumb.href}
                                        className="inline-flex min-h-11 items-center underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-ink"
                                    >
                                        <bdi>{crumb.name}</bdi>
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ol>
                </nav>

                <section
                    data-gender={product.gender}
                    aria-labelledby="product-title"
                    className="mx-auto grid max-w-[calc(1360px+6rem)] grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,13fr)_var(--spine)_minmax(0,13fr)] lg:px-12 lg:pt-4"
                >
                    <div className="px-4 lg:px-0">
                        <ProductGallery
                            product={product}
                            alt={`${product.brand.name} ${product.name}`}
                        />
                    </div>

                    {/* the spine: a 48 px band on phones, the foil hairline + monogram on desktop */}
                    <div
                        aria-hidden
                        className="my-6 flex h-12 items-center gap-3 bg-g-field px-4 text-foil-500 lg:my-0 lg:h-auto lg:flex-col lg:justify-start lg:gap-6 lg:bg-transparent lg:px-0 lg:pt-10"
                    >
                        <Monogram title="" className="h-6 w-auto" />
                        <span className="h-px flex-1 bg-foil-500/60 lg:h-auto lg:w-px" />
                        <span
                            lang="en"
                            dir="ltr"
                            className="label-caps text-[0.625rem] text-ivory-50/85 lg:text-foil-ink lg:[writing-mode:vertical-rl]"
                        >
                            {product.concentration}
                        </span>
                    </div>

                    <div className="grid content-start gap-5 px-4 lg:px-0 lg:py-6">
                        {/* identity: house label, brand, name, labels read as one block */}
                        <div className="grid gap-1">
                            {product.brand.house && (
                                <MiddotLabel className="text-sm text-foil-ink">
                                    {t('store.product.house')}
                                </MiddotLabel>
                            )}
                            <p
                                className={
                                    latin ? 'label-caps text-sm' : 'text-sm'
                                }
                            >
                                <Link
                                    href={product.brand.href}
                                    className="inline-flex min-h-11 items-center text-ink-600 underline-offset-4 outline-none hover:text-ink-900 hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-ink"
                                >
                                    <bdi
                                        dir={latin ? 'ltr' : 'auto'}
                                        lang={latin ? 'en' : undefined}
                                    >
                                        {brandName}
                                    </bdi>
                                </Link>
                            </p>
                            <h1
                                id="product-title"
                                className="font-display text-3xl font-medium text-balance lg:text-5xl"
                            >
                                <bdi>{product.name}</bdi>
                            </h1>
                            <div className="mt-2 flex flex-wrap items-center gap-3">
                                <MiddotLabel
                                    latin
                                    className="text-xs text-ink-900"
                                >
                                    {product.concentration}
                                </MiddotLabel>
                                {/* gender coding: colour + the chip's text (never colour alone) */}
                                <span className="border border-g-line px-2 py-0.5 text-xs text-ink-900">
                                    {t(
                                        `store.collections.${product.gender}` as MessageKey,
                                    )}
                                </span>
                            </div>
                        </div>

                        <ProductBuy product={product} />

                        <p className="border-t border-sand-300 pt-4 text-sm text-ink-600">
                            {t('store.product.delivery')}
                        </p>

                        {(product.description ||
                            product.family ||
                            notes.length > 0) && (
                            <div className="grid gap-5 border-t border-sand-300 pt-5">
                                <h2 className="text-sm font-medium">
                                    {t('store.product.details')}
                                </h2>
                                {product.description && (
                                    <p
                                        dir="auto"
                                        className="max-w-[60ch] text-base whitespace-pre-line"
                                    >
                                        {product.description}
                                    </p>
                                )}
                                <dl className="grid gap-3 text-base">
                                    <div className="grid grid-cols-[9rem_1fr] gap-3">
                                        <dt className="text-ink-600">
                                            {t('store.product.concentration')}
                                        </dt>
                                        <dd>{product.concentrationName}</dd>
                                    </div>
                                    {product.family && (
                                        <div className="grid grid-cols-[9rem_1fr] gap-3">
                                            <dt className="text-ink-600">
                                                {t('store.product.family')}
                                            </dt>
                                            <dd>{product.family}</dd>
                                        </div>
                                    )}
                                    {notes.map((tier) => (
                                        <div
                                            key={tier}
                                            className="grid grid-cols-[9rem_1fr] gap-3"
                                        >
                                            <dt className="text-ink-600">
                                                {t(
                                                    `store.product.notes_${tier}` as MessageKey,
                                                )}
                                            </dt>
                                            <dd>
                                                {product.notes[tier].join(
                                                    locale === 'ar'
                                                        ? '، '
                                                        : ', ',
                                                )}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        )}
                    </div>
                </section>

                {similar.length > 0 && (
                    <section
                        aria-labelledby="similar-title"
                        className="mx-auto mt-20 max-w-[calc(1360px+6rem)] px-4 pt-10 lg:px-12"
                    >
                        <h2
                            id="similar-title"
                            className="mb-8 font-display text-2xl font-medium lg:text-3xl"
                        >
                            {t('store.product.similar')}
                        </h2>
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                            {similar.map((p) => (
                                <li key={p.id}>
                                    <StoreCard product={p} />
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </main>
        </>
    );
}

Product.layout = StoreLayout;
