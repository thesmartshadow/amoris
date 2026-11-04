// Store header (DESIGN §8): thin navy band, wordmark centred (desktop), categories
// at the start, actions at the end; `compact` shows the monogram instead.
import { Link, usePage } from '@inertiajs/react';
import {
    HeartIcon,
    MenuIcon,
    SearchIcon,
    ShoppingBagIcon,
    UserIcon,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Monogram, Wordmark } from '@/components/brand/logo';
import { useT } from '@/lib/i18n';
import { tween } from '@/lib/motion/tokens';
import { cn } from '@/lib/utils';

const focus =
    'outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500';

function IconAction({
    label,
    href,
    children,
    cartTarget = false,
}: {
    label: string;
    href: string;
    children: ReactNode;
    /** the add-to-cart flight lands here (P01c) */
    cartTarget?: boolean;
}) {
    return (
        <Link
            href={href}
            aria-label={label}
            data-cart-target={cartTarget ? '' : undefined}
            className={cn(
                'relative grid min-h-11 min-w-11 place-items-center px-1 text-ivory-50 hover:text-foil-500',
                focus,
            )}
        >
            {children}
        </Link>
    );
}

export function SiteHeader({
    compact = false,
    cartCount = 0,
}: {
    compact?: boolean;
    cartCount?: number;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const other = locale === 'ar' ? 'en' : 'ar';
    const home = `/${locale}`;
    const nav = [
        ['store.collections.men', `/${locale}#men`],
        ['store.collections.women', `/${locale}#women`],
        ['store.collections.unisex', `/${locale}#unisex`],
        ['store.nav.brands', `/${locale}#brands`],
        ['store.nav.offers', `/${locale}#offers`],
    ] as const;

    return (
        <header
            className={cn(
                'grid grid-cols-[1fr_auto_1fr] items-center field-navy px-2 text-ivory-50 lg:px-8',
                compact ? 'min-h-14' : 'min-h-14 lg:min-h-20',
            )}
        >
            {/* start: menu (mobile) / collections (desktop) */}
            <div className="flex items-center">
                <button
                    type="button"
                    aria-label={t('store.header.menu')}
                    className={cn(
                        'grid size-11 place-items-center lg:hidden',
                        focus,
                    )}
                >
                    <MenuIcon className="size-5" />
                </button>
                <nav
                    aria-label={t('store.nav.label')}
                    className="hidden lg:block"
                >
                    <ul className="flex items-center gap-6 text-sm">
                        {nav.map(([key, href]) => (
                            <li key={key}>
                                <Link
                                    href={href}
                                    className={cn(
                                        'inline-flex min-h-11 items-center underline-offset-8 hover:text-foil-500 hover:underline',
                                        focus,
                                    )}
                                >
                                    {t(key)}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>

            {/* centre: wordmark, or monogram when compact / on mobile */}
            <Link
                href={home}
                aria-label={t('store.header.home')}
                className={cn('px-4 text-foil-500', focus)}
            >
                {compact ? (
                    <Monogram title="" className="h-8 w-auto" />
                ) : (
                    <>
                        <Monogram title="" className="h-8 w-auto lg:hidden" />
                        <Wordmark
                            title=""
                            className="hidden h-6 w-auto lg:block"
                        />
                    </>
                )}
            </Link>

            {/* end: actions */}
            <div className="flex items-center justify-end">
                <IconAction
                    label={t('store.header.search')}
                    href={`${home}#search`}
                >
                    <SearchIcon className="size-5" />
                </IconAction>
                <a
                    href={`/${other}`}
                    lang={other}
                    aria-label={t('store.header.switch_language_label')}
                    className={cn(
                        'inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm hover:text-foil-500',
                        focus,
                    )}
                >
                    <span className="lg:hidden">
                        {t('store.header.switch_language_short')}
                    </span>
                    <span className="max-lg:hidden">
                        {t('store.header.switch_language')}
                    </span>
                </a>
                <span className="hidden lg:contents">
                    <IconAction
                        label={t('store.header.account')}
                        href={`${home}#account`}
                    >
                        <UserIcon className="size-5" />
                    </IconAction>
                    <IconAction
                        label={t('store.header.wishlist')}
                        href={`${home}#wishlist`}
                    >
                        <HeartIcon className="size-5" />
                    </IconAction>
                </span>
                <IconAction
                    label={t('store.header.cart_count', { count: cartCount })}
                    href={`${home}#cart`}
                    cartTarget
                >
                    {/* the count sits beside the bag, never on it; it ticks up when it changes */}
                    <span className="flex items-center gap-1">
                        <ShoppingBagIcon className="size-5" />
                        {cartCount > 0 && (
                            <span
                                aria-hidden="true"
                                className="relative inline-grid h-4 overflow-hidden"
                            >
                                <AnimatePresence
                                    initial={false}
                                    mode="popLayout"
                                >
                                    <motion.span
                                        key={cartCount}
                                        initial={{ y: '100%', opacity: 0 }}
                                        animate={{ y: 0, opacity: 1 }}
                                        exit={{ y: '-100%', opacity: 0 }}
                                        transition={tween.base}
                                        className="price text-xs leading-4 text-foil-500"
                                    >
                                        {cartCount}
                                    </motion.span>
                                </AnimatePresence>
                            </span>
                        )}
                    </span>
                </IconAction>
            </div>
        </header>
    );
}
