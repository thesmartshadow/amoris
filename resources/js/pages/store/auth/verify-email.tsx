// "Confirm your email" (P06). Verification only gates checkout when the owner turns
// `accounts.require_verified_email` on, so the account stays one tap away.
import { Link, useForm, usePage } from '@inertiajs/react';
import {
    AuthPage,
    isolate,
    StatusNote,
} from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import { account } from '@/routes/store';
import { send } from '@/routes/verification';

export default function VerifyEmail({ status }: { status?: string | null }) {
    const t = useT();
    const { locale, auth } = usePage().props;
    const form = useForm({});

    return (
        <AuthPage
            title={t('store.auth.verify.title')}
            lead={t('store.auth.verify.lead', {
                email: isolate(auth.user?.email ?? ''),
            })}
            aside={
                <Link
                    href={account.url({ locale })}
                    className="inline-flex min-h-11 items-center underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                >
                    {t('store.auth.verify.later')}
                </Link>
            }
        >
            {/* Fortify answers with a fixed status code, not a sentence */}
            <StatusNote
                status={
                    status === 'verification-link-sent'
                        ? t('store.auth.verify.sent')
                        : status
                }
            />
            <form
                method="post"
                action={send.url({ locale })}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(send.url({ locale }));
                }}
            >
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="w-full"
                >
                    {t('store.auth.verify.resend')}
                </Button>
            </form>
        </AuthPage>
    );
}

VerifyEmail.layout = StoreLayout;
