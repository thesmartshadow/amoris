// P01b design lab: shared store components under the recommended direction.
// Overlays are shown as static previews (for screenshots) plus live triggers.
import { Head, usePage } from '@inertiajs/react';
import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { AnnouncementBar } from '@/components/store/announcement-bar';
import {
    AddedToast,
    EmptyCart,
    useShowAddedToast,
} from '@/components/store/cart-feedback';
import { PriceBlock } from '@/components/store/price-block';
import { ProductCard } from '@/components/store/product-card';
import { ProductHeader } from '@/components/store/product-header';
import { SiteHeader } from '@/components/store/site-header';
import { Button } from '@/components/store/ui/button';
import { Checkbox } from '@/components/store/ui/checkbox';
import { Field, Input } from '@/components/store/ui/field';
import {
    DialogContent,
    Overlay,
    OverlayClose,
    OverlayTrigger,
    SheetContent,
} from '@/components/store/ui/overlay';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/store/ui/select';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { products } from '@/lib/store-fixtures';

const governorates = {
    ar: ['بابل', 'بغداد', 'البصرة', 'النجف', 'كربلاء'],
    en: ['Babil', 'Baghdad', 'Basra', 'Najaf', 'Karbala'],
};

function Block({
    title,
    children,
}: {
    title: MessageKey;
    children: ReactNode;
}) {
    const t = useT();

    return (
        <section className="mx-auto grid max-w-[1360px] gap-6 border-t border-sand-300 px-4 py-12 lg:px-8">
            <h2 className="font-display text-xl text-ink-600">{t(title)}</h2>
            {children}
        </section>
    );
}

