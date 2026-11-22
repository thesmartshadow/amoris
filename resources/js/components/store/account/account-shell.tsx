// The account and sign-in pages (P06): a navy pinstripe band carrying the page title (the box's
// field), then paper for the reading and the forms (DESIGN §7). Account pages add the section
// nav under the band; the content sits on the plain 12-column grid (DESIGN §4).
import { Link, usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CHROME_OFFSET } from '@/layouts/store-layout';
import { destroy as logout } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { account, wishlist } from '@/routes/store';
import { addresses, orders, profile } from '@/routes/store/account';

/** Unicode isolate (FSI…PDI): a Latin email, order number or name keeps its own direction
 *  inside an Arabic sentence, also in plain strings such as titles. */
export function isolate(text: string): string {
    return `\u2068${text}\u2069`;
}

/**
 * Where focus goes when a dialog closes: back to the control that opened it, or — when that
 * control is gone (the address was deleted, the order cancelled) — to the page title.
 */
export function returnFocus(opener: HTMLElement | null): void {
    const target =
        opener?.isConnected === true
            ? opener
            : document.querySelector<HTMLElement>('main h1');
    target?.focus();
}

export const pageWidth =
    'mx-auto w-full max-w-[calc(1360px+6rem)] px-4 lg:px-12';

function Band({
    eyebrow,
    title,
    children,
}: {
    eyebrow: string;
    title: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="border-b border-foil-500 field-navy text-ivory-50">
            <div className={cn(pageWidth, 'grid gap-2 py-8 lg:py-12')}>
                <MiddotLabel className="text-sm text-foil-300">
                    {eyebrow}
                </MiddotLabel>
                <h1
                    tabIndex={-1}
                    className="font-display text-3xl font-medium outline-none lg:text-5xl"
                >
                    {title}
                </h1>
                {children}
            </div>
        </div>
    );
}

/** A notice that asks for the customer's attention (P08: addresses to review): wine start rule. */
export function ReviewNotice({ children }: { children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-s-2 border-wine-900 bg-ivory-100 px-4 py-3 text-base">
            {children}
        </div>
    );
}

/** Splits a translated sentence on `:name` so that a value can be its own node (P08: an email
 *  kept whole on its line, an order number that never breaks at its hyphens). */
export function withNode(
    text: string,
    name: string,
    node: ReactNode,
): ReactNode {
    const [before, after = ''] = text.split(`:${name}`);

    return (
        <>
            {before}
            {node}
            {after}
        </>
    );
}

/** A one-line confirmation from the server (saved, deleted, link sent), read out politely. */
export function StatusNote({ status }: { status?: string | null }) {
    return (
        <div role="status" aria-live="polite" className="empty:hidden">
            {status ? (
                <p
                    key={status}
                    className="shop-in border-s-2 border-foil-ink bg-ivory-100 px-4 py-3 text-base text-ink-900"
                >
                    {status}
                </p>
            ) : null}
        </div>
    );
}

