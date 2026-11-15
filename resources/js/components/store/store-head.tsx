// <head> for store pages: the title, the meta description and the hreflang alternates (same page in each locale,
// path + query kept; x-default = the root, which redirects to the owner's default locale).
import { Head, usePage } from '@inertiajs/react';

export function StoreHead({
    title,
    description,
}: {
    title?: string;
    /** the page's own description; the owner's SEO default otherwise */
    description?: string;
}) {
    const { alternates, shell } = usePage().props;
    const meta = description ?? shell?.description;

    return (
        <Head title={title}>
            {meta && <meta name="description" content={meta} />}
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
        </Head>
    );
}
