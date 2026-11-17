// Mounted once in the store layout: listens for the header button and the shortcuts, and loads
// the overlay chunk on the first open (nothing of it is in the first-paint bundle).
import { lazy, Suspense, useEffect, useState } from 'react';
import { isSearchShortcut, OPEN_SEARCH } from './search-events';

const SearchOverlay = lazy(() => import('./search-overlay'));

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

        return () => {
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
