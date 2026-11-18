// Order placed (P07): the number, what was ordered, where it goes, cash on delivery, the
// delivery fee or that it is set by phone, the owner's delivery note, and what happens next.
// A plain GET page (POST → redirect → GET): a refresh shows it again, never re-orders.
import { Link, usePage } from '@inertiajs/react';
import { MiddotLabel } from '@/components/brand/middot-label';
import {
    pageWidth,
    SectionTitle,
    StatusNote,
} from '@/components/store/account/account-shell';
import { AddressLines } from '@/components/store/account/address-lines';
import {
    LINK_SENT,
    VerifyForOrders,
} from '@/components/store/account/verify-for-orders';
import { StoreHead } from '@/components/store/store-head';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import { products } from '@/routes/store';
import type { Gender } from '@/types/store';

type Props = {
    order: {
        number: string;
        placedAt: string;
        lines: {
            name: string;
            brand: string;
            gender: Gender;
            size: number;
            qty: number;
            lineTotal: number;
        }[];
        subtotal: number;
        deliveryFee: number | null;
        feePending: boolean;
        total: number;
        shipping: {
            recipientName: string;
            phone: string;
            governorate: string;
            area: string;
            addressLine: string;
            notes: string | null;
        };
        href: string;
    };
    deliveryNote: string | null;
    status?: string | null;
};

export default function Done({ order, deliveryNote, status = null }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;

    return (
        <>
            <StoreHead title={t('store.done.title')} robots="noindex" />
            <main
                id="main"
                className={cn(
                    'min-h-svh bg-ivory-50 text-ink-900',
                    CHROME_OFFSET,
                )}
            >
                <div className="border-b border-foil-500 field-navy text-ivory-50">
                    <div className={cn(pageWidth, 'grid gap-3 py-10 lg:py-14')}>
                        <MiddotLabel className="text-sm text-foil-300">
                            {t('store.done.number')}
                        </MiddotLabel>
                        <p
                            className="justify-self-start price text-2xl"
                            dir="ltr"
                        >
                            <bdi>{order.number}</bdi>
                        </p>
                        <h1
                            tabIndex={-1}
                            className="font-display text-3xl font-medium outline-none lg:text-5xl"
                        >
                            {t('store.done.title')}
                        </h1>
                        <p className="max-w-[52ch] text-base leading-[1.8] text-ivory-100">
                            {t('store.done.next')}
                        </p>
                    </div>
                </div>
                <div
                    className={cn(
                        pageWidth,
                        'grid gap-10 py-8 lg:grid-cols-12 lg:gap-x-6 lg:py-12',
                    )}
                >
                    {status && status !== LINK_SENT && (
                        <div className="lg:col-span-12">
                            <StatusNote status={status} />
                        </div>
                    )}
                    <div className="empty:hidden lg:col-span-12">
                        <VerifyForOrders status={status} />
                    </div>
                    <section
                        aria-labelledby="done-items"
                        className="grid content-start gap-4 lg:col-span-7"
                    >
                        <SectionTitle id="done-items">
                            {t('store.checkout.summary')}
                        </SectionTitle>
                        <ul className="grid">
                            {order.lines.map((line, i) => (
                                <li
                                    key={i}
                                    data-gender={line.gender}
                                    className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-s-2 border-b border-sand-300 border-s-g-line py-3 ps-4"
                                >
                                    <span className="label-caps text-xs text-ink-600">
                                        <bdi dir="ltr">{line.brand}</bdi>
                                    </span>
                                    <span className="row-span-2 self-center text-end price">
                                        {format.price(line.lineTotal)}
                                    </span>
                                    <span className="font-display text-lg">
                                        <bdi>{line.name}</bdi>
                                    </span>
                                    <span className="col-span-2 text-sm text-ink-600">
                                        {t('store.card.sizes', {
                                            sizes: format.number(line.size),
                                        })}{' '}
                                        ·{' '}
                                        {t('store.account.order.qty', {
                                            qty: format.number(line.qty),
                                        })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <dl className="grid gap-2 text-base">
                            <div className="flex justify-between gap-4">
                                <dt>{t('store.checkout.subtotal')}</dt>
                                <dd className="price">
                                    {format.price(order.subtotal)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt>{t('store.checkout.delivery')}</dt>
                                <dd className="price">
                                    {order.deliveryFee === null
                                        ? t('store.checkout.fee_pending')
                                        : format.price(order.deliveryFee)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4 border-t border-ink-900 pt-2 text-lg font-medium">
                                <dt>{t('store.checkout.total')}</dt>
                                <dd className="price">
                                    {format.price(order.total)}
                                </dd>
                            </div>
                        </dl>
                        {order.feePending && (
                            <p className="text-sm text-ink-600">
                                {t('store.done.fee_pending')}
                            </p>
                        )}
                    </section>
                    <div className="grid content-start gap-8 lg:col-span-4 lg:col-start-9">
                        <section
                            aria-labelledby="done-address"
                            className="grid gap-3"
                        >
                            <SectionTitle id="done-address">
                                {t('store.done.deliver_to')}
                            </SectionTitle>
                            <AddressLines address={order.shipping} />
                        </section>
                        <section
                            aria-labelledby="done-payment"
                            className="grid gap-2"
                        >
                            <SectionTitle id="done-payment">
                                {t('store.checkout.payment')}
                            </SectionTitle>
                            <MiddotLabel className="text-base">
                                {t('store.checkout.cod')}
                            </MiddotLabel>
                            <p className="text-sm text-ink-600">
                                {t('store.done.cod')}
                            </p>
                            {deliveryNote && (
                                <p dir="auto" className="text-sm text-ink-600">
                                    {deliveryNote}
                                </p>
                            )}
                        </section>
                        <div className="grid gap-3">
                            <Button asChild className="w-full">
                                <Link href={order.href}>
                                    {t('store.done.follow')}
                                </Link>
                            </Button>
                            <Button
                                asChild
                                variant="secondary"
                                className="w-full"
                            >
                                <Link href={products.url({ locale })}>
                                    {t('store.done.continue')}
                                </Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </main>
        </>
    );
}

Done.layout = StoreLayout;
