import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { translate } from '@/lib/i18n';

/**
 * P10a-QA D-3: a request the network dropped (a phone losing 4G while adding to the cart,
 * placing an order, saving an address) said nothing and threw an uncaught error. Inertia fires a
 * cancelable `networkError` event first: the store says so in the page's language, once per
 * burst (one toast id), and the request is simply not made — tapping again works once online.
 *
 * P10a-fixes: Inertia sends more than dropped connections through `networkError` — anything
 * thrown while it handles a successful response lands there too. Only a real transport failure
 * (`ERR_NETWORK`) is called "offline"; anything else is logged and left uncancelled, so a
 * misconfiguration (a blocked request, a page the browser cannot store) shows up as an error
 * instead of a reassuring "check your connection".
 */
export function useNetworkErrorToast(): void {
    useEffect(() => {
        return router.on('networkError', (event) => {
            const error: unknown = event.detail.error;
            const code =
                typeof error === 'object' && error !== null && 'code' in error
                    ? error.code
                    : undefined;

            if (code !== 'ERR_NETWORK') {
                console.error(
                    'Inertia request failed (not a network error)',
                    error,
                );

                return;
            }

            event.preventDefault();
            const locale = document.documentElement.lang === 'en' ? 'en' : 'ar';
            toast.error(translate(locale, 'store.network.offline'), {
                id: 'network-error',
            });
        });
    }, []);
}
