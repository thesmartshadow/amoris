// My details (P06): name, email, phone; and the password change on the same page
// (current password + new one with a "show" toggle; no confirmation field — owner).
import { useForm, usePage } from '@inertiajs/react';
import {
    AccountPage,
    SectionTitle,
    StatusNote,
} from '@/components/store/account/account-shell';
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
import { update as updatePassword } from '@/routes/store/account/password';
import { update as updateProfile } from '@/routes/store/account/profile';

type Props = {
    profile: {
        name: string;
        email: string;
        phone: string | null;
        verified: boolean;
    };
    status?: string | null;
};

/** the one confirmation line sits above both forms: bring it into view on a phone */
function showStatus(): void {
    requestAnimationFrame(() =>
        document
            .querySelector('main [role=status]')
            ?.scrollIntoView({ block: 'center' }),
    );
}

export default function Profile({ profile, status }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const details = useForm({
        name: profile.name,
        email: profile.email,
        phone: profile.phone ?? '',
        current_password: '',
    });
    // a new email needs the current password (server rule): asked only once the email changes
    const emailChanging =
        details.data.email.trim().toLowerCase() !== profile.email;
    const password = useForm({ current_password: '', password: '' });

    return (
        <AccountPage section="profile" title={t('store.account.profile.title')}>
            <StatusNote status={status} />
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-6">
                <section
                    aria-labelledby="details"
                    className="grid content-start gap-5 lg:col-span-5"
                >
                    <SectionTitle id="details">
                        {t('store.account.profile.details')}
                    </SectionTitle>
                    <form
                        method="post"
                        action={updateProfile.url({ locale })}
                        noValidate
                        className="grid gap-5"
                        onSubmit={(e) => {
                            e.preventDefault();
                            details.put(updateProfile.url({ locale }), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    details.reset('current_password');
                                    showStatus();
                                },
                                onError: focusFirstInvalid,
                            });
                        }}
                    >
                        <input type="hidden" name="_method" value="put" />
                        <Field
                            label={t('store.auth.field.name')}
                            error={details.errors.name}
                        >
                            {(a) => (
                                <Input
                                    {...a}
                                    name="name"
                                    dir="auto"
                                    autoComplete="name"
                                    enterKeyHint="next"
                                    required
                                    value={details.data.name}
                                    onChange={(e) =>
                                        details.setData('name', e.target.value)
                                    }
                                />
                            )}
                        </Field>
                        <Field
                            label={t('store.auth.field.email')}
                            hint={t('store.account.profile.email_hint')}
                            error={details.errors.email}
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
                                    value={details.data.email}
                                    onChange={(e) =>
                                        details.setData('email', e.target.value)
                                    }
                                />
                            )}
                        </Field>
                        {emailChanging && (
                            <Field
                                label={t('store.auth.field.current_password')}
                                hint={t(
                                    'store.account.profile.email_password_hint',
                                )}
                                error={details.errors.current_password}
                            >
                                {(a) => (
                                    <PasswordInput
                                        {...a}
                                        name="current_password"
                                        autoComplete="current-password"
                                        enterKeyHint="next"
                                        required
                                        value={details.data.current_password}
                                        onChange={(e) =>
                                            details.setData(
                                                'current_password',
                                                e.target.value,
                                            )
                                        }
                                    />
                                )}
                            </Field>
                        )}
                        <Field
                            label={t('store.account.profile.phone')}
                            hint={format.text(
                                t('store.account.address.phone_hint'),
                            )}
                            error={details.errors.phone}
                        >
                            {(a) => (
                                <Input
                                    {...a}
                                    name="phone"
                                    type="tel"
                                    dir="ltr"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    enterKeyHint="done"
                                    className="text-start"
                                    value={details.data.phone}
                                    onChange={(e) =>
                                        details.setData('phone', e.target.value)
                                    }
                                />
                            )}
                        </Field>
                        <Button
                            type="submit"
                            disabled={details.processing}
                            className="w-full sm:w-auto sm:justify-self-start"
                        >
                            {t('store.account.profile.save')}
                        </Button>
                    </form>
                </section>

                <section
                    aria-labelledby="password"
                    className="grid content-start gap-5 lg:col-span-5 lg:col-start-8"
                >
                    <SectionTitle id="password">
                        {t('store.account.password.title')}
                    </SectionTitle>
                    <form
                        method="post"
                        action={updatePassword.url({ locale })}
                        noValidate
                        className="grid gap-5"
                        onSubmit={(e) => {
                            e.preventDefault();
                            password.put(updatePassword.url({ locale }), {
                                preserveScroll: true,
                                onError: focusFirstInvalid,
                                onSuccess: () => {
                                    password.reset();
                                    showStatus();
                                },
                            });
                        }}
                    >
                        <input type="hidden" name="_method" value="put" />
                        {/* the password manager pairs the new password with this account */}
                        <input
                            type="text"
                            name="username"
                            autoComplete="username"
                            value={profile.email}
                            readOnly
                            hidden
                        />
                        <Field
                            label={t('store.auth.field.current_password')}
                            error={password.errors.current_password}
                        >
                            {(a) => (
                                <PasswordInput
                                    {...a}
                                    name="current_password"
                                    autoComplete="current-password"
                                    enterKeyHint="next"
                                    required
                                    value={password.data.current_password}
                                    onChange={(e) =>
                                        password.setData(
                                            'current_password',
                                            e.target.value,
                                        )
                                    }
                                />
                            )}
                        </Field>
                        <Field
                            label={t('store.auth.field.new_password')}
                            hint={t('store.auth.field.password_hint', {
                                min: format.number(PASSWORD_MIN),
                            })}
                            error={password.errors.password}
                        >
                            {(a) => (
                                <PasswordInput
                                    {...a}
                                    name="password"
                                    autoComplete="new-password"
                                    passwordrules={`minlength: ${PASSWORD_MIN};`}
                                    enterKeyHint="go"
                                    required
                                    value={password.data.password}
                                    onChange={(e) =>
                                        password.setData(
                                            'password',
                                            e.target.value,
                                        )
                                    }
                                />
                            )}
                        </Field>
                        <Button
                            type="submit"
                            disabled={password.processing}
                            className="w-full sm:w-auto sm:justify-self-start"
                        >
                            {t('store.account.password.save')}
                        </Button>
                    </form>
                </section>
            </div>
        </AccountPage>
    );
}

Profile.layout = StoreLayout;
