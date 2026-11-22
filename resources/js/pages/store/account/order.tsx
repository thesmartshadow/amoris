// One order (P06), read from its snapshot: lines, totals, where it goes, the status steps and
// payment. "Cancel order" appears only while the owner's rule (snapshotted at placement) allows
// it, and asks once before cancelling — it cannot be undone.
import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeftIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import {
    AccountPage,
    isolate,
    returnFocus,
    SectionTitle,
    StatusNote,
    withNode,
} from '@/components/store/account/account-shell';
import {
    LINK_SENT,
    VerifyForOrders,
} from '@/components/store/account/verify-for-orders';
import { AddressLines } from '@/components/store/account/address-lines';
import { StatusLabel } from '@/components/store/account/order-bits';
import type {
    OrderStatus,
    OrderSummary,
} from '@/components/store/account/order-bits';
import { Button } from '@/components/store/ui/button';
import {
    DialogContent,
    Overlay,
    OverlayClose,
} from '@/components/store/ui/overlay';
import { useFormatDate } from '@/lib/format-date';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { orders } from '@/routes/store/account';
import type { Gender } from '@/types/store';

type Props = {
    order: OrderSummary & {
        subtotal: number;
        discountTotal: number;
        lines: {
            name: string;
            brand: string;
            gender: Gender;
            size: number;
            qty: number;
            unitPrice: number;
            lineTotal: number;
        }[];
        shipping: {
            recipientName: string;
            phone: string;
            governorate: string;
            area: string;
            addressLine: string;
            notes: string | null;
        };
        customerNote: string | null;
        history: { status: OrderStatus; at: string }[];
        paidAt: string | null;
        canCancel: boolean;
        cancelHref: string;
    };
    status?: string | null;
};

function Row({
    label,
    value,
    strong = false,
}: {
    label: string;
    value: string;
    strong?: boolean;
}) {
    return (
        <div
            className={
                strong
                    ? 'flex justify-between gap-4 border-t border-ink-900 pt-3 text-lg font-medium'
                    : 'flex justify-between gap-4'
            }
        >
            <dt>{label}</dt>
            <dd className="price">{value}</dd>
        </div>
    );
}

