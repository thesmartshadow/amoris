// A gender's collection — where the hero's pour lands (P01d). Men / women share the night
// stage (the canvas draws the ombré header); unisex has no night world, so its header is the
// CSS ombré. P05 adds filters, sort and pagination to this page.
import { usePage } from '@inertiajs/react';
import { NightPage } from '@/components/store/night/night-page';
import { CollectionPageBody } from '@/components/store/night/night-sections';
import { NightStage } from '@/components/store/night/stage';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { collection, home } from '@/routes/store';
import type { Gender, StoreCard } from '@/types/store';

type Props = { gender: Gender; products: StoreCard[] };

export default function Collection({ gender, products }: Props) {
    const t = useT();
    const { locale } = usePage().props;
    const title = t(`store.night.${gender}.collection`);

    if (gender === 'unisex') {
        return (
            <>
                <StoreHead title={title} />
                <main id="main">
                    <CollectionPageBody
                        gender="unisex"
                        products={products}
                        context={null}
                    />
                </main>
            </>
        );
    }

    return (
        <>
            <StoreHead title={title} />
            <NightPage
                view={gender}
                hrefs={{
                    night: home.url({ locale }),
                    men: collection.url({ locale, gender: 'men' }),
                    women: collection.url({ locale, gender: 'women' }),
                }}
            >
                {(context) => (
                    <CollectionPageBody
                        gender={gender}
                        products={products}
                        context={context}
                    />
                )}
            </NightPage>
        </>
    );
}

Collection.layout = [StoreLayout, NightStage];