export default function ComponentsLab() {
    const t = useT();
    const { locale } = usePage().props;
    const showAddedToast = useShowAddedToast();
    const [phone, setPhone] = useState('0770123');
    const dior = products[0];

    return (
        <>
            <Head title={t('lab.components.title')} />
            <div className="min-h-screen bg-ivory-50 text-ink-900">
                <h1 className="sr-only">{t('lab.components.title')}</h1>

                <Block title="lab.components.header">
                    <div className="grid gap-6">
                        <div>
                            <AnnouncementBar />
                            <SiteHeader cartCount={2} />
                        </div>
                        <SiteHeader compact cartCount={12} />
                    </div>
                </Block>

                <Block title="lab.components.cards">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-5 lg:gap-x-6">
                        {products.map((p) => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                </Block>

                <Block title="lab.components.product">
                    <div className="border-y border-sand-300">
                        <ProductHeader product={dior} stickyBar="static" />
                    </div>
                </Block>

                <Block title="lab.components.price">
                    <div className="grid gap-4 sm:grid-cols-2">
                        {(['latin', 'arabic_indic'] as const).map((d) => (
                            <div key={d} className="grid gap-3">
                                <PriceBlock
                                    price={185000}
                                    digits={d}
                                    size="lg"
                                />
                                <PriceBlock
                                    price={215000}
                                    compareAt={245000}
                                    digits={d}
                                    size="lg"
                                />
                            </div>
                        ))}
                    </div>
                </Block>

                <Block title="lab.components.controls">
                    <div className="grid gap-10 lg:grid-cols-2">
                        <div className="grid content-start gap-6">
                            <div className="flex flex-wrap items-center gap-4">
                                <Button>
                                    {t('store.product.add_to_cart')}
                                </Button>
                                <Button variant="secondary">
                                    {t('store.button.details')}
                                </Button>
                                <Button variant="text">
                                    {t('store.button.all_brands')}
                                </Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-4 field-navy p-6">
                                <Button tone="field">
                                    {t('store.product.add_to_cart')}
                                </Button>
                                <Button tone="field" variant="secondary">
                                    {t('store.button.details')}
                                </Button>
                                <Button tone="field" variant="text">
                                    {t('store.button.all_brands')}
                                </Button>
                            </div>
                        </div>
                        <form
                            className="grid max-w-md gap-5"
                            onSubmit={(e) => e.preventDefault()}
                        >
                            <Field label={t('store.form.name')}>
                                {(p) => <Input {...p} autoComplete="name" />}
                            </Field>
                            <Field
                                label={t('store.form.phone')}
                                hint={t('store.form.phone_hint')}
                                error={t('store.form.phone_error')}
                            >
                                {(p) => (
                                    <Input
                                        {...p}
                                        dir="ltr"
                                        inputMode="tel"
                                        autoComplete="tel"
                                        value={phone}
                                        onChange={(e) =>
                                            setPhone(e.target.value)
                                        }
                                        className="num-col"
                                    />
                                )}
                            </Field>
                            <Field label={t('store.form.governorate')}>
                                {(p) => (
                                    <Select>
                                        <SelectTrigger {...p}>
                                            <SelectValue
                                                placeholder={t(
                                                    'store.form.governorate_placeholder',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {governorates[locale].map((g) => (
                                                <SelectItem key={g} value={g}>
                                                    {g}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </Field>
                            <Checkbox
                                defaultChecked
                                label={t('store.form.save_address')}
                            />
                        </form>
                    </div>
                </Block>

                <Block title="lab.components.overlays">
                    <div className="flex flex-wrap gap-4">
                        <Overlay>
                            <OverlayTrigger asChild>
                                <Button variant="secondary">
                                    {t('lab.components.open_cart')}
                                </Button>
                            </OverlayTrigger>
                            <SheetContent
                                title={t('store.cart.title')}
                                closeLabel={t('store.cart.close')}
                            >
                                <EmptyCart />
                            </SheetContent>
                        </Overlay>
                        <Overlay>
                            <OverlayTrigger asChild>
                                <Button variant="secondary">
                                    {t('lab.components.open_dialog')}
                                </Button>
                            </OverlayTrigger>
                            <DialogContent
                                title={t('store.dialog.remove_title')}
                                description={t('store.dialog.remove_body', {
                                    name: dior.name[locale],
                                })}
                            >
                                <div className="flex flex-wrap justify-end gap-3">
                                    <OverlayClose asChild>
                                        <Button variant="secondary">
                                            {t('store.dialog.cancel')}
                                        </Button>
                                    </OverlayClose>
                                    <OverlayClose asChild>
                                        <Button>
                                            {t('store.dialog.remove_confirm')}
                                        </Button>
                                    </OverlayClose>
                                </div>
                            </DialogContent>
                        </Overlay>
                        <Button
                            variant="secondary"
                            onClick={() => showAddedToast(dior.name[locale])}
                        >
                            {t('lab.components.show_toast')}
                        </Button>
                    </div>

                    {/* static previews of the open states */}
                    <div className="grid items-start gap-8 lg:grid-cols-3">
                        <div className="border-t border-foil-500 bg-ivory-50 shadow-overlay">
                            <div className="flex min-h-16 items-center justify-between border-b border-sand-300 ps-6 pe-2">
                                <span className="font-display text-xl">
                                    {t('store.cart.title')}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="grid size-11 place-items-center"
                                >
                                    <XIcon className="size-5" />
                                </span>
                            </div>
                            <EmptyCart />
                        </div>
                        <div className="grid gap-4 border-t border-foil-500 bg-ivory-50 p-6 shadow-overlay">
                            <p className="font-display text-xl">
                                {t('store.dialog.remove_title')}
                            </p>
                            <p className="text-base text-ink-600">
                                {t('store.dialog.remove_body', {
                                    name: dior.name[locale],
                                })}
                            </p>
                            <div className="flex flex-wrap justify-end gap-3">
                                <Button variant="secondary">
                                    {t('store.dialog.cancel')}
                                </Button>
                                <Button>
                                    {t('store.dialog.remove_confirm')}
                                </Button>
                            </div>
                        </div>
                        <AddedToast name={dior.name[locale]} />
                    </div>
                </Block>
            </div>
        </>
    );
}
