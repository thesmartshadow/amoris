// New / edit address (P06). The recipient may differ from the account holder. Governorate is a
// native select: the phone's own picker and `address-level1` autofill (a popper list is cramped
// at 390). Phone in the Iraqi formats the server accepts (07…, +964 7…, Arabic-Indic digits).
import { Link, useForm, usePage } from '@inertiajs/react';
import { ChevronDownIcon } from 'lucide-react';
import { AccountPage } from '@/components/store/account/account-shell';
import type { Address } from '@/components/store/account/address-lines';
import { Button } from '@/components/store/ui/button';
import { Checkbox } from '@/components/store/ui/checkbox';
import {
    controlClass,
    Field,
    Input,
    Textarea,
    useKeepChosenValue,
} from '@/components/store/ui/field';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { focusFirstInvalid } from '@/lib/focus-first-invalid';
import { cn } from '@/lib/utils';
import { StoreLayout } from '@/layouts/store-layout';
import { addresses as addressesRoute } from '@/routes/store/account';
import { store, update } from '@/routes/store/account/addresses';

type Props = {
    address: Address | null;
    governorates: { id: number; name: string }[];
    suggested: { recipient_name: string; phone: string | null } | null;
    first: boolean;
};

export default function AddressForm({
    address,
    governorates,
    suggested,
    first,
}: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const form = useForm({
        label: address?.label ?? '',
        recipient_name:
            address?.recipientName ?? suggested?.recipient_name ?? '',
        phone: address?.phone ?? suggested?.phone ?? '',
        governorate_id: address ? String(address.governorateId) : '',
        area: address?.area ?? '',
        address_line: address?.addressLine ?? '',
        notes: address?.notes ?? '',
        is_default: address?.isDefault ?? first,
    });
    // a governorate chosen before the page hydrated is kept (P10a-QA D-5)
    useKeepChosenValue('governorate_id', form.data.governorate_id, (value) =>
        form.setData('governorate_id', value),
    );
    const title = t(
        address
            ? 'store.account.address.edit_title'
            : 'store.account.address.new_title',
    );

    return (
        <AccountPage section="addresses" title={title}>
            <form
                method="post"
                action={
                    address
                        ? update.url({ locale, address: address.id })
                        : store.url({ locale })
                }
                noValidate
                className="grid max-w-xl gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    const options = { onError: focusFirstInvalid };
                    if (address) {
                        form.put(
                            update.url({ locale, address: address.id }),
                            options,
                        );
                    } else {
                        form.post(store.url({ locale }), options);
                    }
                }}
            >
                {address && <input type="hidden" name="_method" value="put" />}
                <Field
                    label={t('store.account.address.recipient')}
                    error={form.errors.recipient_name}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="recipient_name"
                            dir="auto"
                            autoComplete="shipping name"
                            enterKeyHint="next"
                            required
                            value={form.data.recipient_name}
                            onChange={(e) =>
                                form.setData('recipient_name', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.account.address.phone')}
                    hint={format.text(t('store.account.address.phone_hint'))}
                    error={form.errors.phone}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="phone"
                            type="tel"
                            dir="ltr"
                            inputMode="tel"
                            autoComplete="shipping tel"
                            enterKeyHint="next"
                            required
                            className="text-start"
                            value={form.data.phone}
                            onChange={(e) =>
                                form.setData('phone', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.account.address.governorate')}
                    error={form.errors.governorate_id}
                >
                    {(a) => (
                        <div className="relative">
                            <select
                                {...a}
                                name="governorate_id"
                                autoComplete="shipping address-level1"
                                required
                                value={form.data.governorate_id}
                                onChange={(e) =>
                                    form.setData(
                                        'governorate_id',
                                        e.target.value,
                                    )
                                }
                                className={cn(
                                    controlClass,
                                    'appearance-none pe-10',
                                )}
                            >
                                <option value="" disabled>
                                    {t(
                                        'store.account.address.governorate_pick',
                                    )}
                                </option>
                                {governorates.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.name}
                                    </option>
                                ))}
                            </select>
                            <ChevronDownIcon
                                aria-hidden
                                className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-600"
                            />
                        </div>
                    )}
                </Field>
                <Field
                    label={t('store.account.address.area')}
                    error={form.errors.area}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="area"
                            dir="auto"
                            autoComplete="shipping address-level2"
                            enterKeyHint="next"
                            required
                            value={form.data.area}
                            onChange={(e) =>
                                form.setData('area', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.account.address.line')}
                    error={form.errors.address_line}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="address_line"
                            dir="auto"
                            autoComplete="shipping street-address"
                            enterKeyHint="next"
                            required
                            value={form.data.address_line}
                            onChange={(e) =>
                                form.setData('address_line', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.account.address.notes')}
                    error={form.errors.notes}
                >
                    {(a) => (
                        <Textarea
                            {...a}
                            name="notes"
                            dir="auto"
                            rows={2}
                            enterKeyHint="next"
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                        />
                    )}
                </Field>
                <Field
                    label={t('store.account.address.label')}
                    hint={t('store.account.address.label_hint')}
                    error={form.errors.label}
                >
                    {(a) => (
                        <Input
                            {...a}
                            name="label"
                            dir="auto"
                            autoComplete="off"
                            enterKeyHint="done"
                            value={form.data.label}
                            onChange={(e) =>
                                form.setData('label', e.target.value)
                            }
                        />
                    )}
                </Field>
                {first ? (
                    <p className="text-sm text-ink-600">
                        {t('store.account.address.first_default')}
                    </p>
                ) : (
                    !address?.isDefault && (
                        <Checkbox
                            label={t('store.account.address.default')}
                            checked={form.data.is_default}
                            onCheckedChange={(v) =>
                                form.setData('is_default', v === true)
                            }
                        />
                    )
                )}
                <div className="grid gap-3 sm:flex sm:items-center sm:gap-6">
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-full sm:w-auto"
                    >
                        {t('store.account.address.save')}
                    </Button>
                    <Button
                        asChild
                        variant="text"
                        className="justify-self-center"
                    >
                        <Link href={addressesRoute.url({ locale })}>
                            {t('store.account.address.cancel')}
                        </Link>
                    </Button>
                </div>
            </form>
        </AccountPage>
    );
}

AddressForm.layout = StoreLayout;
