// The cart drawer (P07): mounted once in the store layout; the header bag and the add-to-cart
// toast open it. Its lines come from the `cartDrawer` prop, fetched by a partial reload on open
// (nothing extra on page loads). End-side sheet; the checkout button sits in the pinned footer.
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EmptyCart } from '@/components/store/cart-feedback';
import { Overlay, SheetContent } from '@/components/store/ui/overlay';
import { useT } from '@/lib/i18n';
import { cart as cartPage } from '@/routes/store';
import { CartLines } from './cart-lines';
import { OPEN_CART } from './cart-events';
import { CartSummary } from './cart-summary';

const RELOAD = ['cartDrawer'];

export function CartHost() {
    const t = useT();
    const { cartDrawer, locale } = usePage().props;
    const [open, setOpen] = useState(false);
    // what had the focus when the sheet was asked to open (P09 a11y A11)
    const opener = useRef<Element | null>(null);

    useEffect(() => {
        const show = () => {
            opener.current = document.activeElement;
            // "added" toasts would sit over the drawer's checkout button on a phone
            toast.dismiss();
            setOpen(true);
            router.reload({ only: [...RELOAD, 'cartCount'] });
        };
        window.addEventListener(OPEN_CART, show);
        // the layout persists across visits: a real page visit (checkout, a product) closes it;
        // the drawer's own partial reloads (`only: …`) do not
        const stop = router.on('start', (event) => {
            if (event.detail.visit.only.length === 0) {
                setOpen(false);
            }
        });

        return () => {
            window.removeEventListener(OPEN_CART, show);
            stop();
        };
    }, []);

    const empty = cartDrawer !== undefined && cartDrawer.lines.length === 0;

    return (
        // always mounted: Radix keeps the sheet for its exit fade, then unmounts it
        <Overlay open={open} onOpenChange={setOpen}>
            {
                <SheetContent
                    title={t('store.cart.title')}
                    closeLabel={t('store.cart.close')}
                    // P09 (a11y A11): opened from a toast that has since gone (or by script):
                    // focus returns to the header's cart link, not to the page body
                    onCloseAutoFocus={(event) => {
                        const from = opener.current;
                        if (
                            from &&
                            from !== document.body &&
                            from.isConnected
                        ) {
                            return;
                        }
                        const cartLink = document.querySelector<HTMLElement>(
                            'header [data-cart-target]',
                        );
                        if (cartLink) {
                            event.preventDefault();
                            cartLink.focus();
                        }
                    }}
                    footer={
                        cartDrawer && !empty ? (
                            <CartSummary
                                cart={cartDrawer}
                                reload={RELOAD}
                                secondary={
                                    <Link
                                        href={cartPage.url({ locale })}
                                        onClick={() => setOpen(false)}
                                        className="inline-flex min-h-11 items-center justify-center text-sm underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                                    >
                                        {t('store.cart.view_page')}
                                    </Link>
                                }
                            />
                        ) : undefined
                    }
                >
                    {cartDrawer === undefined ? (
                        <div aria-busy="true" className="grid gap-3 p-4">
                            {[0, 1].map((i) => (
                                <div
                                    key={i}
                                    className="h-24 animate-pulse bg-ivory-100 motion-reduce:animate-none"
                                />
                            ))}
                        </div>
                    ) : empty ? (
                        <EmptyCart />
                    ) : (
                        <div className="px-4">
                            <CartLines
                                lines={cartDrawer.lines}
                                reload={RELOAD}
                            />
                        </div>
                    )}
                </SheetContent>
            }
        </Overlay>
    );
}
