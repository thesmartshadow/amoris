// Mounted once in the store layout: listens for the header button and the shortcuts, and loads
// the overlay chunk at idle and mounts it on the first open (none of it is in the first-paint
// bundle).
import { lazy, Suspense, useEffect, useState } from 'react';
import { isSearchShortcut, OPEN_SEARCH } from './search-events';

const load = () => import('./search-overlay');
const SearchOverlay = lazy(load);

export function SearchHost() {
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        const show = () => {
            setLoaded(true);
            setOpen(true);
        };
        const onKey = (e: KeyboardEvent) => {
            if (isSearchShortcut(e)) {
                e.preventDefault();
                show();
            }
        };
        window.addEventListener(OPEN_SEARCH, show);
        window.addEventListener('keydown', onKey);
        // fetch the chunk while idle, so keys typed right after `/` are not lost
        // (Safari has no requestIdleCallback: a timer there)
        const ric = typeof window.requestIdleCallback === 'function';
        // a prefetch that fails (the phone offline for a moment) is simply fetched again on the
        // first open — not an uncaught error (P10a-QA)
        const prefetch = () => void load().catch(() => undefined);
        const idle = ric
            ? window.requestIdleCallback(prefetch, { timeout: 4000 })
            : window.setTimeout(prefetch, 2000);

        return () => {
            if (ric) {
                window.cancelIdleCallback(idle);
            } else {
                window.clearTimeout(idle);
            }
            window.removeEventListener(OPEN_SEARCH, show);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    return loaded ? (
        <Suspense fallback={null}>
            <SearchOverlay open={open} onOpenChange={setOpen} />
        </Suspense>
    ) : null;
}
