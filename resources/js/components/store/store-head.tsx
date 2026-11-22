// <head> for store pages: the title, the meta description and the hreflang alternates (same page in each locale,
// path + query kept; x-default = the same page in the owner's default locale, P09). P05: canonical,
// robots (filtered / search views are noindex), prev/next page links and JSON-LD. P09: Open Graph + Twitter
// card on every indexable page (the owner's share image unless the page has its own), no alternates on
// error pages.
import { Head, usePage } from '@inertiajs/react';

export function StoreHead({
    title,
    description,
    canonical,
    robots,
    prev,
    next,
    image,
    jsonLd,
    type = 'website',
    alternates: withAlternates = true,
}: {
    title?: string;
    /** the page's own description; the owner's SEO default otherwise */
    description?: string | null;
    canonical?: string;
    robots?: string | null;
    prev?: string | null;
    next?: string | null;
    /** absolute URL of the page's own share image (a product photo); the store's otherwise */
    image?: string | null;
    /** server-encoded JSON (`<` already escaped as <, so it cannot close the tag) */
    jsonLd?: string;
    type?: 'website' | 'product';
    /** false on error pages: the missing URL has no other-language version */
    alternates?: boolean;
}) {
    const { alternates, shell, locale } = usePage().props;
    const meta = description ?? shell?.description;
    const indexable = !robots?.includes('noindex');
    const url = canonical ?? alternates?.[locale];
    // the owner's "default title" (SEO settings) is the fallback for a page without its own
    const shareTitle = title ?? shell?.seo.title ?? shell?.seo.siteName;
    const shareImage = image ?? shell?.seo.image;

    return (
        <Head title={title}>
            {meta && <meta name="description" content={meta} />}
            {robots && <meta name="robots" content={robots} />}
            {canonical && <link rel="canonical" href={canonical} />}
            {prev && <link rel="prev" href={prev} />}
            {next && <link rel="next" href={next} />}
            {withAlternates &&
                alternates &&
                (['ar', 'en'] as const).map((l) => (
                    <link
                        key={l}
                        rel="alternate"
                        hrefLang={l}
                        href={alternates[l]}
                    />
                ))}
            {withAlternates && alternates && (
                <link
                    rel="alternate"
                    hrefLang="x-default"
                    href={alternates[shell?.seo.defaultLocale ?? 'ar']}
                />
            )}
            {indexable && <meta property="og:type" content={type} />}
            {indexable && shell?.seo.siteName && (
                <meta property="og:site_name" content={shell.seo.siteName} />
            )}
            {indexable && shareTitle && (
                <meta property="og:title" content={shareTitle} />
            )}
            {indexable && meta && (
                <meta property="og:description" content={meta} />
            )}
            {indexable && url && <meta property="og:url" content={url} />}
            {indexable && (
                <meta
                    property="og:locale"
                    content={locale === 'ar' ? 'ar_IQ' : 'en_US'}
                />
            )}
            {indexable && (
                <meta
                    property="og:locale:alternate"
                    content={locale === 'ar' ? 'en_US' : 'ar_IQ'}
                />
            )}
            {indexable && shareImage && (
                <meta property="og:image" content={shareImage} />
            )}
            {indexable && (
                <meta name="twitter:card" content="summary_large_image" />
            )}
            {indexable && shareTitle && (
                <meta name="twitter:title" content={shareTitle} />
            )}
            {indexable && meta && (
                <meta name="twitter:description" content={meta} />
            )}
            {indexable && shareImage && (
                <meta name="twitter:image" content={shareImage} />
            )}
            {jsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: jsonLd }}
                />
            )}
        </Head>
    );
}
