import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'AMORIS';

type PageModule = { default: unknown };

// Every page, code-split. The design lab (local-only routes) is left out of production
// builds unless VITE_DESIGN_LAB=1 (lab work over the LAN uses a prod build), so no lab code
// ships with the storefront.
const pages =
    import.meta.env.DEV || import.meta.env.VITE_DESIGN_LAB === '1'
        ? import.meta.glob<PageModule>('./pages/**/*.tsx')
        : import.meta.glob<PageModule>([
              './pages/**/*.tsx',
              '!./pages/design-lab/**',
          ]);

void createInertiaApp({
    resolve: async (name) => {
        const page = pages[`./pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Page not found: ${name}`);
        }

        return (await page()).default as never;
    },
    title: (title) => (title ? `${title} · ${appName}` : appName),
    // the kit's account pages get its layouts; store and lab pages bring their own
    layout: (name) => {
        switch (true) {
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            case name === 'dashboard':
                return AppLayout;
            default:
                return null;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
