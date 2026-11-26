import { createInertiaApp } from '@inertiajs/react';
import { startTransition, StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import { pageTransitionDefaults } from '@/lib/motion/page-transition';
import { cn } from '@/lib/utils';
import { rememberChosenBeforeHydration } from '@/lib/pre-hydration';
import { nextTask } from '@/lib/yield';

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
    // the same tree on the server and the client (the kit's strictMode + withApp, by hand)
    setup({ el, App, props }) {
        const app = (
            <TooltipProvider delayDuration={0}>
                <StrictMode>
                    <App {...props} />
                </StrictMode>
                <Toaster />
            </TooltipProvider>
        );
        if (!el) {
            return app;
        }
        // P08 (host trace): first-use costs left the hydration task — tailwind-merge builds its
        // class map on the first `cn()` (12 % of the home's hydration): warmed in a task of its
        // own, then React hydrates in the next one
        void (async () => {
            await nextTask();
            cn('p-0', 'p-1');
            await nextTask();
            // P08 (host trace: the home's hydration was one 130–170 ms task at 4× CPU, the
            // sections' Suspense boundaries included): as a transition React hydrates in
            // time slices, yielding to the browser every few ms; input still wins (events on
            // a part not hydrated yet are replayed once it is)
            startTransition(() => {
                if (el.hasAttribute('data-server-rendered')) {
                    // a select chosen before now would be reset by hydration (P10a-QA D-5)
                    rememberChosenBeforeHydration(el);
                    hydrateRoot(el, app);
                } else {
                    createRoot(el).render(app);
                }
            });
        })();

        return app;
    },
    progress: {
        color: '#4B5563',
    },
    defaults: {
        visitOptions: pageTransitionDefaults,
    },
});

// This will set light / dark mode on load...
initializeTheme();
