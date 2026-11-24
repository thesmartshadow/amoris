// The AMORIS collection (P01c; the brands.is_house flag + home section land in P02/P04):
// two boxes the ombré pours into as the section scrolls in (data-pour, scrubbed), with
// the house bottles standing in the clear lower part, like the bottles themselves.
import { BrandName } from '@/components/store/brand-name';
import { Link, usePage } from '@inertiajs/react';
import { useRef } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { PriceBlock } from '@/components/store/price-block';
import { Button } from '@/components/store/ui/button';
import { formatNumber } from '@/lib/format-price';
import type { HouseFixture } from '@/lib/house-fixtures';
import { useT } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import { useCart } from './cart-flight';
import { nameForTransition, productHref } from './signature-card';
import { BottleStill } from './signature-hero';

function HouseBox({ product }: { product: HouseFixture }) {
    const t = useT();
    const { locale } = usePage().props;
    const { reduced } = useMotionSafe();
    const cart = useCart();
    const art = useRef<HTMLDivElement>(null);
    const morph = useRef<HTMLDivElement>(null);
    const name = product.name[locale];
    const size = product.sizes[0];

    return (
        <article
            data-gender={product.gender}
            className="group relative grid min-h-[36rem] grid-rows-[1fr_auto] overflow-hidden bg-ivory-50 lg:min-h-[44rem]"
        >
            {/* the pour fills the bottle's stage only; the caption sits on solid paper below
                (between 0.62 and 0.71 H neither ink nor ivory reaches 4.5:1 — critic r2) */}
            <div
                ref={art}
                className="relative flex items-end justify-center pt-10"
            >
                <div
                    data-pour=""
                    aria-hidden="true"
                    className="absolute inset-0 ombre"
                />
                <div
                    className="relative h-[26rem] transition-transform duration-(--dur-3) ease-out group-focus-within:scale-[1.03] group-hover:scale-[1.03] motion-reduce:transition-none lg:h-[32rem]"
                    ref={morph}
                    style={{ transformOrigin: 'bottom center' }}
                >
                    <BottleStill
                        side={product.gender}
                        angle="front"
                        sizes="(min-width: 1024px) 220px, 180px"
                        className="h-full w-auto"
                    />
                </div>
            </div>
            <div className="relative grid justify-items-center gap-1 px-4 pt-4 pb-8 text-center">
                <p className="label-caps text-xs text-ink-900">
                    <BrandName name={product.brand} />
                </p>
                <h3 className="font-display text-2xl text-ink-900">
                    <Link
                        href={productHref(locale, product.id)}
                        viewTransition={!reduced}
                        onClick={() =>
                            nameForTransition(morph.current, product.id)
                        }
                        className="underline-offset-4 outline-none hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                    >
                        {name}
                    </Link>
                </h3>
                <MiddotLabel latin className="text-[11px] text-ink-900">
                    {product.concentration}
                </MiddotLabel>
                <PriceBlock price={size.price} size="md" />
                <Button
                    type="button"
                    className="mt-2"
                    onClick={() => cart.add(art.current, name)}
                >
                    {t('store.card.quick_add', {
                        size: formatNumber(size.ml, locale, 'latin'),
                    })}
                </Button>
            </div>
        </article>
    );
}

export function HouseStage({ products }: { products: HouseFixture[] }) {
    return (
        <div className="grid gap-px bg-foil-500/60 sm:grid-cols-2">
            {products.map((p) => (
                <HouseBox key={p.id} product={p} />
            ))}
        </div>
    );
}
