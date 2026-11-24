// Product card (DESIGN §8): framed bottle on the gender tint, brand in Latin caps,
// name, ·EDP·, size range, price, availability, gender chip, wishlist toggle.
// The whole card is one link; the wishlist toggle is a separate focus target.
import { BrandName } from '@/components/store/brand-name';
import { Link, usePage } from '@inertiajs/react';
import { HeartIcon } from 'lucide-react';
import { useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import { formatNumber } from '@/lib/format-price';
import type { DigitStyle } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { ProductFixture } from '@/lib/store-fixtures';
import { cn } from '@/lib/utils';
import { PriceBlock } from './price-block';

export function ProductCard({
    product,
    featured = false,
    digits = 'latin',
}: {
    product: ProductFixture;
    featured?: boolean;
    digits?: DigitStyle;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const [wished, setWished] = useState(false);
    const name = product.name[locale];
    const available = product.sizes.filter((s) => s.inStock);
    const inStock = available.length > 0;
    const shown = (inStock ? available : product.sizes).reduce((a, b) =>
        b.price < a.price ? b : a,
    );
    const sizes = product.sizes
        .map((s) => formatNumber(s.ml, locale, digits))
        .join(' · ');

    return (
        <article
            data-gender={product.gender}
            className={cn(
                'group relative grid gap-3',
                featured ? 'h-full grid-rows-[1fr_auto]' : 'content-start',
            )}
        >
            {/* the monogram's hairline frame (DESIGN §6) inset on the backdrop */}
            <div
                className={cn(
                    'foil-sheen relative border-t border-g-line bg-g-tint outline outline-1 -outline-offset-8 outline-g-line/50',
                    // featured: fills its 2x2 cell so it lines up with the grid (aspect only on mobile)
                    featured
                        ? 'aspect-4/5 lg:aspect-auto lg:min-h-0'
                        : 'aspect-4/5',
                )}
            >
                <PlaceholderBottle
                    shape={product.shape}
                    label={t('store.card.placeholder')}
                    className={cn(
                        'absolute inset-x-0 bottom-[6%] mx-auto w-auto',
                        featured ? 'h-[60%]' : 'h-[78%]',
                        'text-g-field transition-transform duration-(--dur-3) ease-out group-hover:scale-[1.03] motion-reduce:transition-none',
                        !inStock && 'opacity-55',
                    )}
                />
                <button
                    type="button"
                    aria-pressed={wished}
                    aria-label={t('store.card.wishlist_add', { name })}
                    onClick={() => setWished((w) => !w)}
                    className="absolute end-1 top-1 z-10 grid size-11 place-items-center text-ink-900 outline-none hover:text-wine-900 focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                >
                    <HeartIcon
                        className={cn('size-5', wished && 'fill-current')}
                    />
                </button>
            </div>

            <div className="grid gap-1">
                {/* the block keeps the page direction (start-aligned in Arabic); only the
                    Latin brand inside is isolated as LTR */}
                <p className="line-clamp-2 label-caps text-xs text-ink-600">
                    <BrandName name={product.brand} />
                </p>
                <h3
                    className={cn(
                        'line-clamp-2 font-display text-ink-900',
                        featured ? 'text-2xl lg:text-3xl' : 'text-lg',
                    )}
                >
                    <Link
                        href={`/${locale}#product-${product.id}`}
                        className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:outline focus-visible:after:outline-1 focus-visible:after:outline-offset-2 focus-visible:after:outline-foil-500"
                    >
                        {name}
                    </Link>
                </h3>
                <MiddotLabel latin className="text-[11px] text-ink-900">
                    {product.concentration}
                </MiddotLabel>
                <p className="text-sm text-ink-600">
                    {t('store.card.sizes', { sizes })}
                </p>
                <PriceBlock
                    price={shown.price}
                    compareAt={shown.compareAt}
                    size={featured ? 'lg' : 'md'}
                />
                <div className="flex items-center justify-between gap-2">
                    <span
                        className={cn(
                            'text-sm',
                            inStock ? 'text-ink-600' : 'text-wine-900',
                        )}
                    >
                        {t(
                            inStock
                                ? 'store.card.in_stock'
                                : 'store.card.out_of_stock',
                        )}
                    </span>
                    <span className="border border-g-line px-2 py-0.5 text-xs text-ink-900">
                        {t(`store.collections.${product.gender}`)}
                    </span>
                </div>
            </div>
        </article>
    );
}
