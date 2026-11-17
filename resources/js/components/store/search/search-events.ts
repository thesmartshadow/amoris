// Opening the search overlay from anywhere (header button, keyboard) without importing it:
// the overlay is its own lazy chunk, mounted by SearchHost on the first open.
export const OPEN_SEARCH = 'amoris:open-search';

export function openSearch(): void {
    window.dispatchEvent(new Event(OPEN_SEARCH));
}

/** `/` and Ctrl/⌘+K — by key position, so an Arabic layout (where `/` types «ظ») works too. */
export function isSearchShortcut(e: KeyboardEvent): boolean {
    const target = e.target as HTMLElement | null;
    const typing =
        !!target &&
        (target.isContentEditable ||
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

    if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        e.code === 'KeyK' &&
        !document.querySelector('[role="dialog"]')
    ) {
        return true;
    }

    // another dialog (cart, filter sheet, menu) is open: no modal over a modal
    if (document.querySelector('[role="dialog"]')) {
        return false;
    }

    return (
        !typing &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        // `/`, or the same key on an Arabic layout (where it types «ظ»); not the Slash
        // position on other layouts (DE/FR type `-` there)
        (e.key === '/' || (e.code === 'Slash' && /[\u0600-\u06FF]/.test(e.key)))
    );
}
