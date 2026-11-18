// Add-to-cart feedback (DESIGN §10, moment 4) in the design lab: the store's flight
// (lib/motion/cart-flight) with a lab-local count. Reduced motion: no flight, the count and the
// toast still update.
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
import { flyToCart } from '@/lib/motion/cart-flight';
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
            // the store's flight (lib/motion/cart-flight); the lab's count ticks when it lands
            void flyToCart({ source: from, reduced }).then(() => {
                setCount((c) => c + 1);
                showAddedToast(name);
            });
        },
        [reduced, showAddedToast],
    );

    const value = useMemo(() => ({ count, add }), [count, add]);

    return (
        <CartContext.Provider value={value}>{children}</CartContext.Provider>
    );
}
