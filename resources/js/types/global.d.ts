import type { Auth } from '@/types/auth';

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
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
