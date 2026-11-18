// The cart's foot (drawer + page): subtotal (server), cash on delivery, "delivery is added at
// checkout", the price-change OK, and the checkout button — disabled while a line blocks it.
import { Link, router, usePage } from '@inertiajs/react';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { checkout } from '@/routes/store';
import { acknowledge } from '@/routes/store/cart';
import type { CartView } from '@/types/store';

export function CartSummary({
    cart,
    reload,
    secondary,
}: {
    cart: CartView;
    reload: string[];
    /** e.g. the drawer's "view cart" link */
    secondary?: React.ReactNode;
}) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;

    return (
        <div className="grid gap-3">
            {cart.priceNotes && (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-s-2 border-foil-ink bg-ivory-100 px-3 py-2 text-sm">
                    <span>{t('store.cart.price_notes')}</span>
                    <Button
                        variant="text"
                        className="min-h-11 px-0 text-sm"
                        onClick={() =>
                            router.post(
                                acknowledge.url({ locale }),
                                {},
                                {
                                    preserveScroll: true,
                                    only: [...reload],
                                },
                            )
                        }
                    >
                        {t('store.cart.price_ok')}
                    </Button>
                </div>
            )}
            <dl className="flex justify-between gap-4 text-base font-medium">
                <dt>{t('store.cart.subtotal')}</dt>
                <dd className="price">{format.price(cart.subtotal)}</dd>
            </dl>
            <p className="text-sm text-ink-600">
                {t('store.cart.cod')} · {t('store.cart.fee_later')}
            </p>
            {cart.blocked && (
                <p role="status" className="text-sm text-wine-900">
                    {t('store.cart.blocked')}
                </p>
            )}
            {cart.blocked ? (
                <Button disabled className="w-full">
                    {t('store.cart.checkout')}
                </Button>
            ) : (
                <Button asChild className="w-full">
                    <Link href={checkout.url({ locale })}>
                        {t('store.cart.checkout')}
                    </Link>
                </Button>
            )}
            {secondary}
        </div>
    );
}
