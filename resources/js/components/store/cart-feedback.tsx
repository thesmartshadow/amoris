// Empty cart (inside the cart sheet) and the add-to-cart toast.
import { usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import { Monogram } from '@/components/brand/logo';
import { useT } from '@/lib/i18n';
import { Button } from './ui/button';

export function EmptyCart() {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
            <Monogram title="" className="h-12 w-auto text-foil-ink" />
            <h3 className="font-display text-xl text-ink-900">
                {t('store.cart.empty_title')}
            </h3>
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
                <a href={href}>{action}</a>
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
            href={`/${locale}#cart`}
        />
    );
}

/** Returns `show(name)`: the strings are resolved here, inside the page, then handed to Sonner. */
export function useShowAddedToast(): (name: string) => void {
    const t = useT();
    const { locale } = usePage().props;

    return (name: string) => {
        const message = t('store.toast.added', { name });
        const action = t('store.toast.view_cart');
        toast.custom(
            () => (
                <AddedToastView
                    message={message}
                    action={action}
                    href={`/${locale}#cart`}
                />
            ),
            { duration: 4000 },
        );
    };
}
