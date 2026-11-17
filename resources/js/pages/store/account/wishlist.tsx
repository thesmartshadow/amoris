// The wishlist (P06): the customer's hearts as storefront cards, newest first. Un-hearting a
// card here drops it from the page (the products are reloaded with the wishlist).
import { Link, usePage } from '@inertiajs/react';
import {
    AccountPage,
    EmptyState,
} from '@/components/store/account/account-shell';
import { StoreCard } from '@/components/store/store-card';
import { Button } from '@/components/store/ui/button';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { products as productsRoute } from '@/routes/store';
import type { StoreCard as Card } from '@/types/store';

type Props = { products: Card[]; unavailable: number };

export default function Wishlist({ products, unavailable }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;

    return (
        <AccountPage
            section="wishlist"
            title={t('store.account.wishlist.title')}
        >
            <div className="grid gap-6">
                {unavailable > 0 && (
                    <p className="text-base text-ink-600">
                        {t('store.account.wishlist.unavailable', {
                            count: format.number(unavailable),
                        })}
                    </p>
                )}
                {products.length === 0 ? (
                    <EmptyState
                        title={t('store.account.wishlist.empty_title')}
                        body={t('store.account.wishlist.empty_body')}
                        action={
                            <Button asChild>
                                <Link href={productsRoute.url({ locale })}>
                                    {t('store.account.orders.empty_action')}
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
                        {products.map((p, i) => (
                            <li key={p.id}>
                                <StoreCard
                                    product={p}
                                    eager={i < 2}
                                    reloadOnHeart={['products', 'unavailable']}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </AccountPage>
    );
}

Wishlist.layout = StoreLayout;
