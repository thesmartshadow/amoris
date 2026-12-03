import type { Auth } from '@/types/auth';
import type { Shell } from '@/types/store';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            locale: 'ar' | 'en';
            dir: 'rtl' | 'ltr';
            auth: Auth;
            /** the customer's hearted product ids (empty for guests) */
            wishlist: number[];
            /** the same page in each locale (path + query kept) */
            alternates: Record<'ar' | 'en', string>;
            /** bottles in the visitor's database cart */
            cartCount: number;
            /** the cart drawer's contents, only after it asked for them (partial reload) */
            cartDrawer?: import('./store').CartView;
            /** the client preview on Render: shows the «preview» banner (never shared elsewhere) */
            preview?: true;
            /** store settings for the header, footer and motion gate (store pages) */
            shell?: Shell;
            [key: string]: unknown;
        };
    }
}
