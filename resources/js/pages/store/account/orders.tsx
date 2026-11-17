// The customer's orders, newest first, ten per page (real ?page= links).
import { Link, usePage } from '@inertiajs/react';
import {
    AccountPage,
    EmptyState,
} from '@/components/store/account/account-shell';
import { OrderRow } from '@/components/store/account/order-bits';
import type { OrderSummary } from '@/components/store/account/order-bits';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { products } from '@/routes/store';

type Props = {
    orders: OrderSummary[];
    pagination: {
        current: number;
        last: number;
        prev: string | null;
        next: string | null;
    };
};

export default function Orders({ orders, pagination }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;

    return (
        <AccountPage section="orders" title={t('store.account.orders.title')}>
            {orders.length === 0 ? (
                <EmptyState
                    title={t('store.account.orders.empty_title')}
                    body={t('store.account.orders.empty_body')}
                    action={
                        <Button asChild>
                            <Link href={products.url({ locale })}>
                                {t('store.account.orders.empty_action')}
                            </Link>
                        </Button>
                    }
                />
            ) : (
                <div className="grid max-w-3xl gap-6">
                    <ul className="border-t border-sand-300">
                        {orders.map((o) => (
                            <OrderRow key={o.number} order={o} />
                        ))}
                    </ul>
                    {pagination.last > 1 && (
                        <nav
                            aria-label={t('store.account.orders.page', {
                                current: format.number(pagination.current),
                                last: format.number(pagination.last),
                            })}
                            className="flex items-center justify-between gap-4"
                        >
                            {pagination.prev ? (
                                <Button asChild variant="secondary">
                                    <Link href={pagination.prev} rel="prev">
                                        {t('store.account.orders.prev')}
                                    </Link>
                                </Button>
                            ) : (
                                <span />
                            )}
                            <span className="text-sm text-ink-600">
                                {t('store.account.orders.page', {
                                    current: format.number(pagination.current),
                                    last: format.number(pagination.last),
                                })}
                            </span>
                            {pagination.next ? (
                                <Button asChild variant="secondary">
                                    <Link href={pagination.next} rel="next">
                                        {t('store.account.orders.next')}
                                    </Link>
                                </Button>
                            ) : (
                                <span />
                            )}
                        </nav>
                    )}
                </div>
            )}
        </AccountPage>
    );
}

Orders.layout = StoreLayout;
