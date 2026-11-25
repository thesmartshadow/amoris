// Forgot password (P06): one field; the answer is the same whether or not the email has an
// account (no account enumeration).
import { Link, useForm, usePage } from '@inertiajs/react';
import { AuthPage, StatusNote } from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { Field, Input } from '@/components/store/ui/field';
import { useT } from '@/lib/i18n';
import { focusFirstInvalid } from '@/lib/focus-first-invalid';
import { StoreLayout } from '@/layouts/store-layout';
import { create as login } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string | null }) {
    const t = useT();
    const { locale } = usePage().props;
    const form = useForm({ email: '' });

    return (
        <AuthPage
            title={t('store.auth.forgot.title')}
            lead={t('store.auth.forgot.lead')}
            aside={
                <Link
                    href={login.url({ locale })}
                    className="inline-flex min-h-11 items-center underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                >
                    {t('store.auth.forgot.back')}
                </Link>
            }
        >
            <StatusNote status={status} />
            <form
                method="post"
                action={email.url({ locale })}
                noValidate
                className="grid gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(email.url({ locale }), {
                        onError: focusFirstInvalid,
                    });
                }}
            >
                <Field
                    label={t('store.auth.field.email')}
                    error={form.errors.email}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="email"
                            type="email"
                            dir="ltr"
                            inputMode="email"
                            autoComplete="email"
                            autoCapitalize="none"
                            spellCheck={false}
                            enterKeyHint="send"
                            required
                            value={form.data.email}
                            onChange={(e) =>
                                form.setData('email', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="w-full"
                >
                    {t('store.auth.forgot.submit')}
                </Button>
            </form>
        </AuthPage>
    );
}

ForgotPassword.layout = StoreLayout;
