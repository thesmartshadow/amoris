// <head> for store pages: the title, the meta description and the hreflang alternates (same page in each locale,
// path + query kept; x-default = the root, which redirects to the owner's default locale). P05: canonical,
// robots (filtered / search views are noindex), prev/next page links, Open Graph and JSON-LD.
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
}: {
    title?: string;
    /** the page's own description; the owner's SEO default otherwise */
    description?: string | null;
    canonical?: string;
    robots?: string | null;
    prev?: string | null;
    next?: string | null;
    image?: string | null;
    /** server-encoded JSON (`<` already escaped as <, so it cannot close the tag) */
    jsonLd?: string;
}) {
    const { alternates, shell, locale } = usePage().props;
    const meta = description ?? shell?.description;

    return (
        <Head title={title}>
            {meta && <meta name="description" content={meta} />}
            {robots && <meta name="robots" content={robots} />}
            {canonical && <link rel="canonical" href={canonical} />}
            {prev && <link rel="prev" href={prev} />}
            {next && <link rel="next" href={next} />}
            {alternates &&
                (['ar', 'en'] as const).map((l) => (
                    <link
                        key={l}
                        rel="alternate"
                        hrefLang={l}
                        href={alternates[l]}
                    />
                ))}
            {alternates && (
                <link
                    rel="alternate"
                    hrefLang="x-default"
                    href={new URL('/', alternates.ar).toString()}
                />
            )}
            {canonical && title && <meta property="og:title" content={title} />}
            {canonical && <meta property="og:url" content={canonical} />}
            {canonical && (
                <meta
                    property="og:locale"
                    content={locale === 'ar' ? 'ar_IQ' : 'en_US'}
                />
            )}
            {image && <meta property="og:image" content={image} />}
            {jsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: jsonLd }}
                />
            )}
        </Head>
    );
}
