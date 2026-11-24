// Cart lines (P07): drawer and cart page. Each line: brand, name, size, the qty stepper bounded by
// min(stock, per-line limit), remove, the line total, and a plain note when the size changed
// since it was added. Every change goes to the server; the totals shown are the server's.
import { BrandName } from '@/components/store/brand-name';
import { Link, router, usePage } from '@inertiajs/react';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { MiddotLabel } from '@/components/brand/middot-label';
import { useFormat } from '@/lib/format-price';
import type { Format } from '@/lib/format-price';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { remove, update } from '@/routes/store/cart';
import type { CartLine, CartProblem } from '@/types/store';

/** the line's note in the page language (prices in the store's digit style) */
export function problemText(
    t: ReturnType<typeof useT>,
    format: Format,
    problem: CartProblem,
): string {
    switch (problem.code) {
        case 'price_changed':
            return t('store.checkout.line.price_changed', {
                from: format.price(problem.from),
                to: format.price(problem.to),
            });
        case 'insufficient':
        case 'over_limit':
            return t(`store.checkout.line.${problem.code}` as MessageKey, {
                max: format.number(problem.max),
            });
        default:
            return t(`store.checkout.line.${problem.code}` as MessageKey);
    }
}

// P09 (a11y A5): controls are aria-disabled (not disabled) while a change is on its way, so the
// keyboard focus stays on them; the click handlers ignore them meanwhile
const stepper =
    'grid size-11 place-items-center text-ink-900 outline-none hover:text-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink aria-disabled:cursor-default aria-disabled:opacity-35';

export function CartLines({
    lines,
    reload,
    errors,
}: {
    lines: CartLine[];
    /** props to reload after a change (`cart` on the page, `cartDrawer` in the drawer) */
    reload: string[];
    /** per-line errors from a refused checkout: `lines.{variant}` */
    errors?: Record<string, string>;
}) {
    const t = useT();
    const format = useFormat();
    const { locale } = usePage().props;
    const [busy, setBusy] = useState<number | null>(null);
    const [said, setSaid] = useState('');
    const list = useRef<HTMLUListElement>(null);
    const options = (variant: number) => ({
        preserveScroll: true,
        preserveState: true,
        only: [...reload, 'cartCount', 'errors'],
        onStart: () => setBusy(variant),
        onFinish: () => setBusy(null),
    });

    /**
     * After a removal: say it, and put the focus on the next line's Remove (or the cart's heading).
     * onSuccess runs before React commits the new lines, so wait (≤ 30 frames) until the removed
     * line's button is gone (P09 re-audit B1).
     */
    const removed = (variant: number, index: number, name: string) => {
        setSaid(t('store.cart.removed', { name }));
        let frames = 30;
        const move = () => {
            if (
                document.querySelector(`[data-remove-line="${variant}"]`) &&
                --frames > 0
            ) {
                requestAnimationFrame(move);

                return;
            }
            const scope = list.current?.isConnected ? list.current : document;
            const buttons =
                scope.querySelectorAll<HTMLElement>('[data-remove-line]');
            const next =
                buttons[Math.min(index, buttons.length - 1)] ??
                document.querySelector<HTMLElement>('[data-cart-heading]');
            next?.focus();
        };
        requestAnimationFrame(move);
    };

    return (
        <>
            <p aria-live="polite" className="sr-only">
                {said}
            </p>
            <ul ref={list} className="grid">
                {lines.map((line, index) => {
                    const note =
                        errors?.[`lines.${line.variant}`] ??
                        (line.problem
                            ? problemText(t, format, line.problem)
                            : null);
                    const blocking =
                        line.problem !== null &&
                        line.problem.code !== 'price_changed';

                    return (
                        <li
                            key={line.variant}
                            data-gender={line.gender}
                            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-s-2 border-b border-sand-300 border-s-g-line py-4 ps-4"
                        >
                            <div className="grid gap-1">
                                <span className="label-caps text-xs text-ink-600">
                                    <BrandName name={line.brand} />
                                </span>
                                {line.href ? (
                                    <Link
                                        href={line.href}
                                        className="font-display text-lg underline-offset-4 outline-none hover:underline focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink"
                                    >
                                        <bdi>{line.name}</bdi>
                                    </Link>
                                ) : (
                                    <span className="font-display text-lg">
                                        <bdi>{line.name}</bdi>
                                    </span>
                                )}
                                <MiddotLabel className="text-sm text-ink-600">
                                    {t('store.card.sizes', {
                                        sizes: format.number(line.size),
                                    })}
                                </MiddotLabel>
                            </div>
                            <span className="self-start text-end price text-base">
                                {format.price(line.lineTotal)}
                            </span>

                            <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                                <div
                                    role="group"
                                    aria-label={t('store.cart.qty_label', {
                                        name: line.name,
                                    })}
                                    className="flex items-center border border-ink-600"
                                >
                                    <button
                                        type="button"
                                        className={stepper}
                                        aria-label={t('store.cart.decrease', {
                                            name: line.name,
                                        })}
                                        aria-disabled={
                                            busy !== null ||
                                            line.qty <= 1 ||
                                            line.max === 0
                                        }
                                        onClick={() =>
                                            busy === null &&
                                            line.qty > 1 &&
                                            line.max !== 0 &&
                                            router.patch(
                                                update.url({
                                                    locale,
                                                    variant: line.variant,
                                                }),
                                                {
                                                    qty:
                                                        line.max > 0
                                                            ? Math.min(
                                                                  line.qty - 1,
                                                                  line.max,
                                                              )
                                                            : line.qty - 1,
                                                },
                                                options(line.variant),
                                            )
                                        }
                                    >
                                        <MinusIcon className="size-4" />
                                    </button>
                                    <output
                                        aria-live="polite"
                                        className="min-w-8 text-center price text-base"
                                    >
                                        {format.number(line.qty)}
                                    </output>
                                    <button
                                        type="button"
                                        className={stepper}
                                        aria-label={t('store.cart.increase', {
                                            name: line.name,
                                        })}
                                        aria-disabled={
                                            busy !== null ||
                                            line.qty >= line.max
                                        }
                                        onClick={() =>
                                            busy === null &&
                                            line.qty < line.max &&
                                            router.patch(
                                                update.url({
                                                    locale,
                                                    variant: line.variant,
                                                }),
                                                { qty: line.qty + 1 },
                                                options(line.variant),
                                            )
                                        }
                                    >
                                        <PlusIcon className="size-4" />
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    data-remove-line={line.variant}
                                    aria-label={t('store.cart.remove_named', {
                                        name: line.name,
                                    })}
                                    aria-disabled={busy !== null}
                                    onClick={() =>
                                        busy === null &&
                                        router.delete(
                                            remove.url({
                                                locale,
                                                variant: line.variant,
                                            }),
                                            {
                                                ...options(line.variant),
                                                onSuccess: () =>
                                                    removed(
                                                        line.variant,
                                                        index,
                                                        line.name,
                                                    ),
                                            },
                                        )
                                    }
                                    className="min-h-11 px-1 text-sm text-ink-600 underline decoration-sand-300 underline-offset-4 outline-none hover:text-ink-900 hover:decoration-foil-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-ink aria-disabled:opacity-50"
                                >
                                    {t('store.cart.remove')}
                                </button>
                            </div>
                            {note && (
                                <p
                                    className={cn(
                                        'col-span-2 border-s-2 ps-3 text-sm',
                                        blocking
                                            ? 'border-wine-900 text-wine-900'
                                            : 'border-foil-ink text-ink-900',
                                    )}
                                >
                                    {note}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
