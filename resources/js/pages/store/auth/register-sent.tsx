// After registering (P07 step 0): one page for a new and a taken email, so the form never says
// whether an account exists. A new account signs in with the password just chosen; the way back
// (e.g. checkout) is kept for that sign-in.
import { Link, usePage } from '@inertiajs/react';
import { AuthPage, isolate } from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { create as login } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';

export default function RegisterSent({ email }: { email: string | null }) {
    const t = useT();
    const { locale } = usePage().props;

    return (
        <AuthPage
            title={t('store.auth.register_sent.title')}
            lead={
                email
                    ? t('store.auth.register_sent.lead', {
                          email: isolate(email),
                      })
                    : undefined
            }
        >
            <div className="grid gap-3 text-base leading-[1.8]">
                <p>{t('store.auth.register_sent.new')}</p>
                <p className="text-ink-600">
                    {t('store.auth.register_sent.existing')}
                </p>
            </div>
            <Button asChild className="w-full">
                <Link href={login.url({ locale })}>
                    {t('store.auth.register_sent.sign_in')}
                </Link>
            </Button>
        </AuthPage>
    );
}

RegisterSent.layout = StoreLayout;
