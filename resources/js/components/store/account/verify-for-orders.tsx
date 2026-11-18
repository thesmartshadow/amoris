// "Confirm your email to receive order emails" (P08 step 0, owner, from P07 F6): the order
// confirmation goes only to a proven email, so an unverified customer sees why on the success and
// order pages and can ask for the link again. The server limits it (one a minute, six an hour) and
// answers a refused tap with `errors.throttle`, said here instead of the 429 page.
import { useForm, usePage } from '@inertiajs/react';
import { isolate } from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { useT } from '@/lib/i18n';
import { send } from '@/routes/verification';

/** Fortify's status code after a resend (not a sentence). */
export const LINK_SENT = 'verification-link-sent';

export function VerifyForOrders({ status }: { status?: string | null }) {
    const t = useT();
    const { locale, auth, errors } = usePage().props;
    const form = useForm({});

    if (!auth.user || auth.user.email_verified_at) {
        return null;
    }

    const answer =
        status === LINK_SENT
            ? t('store.auth.verify.sent')
            : (errors.throttle ?? null);

    return (
        <form
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border border-sand-300 px-4 py-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(send.url({ locale }), { preserveScroll: true });
            }}
        >
            <div className="grid gap-1">
                <p className="text-base">
                    {t('store.account.verify_for_orders', {
                        email: isolate(auth.user.email),
                    })}
                </p>
                <p
                    role="status"
                    aria-live="polite"
                    className="text-sm text-ink-600 empty:hidden"
                >
                    {answer}
                </p>
            </div>
            <Button type="submit" variant="text" disabled={form.processing}>
                {t('store.auth.verify.resend')}
            </Button>
        </form>
    );
}
