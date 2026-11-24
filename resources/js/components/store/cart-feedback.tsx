// Empty cart (inside the cart sheet), the add-to-cart toast and the cart-merge notice.
import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Monogram } from '@/components/brand/logo';
import { isolate } from '@/components/store/account/account-shell';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cart } from '@/routes/store';
import { openCart } from './cart/cart-events';
import { Button } from './ui/button';

export function EmptyCart() {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
            <Monogram title="" className="h-12 w-auto text-foil-ink" />
            {/* h2 (P09 axe heading-order: it follows the cart page's h1); the focus lands here
                after the last line is removed */}
            <h2
                data-cart-heading
                tabIndex={-1}
                className="font-display text-xl text-ink-900 outline-none"
            >
                {t('store.cart.empty_title')}
            </h2>
            <p className="max-w-xs text-base text-ink-600">
                {t('store.cart.empty_body')}
            </p>
            <Button asChild>
                <a href={`/${locale}`}>{t('store.cart.empty_action')}</a>
            </Button>
        </div>
    );
}

/** The toast itself: no hooks, because Sonner renders it outside the Inertia page tree. */
function AddedToastView({
    message,
    action,
    href,
}: {
    message: string;
    action: string;
    href: string;
}) {
    return (
        <div
            role="status"
            // fills Sonner's container so the visible box is the centred one
            className="flex w-[var(--width)] max-w-full items-center justify-between gap-4 border-t border-foil-500 bg-ivory-50 py-3 ps-4 pe-2 text-ink-900 shadow-overlay"
        >
            <span className="text-sm">{message}</span>
            <Button asChild variant="text" className="px-3 text-sm">
                <a
                    href={href}
                    onClick={(e) => {
                        // the drawer when JavaScript runs; the cart page otherwise
                        e.preventDefault();
                        openCart();
                    }}
                >
                    {action}
                </a>
            </Button>
        </div>
    );
}

/** Inline preview (design lab). */
export function AddedToast({ name }: { name: string }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <AddedToastView
            message={t('store.toast.added', { name })}
            action={t('store.toast.view_cart')}
            href={cart.url({ locale })}
        />
    );
}

/** Returns `show(name)`: the strings are resolved here, inside the page, then handed to Sonner. */
export function useShowAddedToast(): (name: string) => void {
    const t = useT();
    const { locale } = usePage().props;

    return (name: string) => {
        // P09 (a11y A9): a Latin name inside the Arabic sentence keeps its own direction
        const message = t('store.toast.added', { name: isolate(name) });
        const action = t('store.toast.view_cart');
        toast.custom(
            () => (
                <AddedToastView
                    message={message}
                    action={action}
                    href={cart.url({ locale })}
                />
            ),
            { duration: 4000 },
        );
    };
}

type MergeNote = {
    variant: number;
    name: string;
    size: number;
    reason: 'reduced' | 'removed';
    qty: number;
};

/**
 * Signing in joins the guest cart to the customer's (P06). When a line had to be reduced to
 * what is in stock, or a size is no longer sold, the server flashes `cartMerged` and the
 * customer is told which, line by line (it stays until closed: it is information, not a ping).
 */
export function useCartMergedNotice(): void {
    const t = useT();
    const format = useFormat();
    const tRef = useRef({ t, format });
    tRef.current = { t, format };

    useEffect(
        () =>
            router.on('flash', (event) => {
                const notes = (event as CustomEvent).detail?.flash
                    ?.cartMerged as MergeNote[] | undefined;
                if (!notes?.length) {
                    return;
                }
                const { t, format } = tRef.current;
                const title = t('store.cart.merged.title');
                const lines = notes.map((n) =>
                    t(`store.cart.merged.${n.reason}`, {
                        name: n.name,
                        size: format.number(n.size),
                        qty: format.number(n.qty),
                    }),
                );
                const close = t('store.cart.merged.close');
                toast.custom(
                    (id) => (
                        <div
                            role="status"
                            className="grid w-[var(--width)] max-w-full gap-2 border-t border-foil-500 bg-ivory-50 py-3 ps-4 pe-2 text-ink-900 shadow-overlay"
                        >
                            <div className="flex items-center justify-between gap-4">
                                <p className="font-medium">{title}</p>
                                <Button
                                    variant="text"
                                    className="px-3 text-sm"
                                    onClick={() => toast.dismiss(id)}
                                >
                                    {close}
                                </Button>
                            </div>
                            <ul className="grid gap-1 pe-2 text-sm">
                                {lines.map((line, i) => (
                                    <li key={i}>{line}</li>
                                ))}
                            </ul>
                        </div>
                    ),
                    { duration: Infinity },
                );
            }),
        [],
    );
}
