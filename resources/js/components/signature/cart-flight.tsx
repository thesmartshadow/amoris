// Add-to-cart feedback (DESIGN §10, moment 4): a copy of the bottle image travels to
// the bag along a short arc, then the count ticks. Lab-local cart state; the real cart
// arrives in P07. Reduced motion: no flight, the count and the toast still update.
import { animate } from 'motion/react';
import type { ReactNode } from 'react';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { useShowAddedToast } from '@/components/store/cart-feedback';
import { easeInOut, dur } from '@/lib/motion/tokens';
import { useMotionSafe } from '@/lib/motion/experience';

type Cart = {
    count: number;
    add: (from: HTMLElement | null, name: string) => void;
};

const COUNT_KEY = 'amoris.lab.cart';

const CartContext = createContext<Cart>({ count: 0, add: () => undefined });

export function useCart(): Cart {
    return useContext(CartContext);
}

function cartTarget(): HTMLElement | null {
    return (
        [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].find(
            (el) => el.getClientRects().length > 0,
        ) ?? null
    );
}

export function CartProvider({
    initial = 0,
    children,
}: {
    initial?: number;
    children: ReactNode;
}) {
    const [count, setCount] = useState(initial);

    // lab only: keep the count across the card → product visit (the real cart is P07)
    useEffect(() => {
        try {
            const saved = Number(window.sessionStorage.getItem(COUNT_KEY));
            if (saved > 0) {
                setCount(saved);
            }
        } catch {
            // storage blocked: the count starts from `initial`
        }
    }, []);
    useEffect(() => {
        try {
            window.sessionStorage.setItem(COUNT_KEY, String(count));
        } catch {
            // ignore
        }
    }, [count]);
    const { reduced } = useMotionSafe();
    const showAddedToast = useShowAddedToast();

    const add = useCallback(
        (from: HTMLElement | null, name: string) => {
            const done = () => {
                setCount((c) => c + 1);
                showAddedToast(name);
            };
            const target = cartTarget();
            // the house stills are <img>, placeholder bottles are inline <svg>
            const img = from?.querySelector<HTMLElement | SVGSVGElement>(
                'img, svg',
            );
            if (reduced || !img || !target) {
                done();

                return;
            }
            const a = img.getBoundingClientRect();
            const b = target.getBoundingClientRect();
            const ghost = img.cloneNode(true) as HTMLElement | SVGSVGElement;
            ghost.removeAttribute('loading');
            ghost.setAttribute('aria-hidden', 'true');
            Object.assign(ghost.style, {
                position: 'fixed',
                left: `${a.left}px`,
                top: `${a.top}px`,
                width: `${a.width}px`,
                height: `${a.height}px`,
                margin: '0',
                zIndex: '60',
                pointerEvents: 'none',
                transformOrigin: 'center',
                objectFit: 'contain',
            });
            document.body.appendChild(ghost);
            const dx = b.left + b.width / 2 - (a.left + a.width / 2);
            const dy = b.top + b.height / 2 - (a.top + a.height / 2);
            const scale = Math.max(0.08, b.height / a.height);
            // a short arc: up first, then into the bag
            void animate(
                ghost,
                {
                    x: [0, dx * 0.55, dx],
                    y: [0, dy * 0.55 - 60, dy],
                    scale: [1, 0.5, scale],
                    opacity: [1, 1, 0.2],
                },
                { duration: dur[3] + 0.1, ease: easeInOut },
            ).then(() => {
                ghost.remove();
                done();
            });
        },
        [reduced, showAddedToast],
    );

    const value = useMemo(() => ({ count, add }), [count, add]);

    return (
        <CartContext.Provider value={value}>{children}</CartContext.Provider>
    );
}
