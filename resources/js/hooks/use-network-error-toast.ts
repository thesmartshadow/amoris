import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { translate } from '@/lib/i18n';

/**
 * P10a-QA D-3: a request the network dropped (a phone losing 4G while adding to the cart,
 * placing an order, saving an address) said nothing and threw an uncaught error. Inertia fires a
 * cancelable `networkError` event first: the store says so in the page's language, once per
 * burst (one toast id), and the request is simply not made — tapping again works once online.
 */
export function useNetworkErrorToast(): void {
    useEffect(() => {
        return router.on('networkError', (event) => {
            event.preventDefault();
            const locale = document.documentElement.lang === 'en' ? 'en' : 'ar';
            toast.error(translate(locale, 'store.network.offline'), {
                id: 'network-error',
            });
        });
    }, []);
}
