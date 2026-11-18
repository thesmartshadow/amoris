// Saved addresses (P06): the default first, each with edit / make default / delete
// (delete asks once). Up to `max` addresses. An address kept through the first reset of a
// never-proven email is flagged until the customer keeps, edits or chooses it (P08 step 0).
import { Link, router, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import {
    AccountPage,
    EmptyState,
    SectionTitle,
    StatusNote,
    isolate,
    returnFocus,
} from '@/components/store/account/account-shell';
import { AddressLines } from '@/components/store/account/address-lines';
import type { Address } from '@/components/store/account/address-lines';
import { Button } from '@/components/store/ui/button';
import {
    DialogContent,
    Overlay,
    OverlayClose,
} from '@/components/store/ui/overlay';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import { StoreLayout } from '@/layouts/store-layout';
import {
    create,
    defaultMethod,
    destroy,
    edit,
    keep,
} from '@/routes/store/account/addresses';

type Props = { addresses: Address[]; max: number; status?: string | null };

const action =
    'inline-flex min-h-11 items-center px-1 text-base underline decoration-sand-300 underline-offset-4 outline-none hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink disabled:opacity-50';

export default function Addresses({ addresses, max, status }: Props) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const [deleting, setDeleting] = useState<Address | null>(null);
    const [busy, setBusy] = useState(false);
    const opener = useRef<HTMLElement | null>(null);
    const canAdd = addresses.length < max;

    return (
        <AccountPage
            section="addresses"
            title={t('store.account.addresses.title')}
        >
            <div className="grid max-w-4xl gap-6">
                <StatusNote status={status} />
                {addresses.some((a) => a.needsReview) && (
                    <p className="border-s-2 border-wine-900 bg-ivory-100 px-4 py-3 text-base">
                        {t('store.account.addresses.review_notice')}
                    </p>
                )}
                <SectionTitle
                    action={
                        canAdd && addresses.length > 0 ? (
                            <Button asChild>
                                <Link href={create.url({ locale })}>
                                    {t('store.account.addresses.add')}
                                </Link>
                            </Button>
                        ) : null
                    }
                >
                    {t('store.account.addresses.saved_count', {
                        count: format.number(addresses.length),
                        max: format.number(max),
                    })}
                </SectionTitle>

                {addresses.length === 0 ? (
                    <EmptyState
                        title={t('store.account.addresses.empty_title')}
                        body={t('store.account.addresses.empty_body')}
                        action={
                            <Button asChild>
                                <Link href={create.url({ locale })}>
                                    {t('store.account.addresses.add')}
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <ul className="grid gap-x-6 lg:grid-cols-2">
                        {addresses.map((a) => (
                            <li
                                key={a.id}
                                className="grid content-start gap-3 border-b border-sand-300 py-5"
                            >
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                    {a.label && (
                                        <h3
                                            dir="auto"
                                            className="font-display text-lg"
                                        >
                                            {a.label}
                                        </h3>
                                    )}
                                    {a.isDefault && (
                                        <MiddotLabel className="text-sm text-foil-ink">
                                            {t(
                                                'store.account.addresses.default',
                                            )}
                                        </MiddotLabel>
                                    )}
                                    {a.needsReview && (
                                        <MiddotLabel className="text-sm text-wine-900">
                                            {t(
                                                'store.account.addresses.needs_review',
                                            )}
                                        </MiddotLabel>
                                    )}
                                </div>
                                <AddressLines address={a} />
                                <div className="flex flex-wrap gap-x-5">
                                    {a.needsReview && (
                                        <button
                                            type="button"
                                            className={action}
                                            disabled={busy}
                                            onClick={() =>
                                                router.post(
                                                    keep.url({
                                                        locale,
                                                        address: a.id,
                                                    }),
                                                    {},
                                                    {
                                                        preserveScroll: true,
                                                        onStart: () =>
                                                            setBusy(true),
                                                        onFinish: () =>
                                                            setBusy(false),
                                                    },
                                                )
                                            }
                                        >
                                            {t(
                                                'store.account.addresses.keep_mine',
                                            )}
                                        </button>
                                    )}
                                    <Link
                                        href={edit.url({
                                            locale,
                                            address: a.id,
                                        })}
                                        className={action}
                                    >
                                        {t('store.account.addresses.edit')}
                                    </Link>
                                    {!a.isDefault && (
                                        <button
                                            type="button"
                                            className={action}
                                            disabled={busy}
                                            onClick={() =>
                                                router.post(
                                                    defaultMethod.url({
                                                        locale,
                                                        address: a.id,
                                                    }),
                                                    {},
                                                    {
                                                        preserveScroll: true,
                                                        onStart: () =>
                                                            setBusy(true),
                                                        onFinish: () =>
                                                            setBusy(false),
                                                    },
                                                )
                                            }
                                        >
                                            {t(
                                                'store.account.addresses.make_default',
                                            )}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className={action}
                                        onClick={(e) => {
                                            opener.current = e.currentTarget;
                                            setDeleting(a);
                                        }}
                                    >
                                        {t('store.account.addresses.delete')}
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <Overlay
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                {deleting && (
                    <DialogContent
                        title={t('store.account.addresses.delete_title')}
                        description={t('store.account.addresses.delete_named', {
                            place: isolate(
                                deleting.label ??
                                    `${deleting.governorate} · ${deleting.area}`,
                            ),
                        })}
                        onCloseAutoFocus={(e) => {
                            e.preventDefault();
                            returnFocus(opener.current);
                        }}
                    >
                        <div className="grid gap-3 sm:grid-cols-2">
                            <OverlayClose asChild>
                                <Button variant="secondary">
                                    {t('store.account.addresses.keep')}
                                </Button>
                            </OverlayClose>
                            <Button
                                disabled={busy}
                                onClick={() =>
                                    router.delete(
                                        destroy.url({
                                            locale,
                                            address: deleting.id,
                                        }),
                                        {
                                            preserveScroll: true,
                                            onStart: () => setBusy(true),
                                            onFinish: () => {
                                                setBusy(false);
                                                setDeleting(null);
                                            },
                                        },
                                    )
                                }
                            >
                                {t('store.account.addresses.delete_confirm')}
                            </Button>
                        </div>
                    </DialogContent>
                )}
            </Overlay>
        </AccountPage>
    );
}

Addresses.layout = StoreLayout;
