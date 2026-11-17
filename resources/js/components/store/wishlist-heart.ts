// The heart on cards, the product page and the wishlist (P06). One source: the shared
// `wishlist` prop (the customer's hearted product ids), so every heart agrees after a toggle.
// The heart flips at once (Inertia optimistic update) and rolls back if the server refuses
// (rate limit, product gone). Guests are sent to sign in and come back to this page.
import { router, usePage } from '@inertiajs/react';
import { signIn, toggle } from '@/routes/store/wishlist';

export function useWishlistHeart(product: { id: number; slug: string }): {
    signedIn: boolean;
    wished: boolean;
    /** guests: the sign-in URL that returns here */
    signInHref: string;
    toggle: (reload?: string[]) => void;
} {
    const { auth, locale, wishlist } = usePage().props;
    const { url } = usePage();
    const ids = wishlist ?? [];
    const wished = ids.includes(product.id);

    return {
        signedIn: auth.user !== null,
        wished,
        signInHref: signIn.url({ locale }, { query: { return: url } }),
        toggle: (reload = []) =>
            router.post(
                toggle.url({ locale, product: product.slug }),
                {},
                {
                    preserveScroll: true,
                    preserveState: true,
                    only: ['wishlist', ...reload],
                    // a page that drops the card (the wishlist): focus goes to its title
                    onSuccess: () => {
                        if (reload.length > 0) {
                            document
                                .querySelector<HTMLElement>('main h1')
                                ?.focus();
                        }
                    },
                    optimistic: (props) => ({
                        wishlist: wished
                            ? (props.wishlist ?? []).filter(
                                  (id) => id !== product.id,
                              )
                            : [...(props.wishlist ?? []), product.id],
                    }),
                },
            ),
    };
}
