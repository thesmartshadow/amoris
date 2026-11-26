// Checkout (P07, design docs/design/P07-ORDER-DESIGN.md): one scrolling page — the address (a
// saved one or a new one, optionally saved), the governorate drives the delivery line, a note,
// the summary from the server, cash on delivery only, and the submit in the thumb zone. The form
// posts the signed quote shown for the chosen governorate; if anything changed meanwhile the
// server refuses, lists old → new, and one tap confirms at the new total (same idempotency key).
import { Link, useForm, usePage } from '@inertiajs/react';
import { ChevronDownIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import {
    pageWidth,
    SectionTitle,
    isolate,
} from '@/components/store/account/account-shell';
import { AddressLines } from '@/components/store/account/address-lines';
import type { Address } from '@/components/store/account/address-lines';
import { CartLines } from '@/components/store/cart/cart-lines';
import { StoreHead } from '@/components/store/store-head';
import { Button } from '@/components/store/ui/button';
import { Checkbox } from '@/components/store/ui/checkbox';
import {
    controlClass,
    Field,
    Input,
    Textarea,
    useKeepCheckedRadio,
    useKeepChosenValue,
} from '@/components/store/ui/field';
import { focusFirstInvalid } from '@/lib/focus-first-invalid';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';
import { cart as cartPage } from '@/routes/store';
import { store } from '@/routes/store/checkout';
import type { CartView } from '@/types/store';

type Governorate = {
    id: number;
    name: string;
    fee: number | null;
    total: number;
    quote: string;
};

type QuoteChange = {
    lines: {
        variant: number;
        name: string;
        size: number;
        qtyFrom: number;
        qtyTo: number;
        priceFrom: number | null;
        priceTo: number | null;
    }[];
    feeFrom: number | null;
    feeTo: number | null;
    totalFrom: number;
    totalTo: number;
};

type Props = {
    idempotencyKey: string;
    cart: CartView;
    governorates: Governorate[];
    addresses: Address[];
    /** the server's preselection: none while an address still needs review (P08 step 0) */
    selectedAddressId: number | null;
    addressBookFull: boolean;
    suggested: { recipientName: string; phone: string | null };
    feeMode: 'per_governorate' | 'flat' | 'on_call';
    deliveryNote: string | null;
};

const RELOAD = ['cart', 'governorates'];

export default function Checkout({
    idempotencyKey,
    cart,
    governorates,
    addresses,
    selectedAddressId,
    addressBookFull,
    suggested,
    deliveryNote,
}: Props) {
    const t = useT();
    const format = useFormat();
    const page = usePage();
    const { locale, errors } = page.props;
    // Inertia v3 flash data lives on the page, not in the props
    const flash = page.flash as { quoteChanged?: QuoteChange } | undefined;
    const [useSaved, setUseSaved] = useState(addresses.length > 0);
    const form = useForm({
        address_id: selectedAddressId === null ? '' : String(selectedAddressId),
        recipient_name: suggested.recipientName,
        phone: suggested.phone ?? '',
        governorate_id: '',
        area: '',
        address_line: '',
        notes: '',
        save_address: !addressBookFull,
        customer_note: '',
    });
    // a governorate chosen before the page hydrated is kept (P10a-QA D-5)
    useKeepChosenValue('governorate_id', form.data.governorate_id, (value) =>
        form.setData('governorate_id', value),
    );
    // a saved / new address tapped before the page hydrated is the one used (P10a-QA D-7)
    const addressChoice = useRef<HTMLFieldSetElement>(null);
    useKeepCheckedRadio(
        addressChoice,
        useSaved ? form.data.address_id : 'new',
        (choice) => {
            if (choice === 'new') {
                setUseSaved(false);
            } else {
                setUseSaved(true);
                form.setData('address_id', choice);
            }
        },
    );
    const alert = useRef<HTMLDivElement>(null);

    const savedAddress =
        addresses.find((a) => String(a.id) === form.data.address_id) ?? null;
    const governorateId = useSaved
        ? savedAddress?.governorateId
        : Number(form.data.governorate_id) || undefined;
    const chosen = governorates.find((g) => g.id === governorateId) ?? null;
    const quoteChanged = errors.quote ? (flash?.quoteChanged ?? null) : null;
    const topError =
        errors.quote ?? errors.lines ?? errors.cart ?? errors.checkout ?? null;

    // a refused submit: the reason is read out and in view
    useEffect(() => {
        if (topError) {
            alert.current?.focus();
        }
    }, [topError]);

    const submit = () => {
        form.transform((data) => ({
            idempotency_key: idempotencyKey,
            quote: chosen?.quote ?? '',
            customer_note: data.customer_note,
            ...(useSaved
                ? { address_id: data.address_id }
                : {
                      recipient_name: data.recipient_name,
                      phone: data.phone,
                      governorate_id: data.governorate_id,
                      area: data.area,
                      address_line: data.address_line,
                      notes: data.notes,
                      save_address: data.save_address && !addressBookFull,
                  }),
        }));
        form.post(store.url({ locale }), {
            // keep the place only when the form comes back with errors; the success page starts at the top
            preserveScroll: 'errors',
            onError: (e) => {
                if (!e.quote && !e.lines && !e.cart && !e.checkout) {
                    focusFirstInvalid();
                }
            },
        });
    };

    return (
        <>
            <StoreHead title={t('store.checkout.title')} robots="noindex" />
            <main
                id="main"
                className={cn(
                    'min-h-svh bg-ivory-50 text-ink-900',
                    CHROME_OFFSET,
                )}
            >
                <form
                    method="post"
                    action={store.url({ locale })}
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                    }}
                    className={cn(
                        pageWidth,
                        'group/checkout grid gap-8 py-8 lg:grid-cols-12 lg:gap-x-6 lg:py-12',
                    )}
                >
                    <div className="grid gap-2 lg:col-span-12">
                        <h1 className="font-display text-3xl font-medium lg:text-5xl">
                            {t('store.checkout.title')}
                        </h1>
                        <Link
                            href={cartPage.url({ locale })}
                            className="inline-flex min-h-11 items-center justify-self-start text-base underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                        >
                            {t('store.checkout.back_to_cart')}
                        </Link>
                    </div>

                    {topError && (
                        <div
                            ref={alert}
                            tabIndex={-1}
                            role="alert"
                            className="grid shop-in gap-3 border-s-2 border-wine-900 bg-ivory-100 px-4 py-3 outline-none lg:col-span-12"
                        >
                            <p className="font-medium">
                                {quoteChanged
                                    ? t('store.checkout.quote.title')
                                    : topError}
                            </p>
                            {quoteChanged && (
                                <>
                                    <ul className="grid gap-1 text-sm">
                                        {quoteChanged.lines.map((line) => (
                                            <li key={line.variant}>
                                                <bdi>{line.name}</bdi>{' '}
                                                {t('store.card.sizes', {
                                                    sizes: format.number(
                                                        line.size,
                                                    ),
                                                })}
                                                :{' '}
                                                {line.qtyTo === 0
                                                    ? t(
                                                          'store.checkout.quote.removed',
                                                      )
                                                    : line.qtyFrom === 0
                                                      ? t(
                                                            'store.checkout.quote.added',
                                                        )
                                                      : [
                                                            line.qtyFrom !==
                                                                line.qtyTo &&
                                                                t(
                                                                    'store.checkout.quote.qty',
                                                                    {
                                                                        from: format.number(
                                                                            line.qtyFrom,
                                                                        ),
                                                                        to: format.number(
                                                                            line.qtyTo,
                                                                        ),
                                                                    },
                                                                ),
                                                            line.priceFrom !==
                                                                line.priceTo &&
                                                                line.priceFrom !==
                                                                    null &&
                                                                line.priceTo !==
                                                                    null &&
                                                                t(
                                                                    'store.checkout.quote.price',
                                                                    {
                                                                        from: isolate(
                                                                            format.price(
                                                                                line.priceFrom,
                                                                            ),
                                                                        ),
                                                                        to: isolate(
                                                                            format.price(
                                                                                line.priceTo,
                                                                            ),
                                                                        ),
                                                                    },
                                                                ),
                                                        ]
                                                            .filter(Boolean)
                                                            .join(
                                                                t(
                                                                    'store.list_separator',
                                                                ),
                                                            )}
                                            </li>
                                        ))}
                                        {quoteChanged.feeFrom !==
                                            quoteChanged.feeTo && (
                                            <li>
                                                {t('store.checkout.quote.fee', {
                                                    from:
                                                        quoteChanged.feeFrom ===
                                                        null
                                                            ? t(
                                                                  'store.checkout.fee_pending',
                                                              )
                                                            : isolate(
                                                                  format.price(
                                                                      quoteChanged.feeFrom,
                                                                  ),
                                                              ),
                                                    to:
                                                        quoteChanged.feeTo ===
                                                        null
                                                            ? t(
                                                                  'store.checkout.fee_pending',
                                                              )
                                                            : isolate(
                                                                  format.price(
                                                                      quoteChanged.feeTo,
                                                                  ),
                                                              ),
                                                })}
                                            </li>
                                        )}
                                    </ul>
                                    <p className="text-base font-medium">
                                        {t('store.checkout.quote.total', {
                                            total: isolate(
                                                format.price(
                                                    quoteChanged.totalTo,
                                                ),
                                            ),
                                        })}
                                    </p>
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                        className="w-full sm:w-auto sm:justify-self-start"
                                    >
                                        {t('store.checkout.quote.confirm')}
                                    </Button>
                                </>
                            )}
                        </div>
                    )}

                    <div className="grid content-start gap-8 lg:col-span-7">
                        <section
                            aria-labelledby="checkout-address"
                            className="grid gap-4"
                        >
                            <SectionTitle id="checkout-address">
                                {t('store.checkout.address.title')}
                            </SectionTitle>
                            {addresses.length > 0 && (
                                <fieldset
                                    ref={addressChoice}
                                    className="grid gap-2"
                                    aria-describedby={
                                        errors.address_id
                                            ? 'address-choice-error'
                                            : undefined
                                    }
                                >
                                    <legend
                                        className={
                                            selectedAddressId === null
                                                ? 'mb-1 text-base'
                                                : 'sr-only'
                                        }
                                    >
                                        {selectedAddressId === null
                                            ? t('store.checkout.address.choose')
                                            : t('store.checkout.address.saved')}
                                    </legend>
                                    {addresses.map((address) => (
                                        <label
                                            key={address.id}
                                            className={cn(
                                                'grid cursor-pointer grid-cols-[auto_1fr] gap-3 border p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foil-ink',
                                                useSaved &&
                                                    form.data.address_id ===
                                                        String(address.id)
                                                    ? 'border-ink-900'
                                                    : 'border-sand-300',
                                            )}
                                        >
                                            <input
                                                type="radio"
                                                name="address_choice"
                                                data-choice={address.id}
                                                aria-invalid={
                                                    errors.address_id
                                                        ? true
                                                        : undefined
                                                }
                                                className="mt-1 size-5 accent-navy-900"
                                                checked={
                                                    useSaved &&
                                                    form.data.address_id ===
                                                        String(address.id)
                                                }
                                                onChange={() => {
                                                    setUseSaved(true);
                                                    form.setData(
                                                        'address_id',
                                                        String(address.id),
                                                    );
                                                }}
                                            />
                                            <span className="grid gap-1">
                                                {address.label && (
                                                    <span className="font-display text-lg">
                                                        <bdi>
                                                            {address.label}
                                                        </bdi>
                                                    </span>
                                                )}
                                                {address.needsReview && (
                                                    <MiddotLabel className="text-sm text-wine-900">
                                                        {t(
                                                            'store.account.addresses.needs_review',
                                                        )}
                                                    </MiddotLabel>
                                                )}
                                                <AddressLines
                                                    address={address}
                                                />
                                            </span>
                                        </label>
                                    ))}
                                    <label
                                        className={cn(
                                            'grid min-h-11 cursor-pointer grid-cols-[auto_1fr] items-center gap-3 border p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foil-ink',
                                            !useSaved
                                                ? 'border-ink-900'
                                                : 'border-sand-300',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="address_choice"
                                            data-choice="new"
                                            className="size-5 accent-navy-900"
                                            checked={!useSaved}
                                            onChange={() => setUseSaved(false)}
                                        />
                                        <span>
                                            {t('store.checkout.address.new')}
                                        </span>
                                    </label>
                                    {errors.address_id && (
                                        <p
                                            id="address-choice-error"
                                            className="text-sm text-wine-900"
                                        >
                                            {errors.address_id}
                                        </p>
                                    )}
                                </fieldset>
                            )}

                            {!useSaved && (
                                <div className="grid gap-5">
                                    <Field
                                        label={t(
                                            'store.account.address.recipient',
                                        )}
                                        error={errors.recipient_name}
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
                                                    form.setData(
                                                        'recipient_name',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    <Field
                                        label={t('store.account.address.phone')}
                                        hint={format.text(
                                            t(
                                                'store.account.address.phone_hint',
                                            ),
                                        )}
                                        error={errors.phone}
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
                                                    form.setData(
                                                        'phone',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    <Field
                                        label={t(
                                            'store.account.address.governorate',
                                        )}
                                        error={errors.governorate_id}
                                    >
                                        {(a) => (
                                            <div className="relative">
                                                <select
                                                    {...a}
                                                    name="governorate_id"
                                                    autoComplete="shipping address-level1"
                                                    required
                                                    value={
                                                        form.data.governorate_id
                                                    }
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
                                                        <option
                                                            key={g.id}
                                                            value={g.id}
                                                        >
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
                                        error={errors.area}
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
                                                    form.setData(
                                                        'area',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    <Field
                                        label={t('store.account.address.line')}
                                        error={errors.address_line}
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
                                                    form.setData(
                                                        'address_line',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    <Field
                                        label={t('store.account.address.notes')}
                                        error={errors.notes}
                                    >
                                        {(a) => (
                                            <Textarea
                                                {...a}
                                                name="notes"
                                                dir="auto"
                                                rows={2}
                                                value={form.data.notes}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'notes',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        )}
                                    </Field>
                                    {addressBookFull ? (
                                        <p className="text-sm text-ink-600">
                                            {t(
                                                'store.checkout.address.book_full',
                                            )}
                                        </p>
                                    ) : (
                                        <Checkbox
                                            label={t(
                                                'store.checkout.address.save',
                                            )}
                                            checked={form.data.save_address}
                                            onCheckedChange={(v) =>
                                                form.setData(
                                                    'save_address',
                                                    v === true,
                                                )
                                            }
                                        />
                                    )}
                                </div>
                            )}
                        </section>

                        <Field
                            label={t('store.checkout.note')}
                            error={errors.customer_note}
                        >
                            {(a) => (
                                <Textarea
                                    {...a}
                                    name="customer_note"
                                    dir="auto"
                                    rows={3}
                                    maxLength={500}
                                    value={form.data.customer_note}
                                    onChange={(e) =>
                                        form.setData(
                                            'customer_note',
                                            e.target.value,
                                        )
                                    }
                                />
                            )}
                        </Field>

                        <section
                            aria-labelledby="checkout-payment"
                            className="grid gap-2"
                        >
                            <SectionTitle id="checkout-payment">
                                {t('store.checkout.payment')}
                            </SectionTitle>
                            <MiddotLabel className="text-base">
                                {t('store.checkout.cod')}
                            </MiddotLabel>
                            <p className="text-sm text-ink-600">
                                {t('store.checkout.cod_hint')}
                            </p>
                        </section>
                    </div>

                    <section
                        aria-labelledby="checkout-summary"
                        className="grid content-start gap-4 lg:col-span-4 lg:col-start-9"
                    >
                        <SectionTitle id="checkout-summary">
                            {t('store.checkout.summary')}
                        </SectionTitle>
                        <CartLines
                            lines={cart.lines}
                            reload={RELOAD}
                            errors={errors}
                        />
                        <dl className="grid gap-2 text-base">
                            <div className="flex justify-between gap-4">
                                <dt>{t('store.checkout.subtotal')}</dt>
                                <dd className="price">
                                    {format.price(cart.subtotal)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                                <dt>{t('store.checkout.delivery')}</dt>
                                <dd className="price">
                                    {chosen === null
                                        ? useSaved
                                            ? t(
                                                  'store.checkout.fee_pick_address',
                                              )
                                            : t('store.checkout.fee_pick')
                                        : chosen.fee === null
                                          ? t('store.checkout.fee_pending')
                                          : format.price(chosen.fee)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-4 border-t border-ink-900 pt-2 text-lg font-medium">
                                <dt>{t('store.checkout.total')}</dt>
                                <dd className="price">
                                    {format.price(
                                        chosen?.total ?? cart.subtotal,
                                    )}
                                </dd>
                            </div>
                        </dl>
                        {chosen?.fee === null && (
                            <p className="text-sm text-ink-600">
                                {t('store.checkout.fee_pending_note')}
                            </p>
                        )}
                        {deliveryNote && (
                            <p dir="auto" className="text-sm text-ink-600">
                                {deliveryNote}
                            </p>
                        )}
                    </section>

                    {/* the submit in the thumb zone on phones; in the page flow while a field has focus
                        (the keyboard is up), so nothing jumps over the inputs */}
                    <div className="sticky bottom-0 z-10 -mx-4 border-t border-foil-500 bg-ivory-50 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] group-has-[:is(input,textarea,select):focus]/checkout:static lg:static lg:col-span-4 lg:col-start-9 lg:mx-0 lg:border-t-0 lg:p-0">
                        <Button
                            type="submit"
                            className="w-full"
                            disabled={
                                form.processing ||
                                cart.blocked ||
                                chosen === null
                            }
                            aria-busy={form.processing}
                        >
                            {form.processing
                                ? t('store.checkout.submitting')
                                : `${t('store.checkout.submit')} · ${format.price(chosen?.total ?? cart.subtotal)}`}
                        </Button>
                    </div>
                </form>
            </main>
        </>
    );
}

Checkout.layout = StoreLayout;
