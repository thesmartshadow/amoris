// Store header (DESIGN §8, spec §3): thin navy band, wordmark centred (desktop), the
// collections at the start, actions at the end — search, language, account, wishlist, cart
// with its count. Compact (monogram, 56 px) once the page has scrolled; on phones the menu
// opens a sheet with every link. The language switch is a full page load to the same page
// in the other locale (server-set lang/dir), path and query kept.
import { Link, usePage } from '@inertiajs/react';
import {
    HeartIcon,
    MenuIcon,
    SearchIcon,
    ShoppingBagIcon,
    UserIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { Monogram, Wordmark } from '@/components/brand/logo';
import {
    Overlay,
    OverlayTrigger,
    SheetContent,
} from '@/components/store/ui/overlay';
import { openCart } from '@/components/store/cart/cart-events';
import { openSearch } from '@/components/store/search/search-events';
import { useFormat } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cartLanding } from '@/lib/motion/cart-flight';
import { cn } from '@/lib/utils';
// sign-out only (importing @/routes would pull every route definition into the store)
import { destroy as logout } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import {
    account,
    brands,
    cart,
    collection,
    home as storeHome,
    offers,
    search,
    wishlist,
} from '@/routes/store';

const focus =
    'outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500';

function IconAction({
    label,
    href,
    children,
    cartTarget = false,
    onClick,
}: {
    label: string;
    href: string;
    children: ReactNode;
    /** with JavaScript the search button opens the overlay instead of the page */
    onClick?: (e: MouseEvent<Element>) => void;
    /** the add-to-cart flight lands here (P01c / P07) */
    cartTarget?: boolean;
}) {
    return (
        <Link
            href={href}
            aria-label={label}
            onClick={onClick}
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

/** the store's navigation, shared by the desktop bar and the phone sheet */
function useNav(): [MessageKey, string][] {
    const { locale } = usePage().props;

    return [
        ['store.collections.men', collection.url({ locale, gender: 'men' })],
        [
            'store.collections.women',
            collection.url({ locale, gender: 'women' }),
        ],
        [
            'store.collections.unisex',
            collection.url({ locale, gender: 'unisex' }),
        ],
        ['store.nav.brands', brands.url({ locale })],
        ['store.nav.offers', offers.url({ locale })],
    ];
}

/** compact once the page has scrolled past the first 24 px (passive listener, rAF-free) */
function useScrolled(): boolean {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 24);
        update();
        window.addEventListener('scroll', update, { passive: true });

        return () => window.removeEventListener('scroll', update);
    }, []);

    return scrolled;
}

function MobileMenu() {
    const t = useT();
    const nav = useNav();
    const { locale, alternates, auth } = usePage().props;
    const signedIn = auth.user !== null;
    const other = locale === 'ar' ? 'en' : 'ar';
    const [open, setOpen] = useState(false);
    const row =
        // on paper the focus ring is the dark foil (3:1); foil-500 is for the navy field
        'flex min-h-12 items-center border-b border-sand-300 px-6 text-base hover:text-foil-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foil-ink outline-none';

    return (
        <Overlay open={open} onOpenChange={setOpen}>
            {/* the Radix trigger: aria-expanded/controls, and focus returns here on close */}
            <OverlayTrigger asChild>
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
            </OverlayTrigger>
            <SheetContent
                title={t('store.header.menu')}
                description={t('store.header.menu_description')}
                closeLabel={t('store.header.menu_close')}
                // it opens from the side of the button that opened it
                side="start"
                className="max-w-sm"
            >
                <nav aria-label={t('store.nav.label')}>
                    <ul onClick={() => setOpen(false)}>
                        {nav.map(([key, href]) => (
                            <li key={key}>
                                <Link href={href} className={row}>
                                    {t(key)}
                                </Link>
                            </li>
                        ))}
                        <li>
                            <Link
                                href={search.url({ locale })}
                                className={row}
                                onClick={(e) => {
                                    e.preventDefault();
                                    openSearch();
                                }}
                            >
                                {t('store.header.search')}
                            </Link>
                        </li>
                        <li>
                            {/* a guest is sent to sign in and comes back to the account */}
                            <Link
                                href={account.url({ locale })}
                                className={row}
                            >
                                {t('store.header.account')}
                            </Link>
                        </li>
                        <li>
                            <Link
                                href={wishlist.url({ locale })}
                                className={row}
                            >
                                {t('store.header.wishlist')}
                            </Link>
                        </li>
                        {signedIn && (
                            <li>
                                <Link
                                    href={logout.url({ locale })}
                                    method="post"
                                    as="button"
                                    className={cn(row, 'w-full text-start')}
                                >
                                    {t('store.auth.signout')}
                                </Link>
                            </li>
                        )}
                        <li>
                            <a
                                href={alternates?.[other] ?? `/${other}`}
                                hrefLang={other}
                                className={row}
                            >
                                <span lang={other}>
                                    {t('store.header.switch_language')}
                                </span>
                            </a>
                        </li>
                    </ul>
                </nav>
            </SheetContent>
        </Overlay>
    );
}

/**
 * The number the bag shows: it follows the cart count, but a rise waits for an add-to-cart
 * flight in the air to land (the server's count arrives before the flight ends). The label read
 * by screen readers always has the real count.
 */
