// The account's front page (P06): greeting, email confirmation when pending, latest orders,
// the default address, the wishlist count, and sign-out (the nav's sign-out is desktop only).
import { Link, useForm, usePage } from '@inertiajs/react';
import {
    AccountPage,
    isolate,
    EmptyState,
    ReviewNotice,
    SectionTitle,
    StatusNote,
} from '@/components/store/account/account-shell';
import { AddressLines } from '@/components/store/account/address-lines';
import type { Address } from '@/components/store/account/address-lines';
import { OrderRow } from '@/components/store/account/order-bits';
import type { OrderSummary } from '@/components/store/account/order-bits';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { destroy as logout } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { products, wishlist } from '@/routes/store';
import { addresses, orders as ordersRoute } from '@/routes/store/account';
import { send } from '@/routes/verification';

type Props = {
    profile: {
        name: string;
        email: string;
        phone: string | null;
        verified: boolean;
    };
    defaultAddress: Address | null;
    orders: OrderSummary[];
    counts: {
        orders: number;
        addresses: number;
        wishlist: number;
        addressesToReview: number;
    };
    status?: string | null;
};

const textLink =
    'inline-flex min-h-11 items-center underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink';

export default function Overview({
    profile,
    defaultAddress,
    orders,
    counts,
    status,
}: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const resend = useForm({});

    return (
        <AccountPage
            section="overview"
            title={t('store.account.greeting', { name: isolate(profile.name) })}
        >
            <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-6">
                <div className="grid content-start gap-4 lg:col-span-12">
                    <StatusNote
                        status={
                            status === 'verification-link-sent'
                                ? t('store.auth.verify.sent')
                                : status
                        }
                    />
                    {!profile.verified && (
                        <form
                            method="post"
                            action={send.url({ locale })}
                            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border border-sand-300 px-4 py-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                resend.post(send.url({ locale }), {
                                    preserveScroll: true,
                                });
                            }}
                        >
                            <p className="text-base">
                                {t('store.account.unverified')}
                            </p>
                            <Button
                                type="submit"
                                variant="text"
                                disabled={resend.processing}
                            >
                                {t('store.account.unverified_action')}
                            </Button>
                        </form>
                    )}
                    {counts.addressesToReview > 0 && (
                        <ReviewNotice>
                            <p>
                                {t('store.account.overview.review_addresses')}
                            </p>
                            <Link
                                href={addresses.url({ locale })}
                                className={textLink}
                            >
                                {t('store.account.overview.review_action')}
                            </Link>
                        </ReviewNotice>
                    )}
                </div>

                <section
                    aria-labelledby="latest-orders"
                    className="grid content-start gap-2 lg:col-span-7"
                >
                    <SectionTitle
                        id="latest-orders"
                        action={
                            counts.orders > 0 ? (
                                <Link
                                    href={ordersRoute.url({ locale })}
                                    className={textLink}
                                >
                                    {t('store.account.overview.all_orders', {
                                        count: format.number(counts.orders),
                                    })}
                                </Link>
                            ) : null
                        }
                    >
                        {t('store.account.overview.latest')}
                    </SectionTitle>
                    {orders.length > 0 ? (
                        <ul>
                            {orders.map((o) => (
                                <OrderRow key={o.number} order={o} />
                            ))}
                        </ul>
                    ) : (
                        <EmptyState
                            title={t('store.account.orders.empty_title')}
                            body={t('store.account.orders.empty_body')}
                            action={
                                <Button asChild variant="secondary">
                                    <Link href={products.url({ locale })}>
                                        {t('store.account.orders.empty_action')}
                                    </Link>
                                </Button>
                            }
                        />
                    )}
                </section>

                <div className="grid content-start gap-10 lg:col-span-4 lg:col-start-9">
                    <section
                        aria-labelledby="default-address"
                        className="grid content-start gap-3"
                    >
                        <SectionTitle id="default-address">
                            {t('store.account.overview.default_address')}
                        </SectionTitle>
                        {defaultAddress ? (
                            <AddressLines address={defaultAddress} />
                        ) : (
                            <p className="text-base text-ink-600">
                                {/* addresses kept through a reset have no default (P08) */}
                                {counts.addresses > 0
                                    ? t('store.account.overview.no_default')
                                    : t('store.account.overview.no_address')}
                            </p>
                        )}
                        <Link
                            href={addresses.url({ locale })}
                            className={textLink}
                        >
                            {counts.addresses > 0
                                ? t('store.account.overview.manage_addresses', {
                                      count: format.number(counts.addresses),
                                  })
                                : t('store.account.addresses.add')}
                        </Link>
                    </section>

                    <section
                        aria-labelledby="wishlist-count"
                        className="grid content-start gap-3"
                    >
                        <SectionTitle id="wishlist-count">
                            {t('store.account.nav.wishlist')}
                        </SectionTitle>
                        <p className="text-base">
                            {t('store.account.overview.wishlist', {
                                count: format.number(counts.wishlist),
                            })}
                        </p>
                        <Link
                            href={wishlist.url({ locale })}
                            className={textLink}
                        >
                            {t('store.account.overview.open_wishlist')}
                        </Link>
                    </section>

                    <div className="border-t border-sand-300 pt-4">
                        <Button
                            asChild
                            variant="secondary"
                            className="w-full lg:w-auto"
                        >
                            <Link
                                href={logout.url({ locale })}
                                method="post"
                                as="button"
                            >
                                {t('store.auth.signout')}
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        </AccountPage>
    );
}

Overview.layout = StoreLayout;
