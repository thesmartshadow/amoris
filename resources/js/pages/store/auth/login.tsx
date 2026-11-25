// Sign in (P06): email + password, "keep me signed in", the way to reset and to register.
import { Link, useForm, usePage } from '@inertiajs/react';
import { AuthPage, StatusNote } from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { Checkbox } from '@/components/store/ui/checkbox';
import { Field, Input } from '@/components/store/ui/field';
import { PasswordInput } from '@/components/store/ui/password-input';
import { useT } from '@/lib/i18n';
import { focusFirstInvalid } from '@/lib/focus-first-invalid';
import { StoreLayout } from '@/layouts/store-layout';
import { create as register } from '@/actions/Laravel/Fortify/Http/Controllers/RegisteredUserController';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

export default function Login({
    status,
    email = null,
}: {
    status?: string | null;
    /** prefilled after registering ("check your email") */
    email?: string | null;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const form = useForm({
        email: email ?? '',
        password: '',
        remember: false,
    });

    return (
        <AuthPage
            title={t('store.auth.login.title')}
            lead={t('store.auth.login.lead')}
            aside={
                <p>
                    {t('store.auth.login.no_account')}{' '}
                    <Link
                        href={register.url({ locale })}
                        className="font-medium underline decoration-foil-ink underline-offset-4 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                    >
                        {t('store.auth.login.to_register')}
                    </Link>
                </p>
            }
        >
            <StatusNote status={status} />
            <form
                method="post"
                action={store.url({ locale })}
                noValidate
                className="grid gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(store.url({ locale }), {
                        onError: focusFirstInvalid,
                        onFinish: () => form.reset('password'),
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
                            autoComplete="username"
                            autoCapitalize="none"
                            spellCheck={false}
                            enterKeyHint="next"
                            required
                            value={form.data.email}
                            onChange={(e) =>
                                form.setData('email', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.auth.field.password')}
                    error={form.errors.password}
                >
                    {(a) => (
                        <PasswordInput
                            {...a}
                            name="password"
                            autoComplete="current-password"
                            enterKeyHint="go"
                            required
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                        />
                    )}
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-x-6">
                    <Checkbox
                        label={t('store.auth.login.remember')}
                        checked={form.data.remember}
                        onCheckedChange={(v) =>
                            form.setData('remember', v === true)
                        }
                    />
                    <Link
                        href={request.url({ locale })}
                        className="flex min-h-11 items-center text-base underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                    >
                        {t('store.auth.login.forgot')}
                    </Link>
                </div>
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="w-full"
                >
                    {t('store.auth.login.submit')}
                </Button>
            </form>
        </AuthPage>
    );
}

Login.layout = StoreLayout;
