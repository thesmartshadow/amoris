// P01c design lab: product header — the target of the card → product View Transition.
// The bottle keeps the card's view-transition-name, so it morphs between the pages.
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeftIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PlaceholderBottle } from '@/components/brand/placeholder-bottle';
import { CartProvider, useCart } from '@/components/signature/cart-flight';
import { bottleTransitionName } from '@/components/signature/signature-card';
import { BottleStill } from '@/components/signature/signature-hero';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import { PriceBlock } from '@/components/store/price-block';
import { SiteHeader } from '@/components/store/site-header';
import { SizeSelector } from '@/components/store/size-selector';
import { Button } from '@/components/store/ui/button';
import { houseProducts, isHouse } from '@/lib/house-fixtures';
import { useT } from '@/lib/i18n';
import { labExperienceStorage } from '@/lib/motion/lab-storage';
import { ExperienceProvider, useMotionSafe } from '@/lib/motion/experience';
import { products } from '@/lib/store-fixtures';

function Header() {
    const { count } = useCart();

    return <SiteHeader cartCount={count} />;
}

function Product({ productId }: { productId: string }) {
    const t = useT();
    const { locale } = usePage().props;
    const { reduced } = useMotionSafe();
    const cart = useCart();
    const art = useRef<HTMLDivElement>(null);
    const product =
        [...houseProducts, ...products].find(
            (p) => String(p.id) === productId,
        ) ?? houseProducts[0];
    const [ml, setMl] = useState(
        (product.sizes.find((s) => s.inStock) ?? product.sizes[0]).ml,
    );
    const size = product.sizes.find((s) => s.ml === ml) ?? product.sizes[0];
    const name = product.name[locale];
    const house = isHouse(product);

    return (
        <main
            data-gender={product.gender}
            className="mx-auto grid max-w-[1360px] gap-8 px-4 pt-8 pb-28 lg:grid-cols-[13fr_var(--spine)_13fr] lg:gap-0 lg:px-8 lg:py-12"
        >
            <Head title={name} />
            <div
                ref={art}
                className="relative flex h-[26rem] items-end justify-center overflow-hidden border-t border-g-line bg-ivory-50 ombre pt-8 lg:h-auto lg:min-h-[40rem] lg:pt-10"
            >
                <div
                    className="h-[22rem] lg:h-[34rem]"
                    style={{
                        viewTransitionName: bottleTransitionName(product.id),
                    }}
                >
                    {house ? (
                        <BottleStill
                            side={product.gender}
                            angle="front"
                            sizes="(min-width: 1024px) 240px, 180px"
                            eager
                            alt={`${product.brand} ${name}`}
                            className="h-full w-auto"
                        />
                    ) : (
                        <PlaceholderBottle
                            shape={product.shape}
                            label={t('store.card.placeholder')}
                            className="h-full w-auto text-ivory-50"
                        />
                    )}
                </div>
            </div>
            <span
                aria-hidden="true"
                className="hidden justify-self-center bg-foil-500/60 lg:block lg:w-px"
            />
            <div className="grid content-start gap-4 lg:py-6">
                <Link
                    href={`/${locale}/design-lab/signature`}
                    viewTransition={!reduced}
                    className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-ink-600 underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                >
                    <ArrowLeftIcon className="size-4 rtl:-scale-x-100" />
                    {t('store.product.back')}
                </Link>
                {house && (
                    <MiddotLabel className="text-sm text-foil-ink">
                        {t('store.product.house')}
                    </MiddotLabel>
                )}
                <p className="label-caps text-sm text-ink-600">
                    <bdi dir="ltr">{product.brand}</bdi>
                </p>
                <h1 className="font-display text-4xl text-ink-900">{name}</h1>
                <MiddotLabel latin className="text-xs text-ink-900">
                    {product.concentration}
                </MiddotLabel>
                <SizeSelector
                    sizes={product.sizes}
                    value={ml}
                    onChange={setMl}
                />
                <PriceBlock
                    price={size.price}
                    compareAt={size.compareAt}
                    digits="latin"
                    size="lg"
                />
                <Button
                    type="button"
                    disabled={!size.inStock}
                    className="w-full sm:w-fit"
                    onClick={() => cart.add(art.current, name)}
                >
                    {t('store.product.add_to_cart')}
                </Button>
                <p className="text-sm text-ink-600">
                    {t('store.product.delivery')}
                </p>
            </div>
            {/* phones: price + add to cart stay in thumb reach (critic r1) */}
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-foil-500 bg-ivory-50 px-4 py-2 shadow-overlay lg:hidden">
                <PriceBlock
                    price={size.price}
                    compareAt={size.compareAt}
                    digits="latin"
                    size="md"
                />
                <Button
                    type="button"
                    disabled={!size.inStock}
                    className="min-h-12 px-6"
                    onClick={() => cart.add(art.current, name)}
                >
                    {t('store.product.add_to_cart')}
                </Button>
            </div>
        </main>
    );
}

export default function SignatureProductLab({
    productId,
}: {
    productId: string;
}) {
    return (
        <ExperienceProvider storage={labExperienceStorage}>
            <CartProvider initial={2}>
                <div className="min-h-screen bg-ivory-50 text-ink-900">
                    <AnnouncementBar />
                    <Header />
                    <Product productId={productId} />
                </div>
            </CartProvider>
        </ExperienceProvider>
    );
}
