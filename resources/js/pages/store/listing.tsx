// Paper listings (P05): all perfumes, a brand, a category, offers. Content grid (DESIGN §4):
// calm and scannable; the AMORIS house brand page carries the house label under its title.
import { MiddotLabel } from '@/components/brand/middot-label';
import { ListingBody } from '@/components/store/listing/listing-body';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import type { ListingProps } from '@/types/store';

/** what the page is, above its title (only where the title alone does not say it) */
const KIND_LABEL: Partial<Record<string, MessageKey>> = {
    brand: 'store.brands.title',
    category: 'store.filter.category',
};

export default function Listing(props: ListingProps) {
    const t = useT();
    const { listing, seo } = props;

    return (
        <>
            <StoreHead
                title={listing.title}
                description={listing.description}
                canonical={seo.canonical}
                robots={seo.robots}
                prev={seo.prev}
                next={seo.next}
            />
            <main
                id="main"
                className={`min-h-svh bg-ivory-50 text-ink-900 ${CHROME_OFFSET}`}
            >
                <header className="mx-auto grid max-w-[calc(1360px+6rem)] gap-2 px-4 pt-8 pb-6 lg:px-12 lg:pt-14">
                    {KIND_LABEL[listing.kind] && (
                        <MiddotLabel className="text-sm text-ink-600">
                            {t(KIND_LABEL[listing.kind]!)}
                        </MiddotLabel>
                    )}
                    <h1 className="font-display text-3xl font-medium lg:text-5xl">
                        <bdi>{listing.title}</bdi>
                    </h1>
                    {listing.house && (
                        <p className="flex items-center gap-3 text-sm text-foil-ink">
                            <span
                                aria-hidden
                                className="h-px w-8 bg-foil-ink"
                            />
                            {t('store.listing.house')}
                        </p>
                    )}
                </header>
                <div className="px-4 pb-24 lg:px-12">
                    <ListingBody {...props} headingId="listing-products" />
                </div>
            </main>
        </>
    );
}

Listing.layout = StoreLayout;
