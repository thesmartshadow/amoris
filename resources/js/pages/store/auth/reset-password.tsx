// Reset password (P06): from the emailed link; the email is prefilled (and kept as the
// password manager's username), the new password has a "show" toggle and no confirmation field.
import { useForm, usePage } from '@inertiajs/react';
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
import { update } from '@/routes/password';

export default function ResetPassword({
    email,
    token,
}: {
    email: string;
    token: string;
}) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const form = useForm({ token, email, password: '' });

    return (
        <AuthPage title={t('store.auth.reset.title')}>
            <form
                method="post"
                action={update.url({ locale })}
                noValidate
                className="grid gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(update.url({ locale }), {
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
                    label={t('store.auth.field.new_password')}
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
                            autoFocus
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
                    {t('store.auth.reset.submit')}
                </Button>
            </form>
        </AuthPage>
    );
}

ResetPassword.layout = StoreLayout;
