// Store footer (spec §3): store details, contact, the collections and the purchase policies —
// all from the owner's settings (DOMAIN §9 store.* / policies.*). A policy link exists only
// when that policy has text. Navy field, foil monogram, hairlines; no tiles.
import { Link, usePage } from '@inertiajs/react';
import { Monogram } from '@/components/brand/logo';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { collection, policy } from '@/routes/store';

const SOCIAL_LABEL: Record<string, string> = {
    instagram: 'Instagram',
    facebook: 'Facebook',
    tiktok: 'TikTok',
    whatsapp: 'WhatsApp',
    telegram: 'Telegram',
    snapchat: 'Snapchat',
};

const link =
    'inline-flex min-h-11 items-center underline-offset-4 outline-none hover:text-foil-500 hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500';

function Column({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div className="grid content-start gap-2 border-t border-line-on-field pt-4">
            <h2 className="text-sm text-foil-500">{title}</h2>
            {children}
        </div>
    );
}

export function SiteFooter() {
    const t = useT();
    const format = useFormat();
    const { locale, shell } = usePage().props;
    const store = shell?.store;
    const socials = Object.entries(store?.socials ?? {});
    const name = store?.name ?? 'AMORIS';

    return (
        <footer
            aria-label={t('store.footer.label')}
            className="relative field-navy px-4 pt-14 pb-[max(2rem,env(safe-area-inset-bottom))] text-ivory-50 [contain-intrinsic-size:auto_32rem] [content-visibility:auto] max-lg:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:px-12"
        >
            <div className="mx-auto grid max-w-[1360px] gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
                <div className="grid content-start gap-4">
                    <Monogram
                        title=""
                        className="h-10 w-auto self-start justify-self-start text-foil-500"
                    />
                    <p className="font-display text-xl">{name}</p>
                    <p className="max-w-[32ch] text-sm leading-[1.8] text-ivory-50/80">
                        {t('store.footer.payment')}
                    </p>
                </div>

                <Column title={t('store.footer.visit')}>
                    {store?.address && (
                        <p dir="auto" className="text-sm leading-[1.8]">
                            {store.address}
                        </p>
                    )}
                    {store?.openingHours && (
                        <p className="text-sm leading-[1.8] text-ivory-50/80">
                            <span className="sr-only">
                                {t('store.footer.hours_label')}
                            </span>
                            <bdi>{store.openingHours}</bdi>
                        </p>
                    )}
                    {store?.mapUrl && (
                        <a
                            href={store.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`${link} text-sm`}
                        >
                            {t('store.footer.map')}
                            <span className="sr-only">
                                {' '}
                                {t('store.footer.new_tab')}
                            </span>
                        </a>
                    )}
                </Column>

                <Column title={t('store.footer.contact')}>
                    <ul className="grid">
                        {store?.phones.map((phone) => (
                            <li key={phone}>
                                <a
                                    href={`tel:${phone}`}
                                    dir="ltr"
                                    className={`${link} price text-sm`}
                                >
                                    {format.digits === 'arabic_indic' &&
                                    locale === 'ar'
                                        ? phone.replace(/\d/g, (d) =>
                                              format.number(Number(d)),
                                          )
                                        : phone}
                                </a>
                            </li>
                        ))}
                    </ul>
                    {socials.length > 0 && (
                        <ul
                            aria-label={t('store.footer.follow')}
                            className="flex flex-wrap gap-x-4"
                        >
                            {socials.map(([network, url]) => (
                                <li key={network}>
                                    <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer me"
                                        lang="en"
                                        className={`${link} text-sm`}
                                    >
                                        {SOCIAL_LABEL[network] ?? network}
                                        <span lang={locale} className="sr-only">
                                            {' '}
                                            {t('store.footer.new_tab')}
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </Column>

                <div className="grid content-start gap-8">
                    <Column title={t('store.footer.shop')}>
                        <ul className="grid">
                            {(['men', 'women', 'unisex'] as const).map((g) => (
                                <li key={g}>
                                    <Link
                                        href={collection.url({
                                            locale,
                                            gender: g,
                                        })}
                                        className={`${link} text-sm`}
                                    >
                                        {t(`store.collections.${g}`)}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </Column>
                    {(shell?.policies.length ?? 0) > 0 && (
                        <Column title={t('store.footer.policies')}>
                            <ul className="grid">
                                {shell?.policies.map((key) => (
                                    <li key={key}>
                                        <Link
                                            href={policy.url({
                                                locale,
                                                policy: key,
                                            })}
                                            className={`${link} text-sm`}
                                        >
                                            {t(
                                                `store.policy.${key}` as MessageKey,
                                            )}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </Column>
                    )}
                </div>
            </div>
            <p className="mx-auto mt-12 max-w-[1360px] border-t border-line-on-field pt-4 text-xs text-ivory-50/70">
                {t('store.footer.rights', {
                    year: format.number(new Date().getFullYear()),
                    name,
                })}
            </p>
        </footer>
    );
}
