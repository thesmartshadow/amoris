// A gender's collection — where the hero's pour lands (P01d). Men / women share the night
// stage (the canvas draws the ombré header); unisex has no night world, so its header is the
// CSS ombré. P05: the body is the full listing (filters, sort, load more).
import { usePage } from '@inertiajs/react';
import { NightPage } from '@/components/store/night/night-page';
import { CollectionPageBody } from '@/components/store/night/night-sections';
import { NightStage } from '@/components/store/night/stage';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { collection, home } from '@/routes/store';
import type { Gender, ListingProps } from '@/types/store';

type Props = ListingProps & { gender: Gender };

export default function Collection({ gender, ...listing }: Props) {
    const t = useT();
    const { locale } = usePage().props;
    const title = t(`store.night.${gender}.collection`);
    const head = (
        <StoreHead
            title={title}
            canonical={listing.seo.canonical}
            robots={listing.seo.robots}
            prev={listing.seo.prev}
            next={listing.seo.next}
        />
    );

    if (gender === 'unisex') {
        return (
            <>
                {head}
                <main id="main">
                    <CollectionPageBody
                        gender="unisex"
                        listing={listing}
                        context={null}
                    />
                </main>
            </>
        );
    }

    return (
        <>
            {head}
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
                        listing={listing}
                        context={context}
                    />
                )}
            </NightPage>
        </>
    );
}

Collection.layout = [StoreLayout, NightStage];
