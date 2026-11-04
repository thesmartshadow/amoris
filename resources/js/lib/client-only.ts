// Client-only rendering helpers. Code that must never reach the SSR bundle is
// imported behind `import.meta.env.SSR ? … : import()` at the call site, so the
// SSR build folds the branch away and never emits the chunk.
import { useSyncExternalStore } from 'react';

const noop = () => () => undefined;

/** false on the server and during hydration, true once the client has taken over. */
export function useIsClient(): boolean {
    return useSyncExternalStore(
        noop,
        () => true,
        () => false,
    );
}

/** Run after the first paint, when the main thread is idle (or after `timeout` ms). */
export function whenIdle(callback: () => void, timeout = 1200): () => void {
    if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(callback, { timeout });

        return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(callback, 200);

    return () => clearTimeout(id);
}
