// Register (P06): name, email, password — no confirmation field, a "show password" toggle
// instead (owner). Password rule: 8 characters, nothing hostile.
import { Link, useForm, usePage } from '@inertiajs/react';
import { AuthPage } from '@/components/store/account/account-shell';
import { Button } from '@/components/store/ui/button';
import { Field, Input } from '@/components/store/ui/field';
import {
    PASSWORD_MIN,
    PasswordInput,
} from '@/components/store/ui/password-input';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { focusFirstInvalid } from '@/lib/focus-first-invalid';
import { StoreLayout } from '@/layouts/store-layout';
import { create as login } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { store } from '@/routes/register';

export default function Register() {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const form = useForm({ name: '', email: '', password: '' });

    return (
        <AuthPage
            title={t('store.auth.register.title')}
            lead={t('store.auth.register.lead')}
            aside={
                <p>
                    {t('store.auth.register.has_account')}{' '}
                    <Link
                        href={login.url({ locale })}
                        className="font-medium underline decoration-foil-ink underline-offset-4 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                    >
                        {t('store.auth.register.to_login')}
                    </Link>
                </p>
            }
        >
            <form
                method="post"
                action={store.url({ locale })}
                noValidate
                className="grid gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(store.url({ locale }), {
                        onError: focusFirstInvalid,
                    });
                }}
            >
                <Field
                    label={t('store.auth.field.name')}
                    error={form.errors.name}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="name"
                            dir="auto"
                            autoComplete="name"
                            enterKeyHint="next"
                            required
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                        />
                    )}
                </Field>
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
                    hint={t('store.auth.field.password_hint', {
                        min: format.number(PASSWORD_MIN),
                    })}
                    error={form.errors.password}
                >
                    {(a) => (
                        <PasswordInput
                            {...a}
                            name="password"
                            autoComplete="new-password"
                            passwordrules={`minlength: ${PASSWORD_MIN};`}
                            enterKeyHint="go"
                            required
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="w-full"
                >
                    {t('store.auth.register.submit')}
                </Button>
            </form>
        </AuthPage>
    );
}

Register.layout = StoreLayout;