export default function Order({ order, status }: Props) {
    const t = useT();
    const format = useFormat();
    const date = useFormatDate();
    const { locale, errors } = usePage().props;
    const [confirming, setConfirming] = useState(false);
    // the history records changes; placing the order is its first step (unless recorded)
    const steps =
        order.history[0]?.status === 'new'
            ? order.history
            : [
                  { status: 'new' as const, at: order.placedAt },
                  ...order.history,
              ];
    const cancel = useForm({});
    const opener = useRef<HTMLButtonElement>(null);

    return (
        <AccountPage
            section="orders"
            title={t('store.account.orders.number', {
                number: isolate(order.number),
            })}
            heading={withNode(
                t('store.account.orders.number'),
                'number',
                <bdi dir="ltr" className="whitespace-nowrap">
                    {order.number}
                </bdi>,
            )}
        >
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-6">
                <div className="grid content-start gap-4 lg:col-span-12">
                    <Link
                        href={orders.url({ locale })}
                        className="inline-flex min-h-11 items-center gap-2 justify-self-start text-base underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                    >
                        <ArrowLeftIcon
                            aria-hidden
                            className="size-4 rtl:-scale-x-100"
                        />
                        {t('store.account.order.back')}
                    </Link>
                    <StatusNote status={status === LINK_SENT ? null : status} />
                    {errors.cancel && (
                        <p
                            role="alert"
                            className="border-s-2 border-wine-900 bg-ivory-100 px-4 py-3 text-base text-wine-900"
                        >
                            {errors.cancel}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                        <StatusLabel
                            status={order.status}
                            className="text-base"
                        />
                        <span className="text-base text-ink-600">
                            <time dateTime={order.placedAt}>
                                {date(order.placedAt, true)}
                            </time>
                        </span>
                    </div>
                    {/* after the order's own status line, before the items (critic P08) */}
                    <VerifyForOrders status={status} />
                </div>

                <section
                    aria-labelledby="order-lines"
                    className="grid content-start gap-4 lg:col-span-7"
                >
                    <SectionTitle id="order-lines">
                        {t('store.account.order.lines')}
                    </SectionTitle>
                    <ul className="grid">
                        {order.lines.map((line, i) => (
                            <li
                                key={i}
                                data-gender={line.gender}
                                className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-s-2 border-b border-sand-300 border-s-g-line py-4 ps-4"
                            >
                                <span className="label-caps text-xs text-ink-600">
                                    <bdi dir="ltr" lang="en">
                                        {line.brand}
                                    </bdi>
                                </span>
                                <span className="row-span-2 self-center text-end price text-base">
                                    {format.price(line.lineTotal)}
                                </span>
                                <span className="font-display text-lg">
                                    <bdi>{line.name}</bdi>
                                </span>
                                <span className="col-span-2 text-sm text-ink-600">
                                    {t('store.card.sizes', {
                                        sizes: format.number(line.size),
                                    })}
                                    {' · '}
                                    {t('store.account.order.qty', {
                                        qty: format.number(line.qty),
                                    })}
                                    {' · '}
                                    <span className="price">
                                        {format.price(line.unitPrice)}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                    <dl className="grid gap-2 text-base">
                        <Row
                            label={t('store.account.order.subtotal')}
                            value={format.price(order.subtotal)}
                        />
                        {order.discountTotal > 0 && (
                            <Row
                                label={t('store.account.order.discount')}
                                value={isolate(
                                    `− ${format.price(order.discountTotal)}`,
                                )}
                            />
                        )}
                        <Row
                            label={t('store.account.order.delivery')}
                            value={
                                order.deliveryFee === null
                                    ? t('store.account.order.delivery_pending')
                                    : format.price(order.deliveryFee)
                            }
                        />
                        <Row
                            label={t('store.account.order.total')}
                            value={format.price(order.total)}
                            strong
                        />
                    </dl>
                </section>

                <div className="grid content-start gap-10 lg:col-span-4 lg:col-start-9">
                    <section
                        aria-labelledby="order-steps"
                        className="grid content-start gap-3"
                    >
                        <SectionTitle id="order-steps">
                            {t('store.account.order.history')}
                        </SectionTitle>
                        <ol className="grid gap-3 border-s border-foil-ink ps-4">
                            {steps.map((step, i) => (
                                <li key={i} className="grid">
                                    <span className="font-medium">
                                        {t(
                                            `store.order.status.${step.status}` as MessageKey,
                                        )}
                                    </span>
                                    <time
                                        dateTime={step.at}
                                        className="text-sm text-ink-600"
                                    >
                                        {date(step.at, true)}
                                    </time>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section
                        aria-labelledby="order-payment"
                        className="grid content-start gap-2"
                    >
                        <SectionTitle id="order-payment">
                            {t('store.account.order.payment')}
                        </SectionTitle>
                        <MiddotLabel className="text-base">
                            {t(
                                `store.order.payment.${order.paymentStatus}` as MessageKey,
                            )}
                        </MiddotLabel>
                        {order.paidAt && (
                            <p className="text-sm text-ink-600">
                                {t('store.account.order.paid_at', {
                                    date: date(order.paidAt),
                                })}
                            </p>
                        )}
                    </section>

                    <section
                        aria-labelledby="order-shipping"
                        className="grid content-start gap-3"
                    >
                        <SectionTitle id="order-shipping">
                            {t('store.account.order.shipping')}
                        </SectionTitle>
                        <AddressLines address={order.shipping} />
                        {order.customerNote && (
                            <p className="text-base">
                                <span className="text-ink-600">
                                    {t('store.account.order.note')}:{' '}
                                </span>
                                <span dir="auto">{order.customerNote}</span>
                            </p>
                        )}
                    </section>

                    {order.canCancel && (
                        <Overlay open={confirming} onOpenChange={setConfirming}>
                            <Button
                                ref={opener}
                                variant="secondary"
                                className="w-full"
                                onClick={() => setConfirming(true)}
                            >
                                {t('store.account.order.cancel')}
                            </Button>
                            <DialogContent
                                title={t('store.account.order.cancel_title', {
                                    number: isolate(order.number),
                                })}
                                onCloseAutoFocus={(e) => {
                                    e.preventDefault();
                                    returnFocus(opener.current);
                                }}
                                description={t(
                                    'store.account.order.cancel_body',
                                )}
                            >
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <OverlayClose asChild>
                                        <Button variant="secondary">
                                            {t(
                                                'store.account.order.cancel_keep',
                                            )}
                                        </Button>
                                    </OverlayClose>
                                    <Button
                                        disabled={cancel.processing}
                                        onClick={() =>
                                            cancel.post(order.cancelHref, {
                                                preserveScroll: true,
                                                onFinish: () =>
                                                    setConfirming(false),
                                            })
                                        }
                                    >
                                        {t(
                                            'store.account.order.cancel_confirm',
                                        )}
                                    </Button>
                                </div>
                            </DialogContent>
                        </Overlay>
                    )}
                </div>
            </div>
        </AccountPage>
    );
}

Order.layout = StoreLayout;
