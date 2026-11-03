import { Head, usePage } from '@inertiajs/react';

// Placeholder storefront home (P0). Real layout and sections arrive in P4
// after the P1 design gate.
export default function StoreHome() {
    const { locale } = usePage().props;

    return (
        <>
            <Head title={locale === 'ar' ? 'الرئيسية' : 'Home'} />
            <main className="flex min-h-screen items-center justify-center p-6">
                <h1 className="text-3xl font-semibold" data-testid="store-home">
                    {locale === 'ar' ? 'أموريس للعطور' : 'AMORIS FRAGRANCE'}
                </h1>
            </main>
        </>
    );
}
