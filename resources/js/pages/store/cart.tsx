// The cart page (P07): the same lines and summary as the drawer, on paper, with the summary in
// the thumb zone on phones (sticky foot) and beside the lines from lg.
import { usePage } from '@inertiajs/react';
import { EmptyCart } from '@/components/store/cart-feedback';
import {
    pageWidth,
    StatusNote,
} from '@/components/store/account/account-shell';
import { CartLines } from '@/components/store/cart/cart-lines';
import { CartSummary } from '@/components/store/cart/cart-summary';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import type { CartView } from '@/types/store';

const RELOAD = ['cart'];

export default function Cart({
    cart,
    status = null,
}: {
    cart: CartView;
    status?: string | null;
}) {
    const t = useT();
    const { errors } = usePage().props;

    return (
        <>
            <StoreHead title={t('store.cart.title')} robots="noindex" />
            <main
                id="main"
                className={cn(
                    'min-h-svh bg-ivory-50 text-ink-900',
                    CHROME_OFFSET,
                )}
            >
                <div
                    className={cn(
                        pageWidth,
                        'grid gap-6 py-8 lg:grid-cols-12 lg:gap-x-6 lg:py-12',
                    )}
                >
                    <h1 className="font-display text-3xl font-medium lg:col-span-12 lg:text-5xl">
                        {t('store.cart.title')}
                    </h1>
                    <div className="lg:col-span-12">
                        <StatusNote status={errors.cart ?? status} />
                    </div>
                    {cart.lines.length === 0 ? (
                        <div className="lg:col-span-6">
                            <EmptyCart />
                        </div>
                    ) : (
                        <>
                            <section
                                aria-label={t('store.cart.title')}
                                className="border-t border-sand-300 lg:col-span-7"
                            >
                                <CartLines lines={cart.lines} reload={RELOAD} />
                            </section>
                            <aside className="sticky bottom-0 z-10 -mx-4 border-t border-foil-500 bg-ivory-50 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:col-span-4 lg:col-start-9 lg:mx-0 lg:self-start lg:border-t-0 lg:p-0">
                                <CartSummary cart={cart} reload={RELOAD} />
                            </aside>
                        </>
                    )}
                </div>
            </main>
        </>
    );
}

Cart.layout = StoreLayout;
