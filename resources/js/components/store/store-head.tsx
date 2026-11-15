// <head> for store pages: the title and the hreflang alternates (same page in each locale,
// path + query kept; x-default = the root, which redirects to the owner's default locale).
import { Head, usePage } from '@inertiajs/react';

export function StoreHead({ title }: { title?: string }) {
    const { alternates } = usePage().props;

    return (
        <Head title={title}>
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
