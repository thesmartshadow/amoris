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

export function AddedToast({ name }: { name: string }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <div
            role="status"
            className="flex w-full max-w-sm items-center justify-between gap-4 border-t border-foil-500 bg-ivory-50 py-3 ps-4 pe-2 text-ink-900 shadow-overlay"
        >
            <span className="text-sm">{t('store.toast.added', { name })}</span>
            <Button asChild variant="text" className="px-3 text-sm">
                <a href={`/${locale}#cart`}>{t('store.toast.view_cart')}</a>
            </Button>
        </div>
    );
}

export function showAddedToast(name: string) {
    toast.custom(() => <AddedToast name={name} />, { duration: 4000 });
}
