// "Confirm your email to receive order emails" (P08 step 0, owner, from P07 F6): the order
// confirmation goes only to a proven email, so an unverified customer sees why on the success and
// order pages and can ask for the link again. The server limits it (one a minute, six an hour) and
// answers a refused tap with `errors.throttle`, said here instead of the 429 page.
import { useForm, usePage } from '@inertiajs/react';
import { withNode } from '@/components/store/account/account-shell';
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
            method="post"
            action={send.url({ locale })}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border border-sand-300 px-4 py-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(send.url({ locale }), { preserveScroll: true });
            }}
        >
            <div className="grid gap-1">
                <p className="text-base">
                    {/* the address whole on its line when it fits; broken only when it cannot */}
                    {withNode(
                        t('store.account.verify_for_orders'),
                        'email',
                        <bdi
                            dir="ltr"
                            className="inline-block max-w-full [overflow-wrap:anywhere]"
                        >
                            {auth.user.email}
                        </bdi>,
                    )}
                </p>
                <p
                    role="status"
                    aria-live="polite"
                    className="text-sm text-ink-600 empty:hidden"
                >
                    {answer}
                </p>
            </div>
            {/* reads as an action on touch (no hover): the account pages' underlined link look */}
            <button
                type="submit"
                disabled={form.processing}
                className="inline-flex min-h-11 items-center text-base underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink disabled:opacity-50"
            >
                {t('store.auth.verify.resend')}
            </button>
        </form>
    );
}