function useShownCount(count: number): { shown: number; rose: boolean } {
    const [state, setState] = useState({ shown: count, rose: true });
    useEffect(() => {
        let live = true;
        const show = () => {
            if (live) {
                setState((s) =>
                    s.shown === count
                        ? s
                        : { shown: count, rose: count > s.shown },
                );
            }
        };
        // the flight starts in the same turn as the new count (onSuccess): look one frame later
        const frame = requestAnimationFrame(() => {
            const pending = cartLanding();
            if (pending === null) {
                show();
            } else {
                void pending.then(show);
            }
        });

        return () => {
            live = false;
            cancelAnimationFrame(frame);
        };
    }, [count]);

    return state;
}

export function SiteHeader({
    compact: forcedCompact = false,
    cartCount,
}: {
    compact?: boolean;
    /** design lab only: a lab-local count; the store reads the shared DB cart count */
    cartCount?: number;
}) {
    const t = useT();
    const format = useFormat();
    const page = usePage().props;
    const { locale, alternates } = page;
    const count = cartCount ?? page.cartCount ?? 0;
    const { shown, rose } = useShownCount(count);
    // P09 (a11y A12): a changed count is said once (not on page load); the toast says what was added
    const [said, setSaid] = useState('');
    const firstCount = useRef(true);
    useEffect(() => {
        if (firstCount.current) {
            firstCount.current = false;

            return;
        }
        setSaid(t('store.header.cart_count', { count: format.number(shown) }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new count speaks
    }, [shown]);
    const other = locale === 'ar' ? 'en' : 'ar';
    const nav = useNav();
    const compact = useScrolled() || forcedCompact;

    return (
        <header
            className={cn(
                'grid grid-cols-[1fr_auto_1fr] items-center field-navy px-2 text-ivory-50 transition-[min-height] duration-(--dur-2) ease-(--ease-out) [view-transition-name:site-header] motion-reduce:transition-none lg:px-8',
                compact ? 'min-h-14' : 'min-h-14 lg:min-h-20',
            )}
        >
            {/* start: menu (phones) / collections (desktop) */}
            <div className="flex items-center">
                <MobileMenu />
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

            {/* centre: wordmark, or monogram when compact / on phones */}
            <Link
                href={storeHome.url({ locale })}
                aria-label={t('store.header.home')}
                // 44 px target (critic r4 D8)
                className={cn(
                    'inline-grid min-h-11 place-items-center px-4 text-foil-500',
                    focus,
                )}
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
                    href={search.url({ locale })}
                    onClick={(e) => {
                        e.preventDefault();
                        openSearch();
                    }}
                >
                    <SearchIcon className="size-5" />
                </IconAction>
                {/* the name starts with the visible word (WCAG 2.5.3), in its own language; the
                    hint is in the page's language */}
                <a
                    href={alternates?.[other] ?? `/${other}`}
                    hrefLang={other}
                    className={cn(
                        'inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm hover:text-foil-500',
                        focus,
                    )}
                >
                    {/* P04 (P01d close): the short switch spells the language, never «ع» alone */}
                    <span lang={other} className="lg:hidden">
                        {t('store.header.switch_language_short')}
                    </span>
                    <span lang={other} className="max-lg:hidden">
                        {t('store.header.switch_language')}
                    </span>
                    <span className="sr-only">
                        {t('store.header.switch_language_hint')}
                    </span>
                </a>
                <span className="hidden lg:contents">
                    <IconAction
                        label={t('store.header.account')}
                        href={account.url({ locale })}
                    >
                        <UserIcon className="size-5" />
                    </IconAction>
                    <IconAction
                        label={t('store.header.wishlist')}
                        href={wishlist.url({ locale })}
                    >
                        <HeartIcon className="size-5" />
                    </IconAction>
                </span>
                <span aria-live="polite" className="sr-only">
                    {said}
                </span>
                <IconAction
                    label={t('store.header.cart_count', {
                        count: format.number(count),
                    })}
                    href={cart.url({ locale })}
                    cartTarget
                    onClick={(e) => {
                        // with JavaScript the bag opens the drawer; without, the cart page
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                            e.preventDefault();
                            openCart();
                        }
                    }}
                >
                    {/* the count sits beside the bag, never on it; it ticks up when it changes */}
                    <span className="flex items-center gap-1">
                        <ShoppingBagIcon className="size-5" />
                        {shown > 0 && (
                            <span
                                aria-hidden="true"
                                data-testid="cart-count"
                                className="relative inline-grid h-4 overflow-hidden"
                            >
                                {/* keyed: each new count rises (or, lower, drops) into place — CSS, keeps Motion out of the shared header */}
                                <span
                                    key={shown}
                                    className={cn(
                                        'price text-xs leading-4 text-foil-500 motion-reduce:animate-none',
                                        rose
                                            ? 'animate-[count-tick_var(--dur-2)_var(--ease-out)]'
                                            : 'animate-[count-tick-down_var(--dur-2)_var(--ease-out)]',
                                    )}
                                >
                                    {format.number(shown)}
                                </span>
                            </span>
                        )}
                    </span>
                </IconAction>
            </div>
        </header>
    );
}
