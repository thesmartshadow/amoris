// Order status and payment labels (text, never colour alone) and one order row.
import { Link } from '@inertiajs/react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { isolate } from '@/components/store/account/account-shell';
import { useFormatDate } from '@/lib/format-date';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type OrderStatus =
    | 'new'
    | 'confirmed'
    | 'preparing'
    | 'completed'
    | 'cancelled';

export type OrderSummary = {
    number: string;
    placedAt: string;
    status: OrderStatus;
    paymentStatus: 'unpaid' | 'paid';
    total: number;
    deliveryFee: number | null;
    items: number;
    href: string;
};

export function StatusLabel({
    status,
    className,
}: {
    status: OrderStatus;
    className?: string;
}) {
    const t = useT();

    return (
        <MiddotLabel
            className={cn(
                'text-sm',
                status === 'cancelled' ? 'text-ink-600' : 'text-ink-900',
                className,
            )}
        >
            {t(`store.order.status.${status}` as MessageKey)}
        </MiddotLabel>
    );
}

/** One order in a list: number + date at the start, status and total at the end. */
export function OrderRow({ order }: { order: OrderSummary }) {
    const t = useT();
    const format = useFormat();
    const date = useFormatDate();

    return (
        <li className="border-b border-sand-300">
            <Link
                href={order.href}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-4 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
            >
                <span className="font-medium underline-offset-4 group-hover:underline group-hover:decoration-foil-ink">
                    {t('store.account.orders.number', {
                        number: isolate(order.number),
                    })}
                </span>
                <span className="text-end price text-base">
                    {format.price(order.total)}
                </span>
                <span className="text-sm text-ink-600">
                    <time dateTime={order.placedAt}>
                        {date(order.placedAt)}
                    </time>
                    {' · '}
                    {t('store.account.orders.items', {
                        count: format.number(order.items),
                    })}
                </span>
                <StatusLabel
                    status={order.status}
                    className="justify-self-end"
                />
            </Link>
        </li>
    );
}
