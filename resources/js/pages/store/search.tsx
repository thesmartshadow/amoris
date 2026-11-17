// The full search results page (P05): a real GET form (works without JavaScript), then the
// listing body ranked by relevance. Never indexed.
import { SearchIcon } from 'lucide-react';
import { ListingBody } from '@/components/store/listing/listing-body';
import { StoreHead } from '@/components/store/store-head';
import { searchInputProps } from '@/components/store/search/search-input';
import { useT } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import { cn } from '@/lib/utils';
import { controlClass } from '@/components/store/ui/field';
import type { ListingProps } from '@/types/store';

export default function Search(props: ListingProps) {
    const t = useT();
    const { listing, filters, seo } = props;
    const path = seo.canonical.split('?')[0];

    return (
        <>
            <StoreHead title={listing.title} robots="noindex, follow" />
            <main
                id="main"
                className={`min-h-svh bg-ivory-50 text-ink-900 ${CHROME_OFFSET}`}
            >
                <header className="mx-auto grid max-w-[calc(1360px+6rem)] gap-5 px-4 pt-8 pb-6 lg:px-12 lg:pt-14">
                    <h1 className="font-display text-3xl font-medium lg:text-4xl">
                        <bdi>{listing.title}</bdi>
                    </h1>
                    <form
                        role="search"
                        action={path}
                        method="get"
                        className="flex max-w-2xl gap-2"
                    >
                        <input
                            {...searchInputProps}
                            name="q"
                            // a new search from the overlay re-mounts the field with its term
                            key={filters.q}
                            defaultValue={filters.q}
                            aria-label={t('store.search.label')}
                            placeholder={t('store.search.placeholder')}
                            className={cn(controlClass, 'min-h-12 text-base')}
                        />
                        <button
                            type="submit"
                            aria-label={t('store.search.submit')}
                            className="grid min-h-12 min-w-12 place-items-center border border-foil-500 bg-navy-900 text-ivory-50 outline-none hover:bg-navy-800 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                        >
                            <SearchIcon aria-hidden className="size-5" />
                        </button>
                    </form>
                </header>
                <div className="px-4 pb-24 lg:px-12">
                    {filters.q === '' ? (
                        <p className="mx-auto max-w-[1360px] py-10 text-base text-ink-600">
                            {t('store.search.empty_page')}
                        </p>
                    ) : (
                        <ListingBody {...props} headingId="search-products" />
                    )}
                </div>
            </main>
        </>
    );
}

Search.layout = StoreLayout;