/** Sign in, register, reset: band + one narrow column of paper. */
export function AuthPage({
    title,
    lead,
    children,
    aside,
}: {
    title: string;
    lead?: string;
    children: ReactNode;
    /** the way to the other form (register ↔ sign in), under the form */
    aside?: ReactNode;
}) {
    const t = useT();

    return (
        <>
            <StoreHead title={title} robots="noindex" />
            <main
                id="main"
                className={cn(
                    'min-h-svh bg-ivory-50 text-ink-900',
                    CHROME_OFFSET,
                )}
            >
                <Band eyebrow={t('store.account.title')} title={title} />
                <div
                    className={cn(
                        pageWidth,
                        'grid gap-8 py-8 pb-[calc(2.5rem+env(safe-area-inset-bottom))] lg:grid-cols-12 lg:py-14',
                    )}
                >
                    <div className="grid content-start gap-6 lg:col-span-5">
                        {lead && (
                            <p className="max-w-[46ch] text-base leading-[1.8] text-ink-600">
                                {lead}
                            </p>
                        )}
                        {children}
                        {aside && (
                            <div className="border-t border-sand-300 pt-5 text-base">
                                {aside}
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </>
    );
}

const sections: [MessageKey, (locale: string) => string, string][] = [
    [
        'store.account.nav.overview',
        (l) => account.url({ locale: l }),
        'overview',
    ],
    ['store.account.nav.orders', (l) => orders.url({ locale: l }), 'orders'],
    [
        'store.account.nav.addresses',
        (l) => addresses.url({ locale: l }),
        'addresses',
    ],
    [
        'store.account.nav.wishlist',
        (l) => wishlist.url({ locale: l }),
        'wishlist',
    ],
    ['store.account.nav.profile', (l) => profile.url({ locale: l }), 'profile'],
];

export type AccountSection =
    | 'overview'
    | 'orders'
    | 'addresses'
    | 'wishlist'
    | 'profile';

/** The signed-in area: band with the section title, the section nav, then the page. */
export function AccountPage({
    section,
    title,
    heading,
    children,
}: {
    section: AccountSection;
    title: string;
    /** the band's h1 when it needs markup (default: the title) */
    heading?: ReactNode;
    children: ReactNode;
}) {
    const t = useT();
    const { locale } = usePage().props;
    const strip = useRef<HTMLUListElement>(null);
    // phones: the strip scrolls sideways; the current section is brought into it
    useEffect(() => {
        strip.current
            ?.querySelector('[aria-current="page"]')
            ?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }, [section]);

    return (
        <>
            <StoreHead title={title} robots="noindex" />
            <main
                id="main"
                className={cn(
                    'min-h-svh bg-ivory-50 text-ink-900',
                    CHROME_OFFSET,
                )}
            >
                <Band
                    eyebrow={t('store.account.title')}
                    title={heading ?? title}
                />
                <nav
                    aria-label={t('store.account.nav.label')}
                    className="border-b border-sand-300"
                >
                    <div className={cn(pageWidth, 'flex items-stretch')}>
                        {/* a strip that scrolls sideways on phones; the active section is marked
                            by a foil rule and aria-current, not by colour alone */}
                        <ul
                            ref={strip}
                            className="-mx-4 flex flex-1 [scrollbar-width:none] overflow-x-auto px-4 lg:mx-0 lg:px-0"
                        >
                            {sections.map(([key, href, id]) => (
                                <li key={id} className="shrink-0">
                                    <Link
                                        href={href(locale)}
                                        aria-current={
                                            id === section ? 'page' : undefined
                                        }
                                        className={cn(
                                            'flex min-h-12 items-center border-b-2 px-3 text-base outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink lg:px-4',
                                            id === section
                                                ? 'border-foil-ink font-medium text-ink-900'
                                                : 'border-transparent text-ink-600 hover:text-ink-900',
                                        )}
                                    >
                                        {t(key)}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link
                            href={logout.url({ locale })}
                            method="post"
                            as="button"
                            className="hidden min-h-12 shrink-0 items-center px-3 text-base text-ink-600 underline-offset-4 outline-none hover:text-ink-900 hover:underline hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink lg:flex"
                        >
                            {t('store.auth.signout')}
                        </Link>
                    </div>
                </nav>
                <div
                    className={cn(
                        pageWidth,
                        'grid content-start gap-8 py-8 pb-[calc(2.5rem+env(safe-area-inset-bottom))] lg:py-12',
                    )}
                >
                    {children}
                </div>
            </main>
        </>
    );
}

/** Empty state written like a shop assistant, with one clear action (DESIGN §8). */
export function EmptyState({
    title,
    body,
    action,
}: {
    title: string;
    body: string;
    action?: ReactNode;
}) {
    return (
        <div className="grid max-w-[46ch] gap-3 border-t border-sand-300 py-10">
            <h2 className="font-display text-2xl">{title}</h2>
            <p className="text-base leading-[1.8] text-ink-600">{body}</p>
            {action && <div className="pt-2">{action}</div>}
        </div>
    );
}

/** A section heading inside the account pages (hairline above, display face). */
export function SectionTitle({
    id,
    children,
    action,
}: {
    id?: string;
    children: ReactNode;
    action?: ReactNode;
}) {
    return (
        <div className="flex min-h-11 flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-sand-300 pb-3">
            <h2 id={id} className="font-display text-xl lg:text-2xl">
                {children}
            </h2>
            {action}
        </div>
    );
}
