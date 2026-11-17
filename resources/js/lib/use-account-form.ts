/**
 * After a refused submit: focus the first field the server marked (its plain-language message,
 * in the page's language, is read through aria-describedby) and bring it into view.
 */
export function focusFirstInvalid(): void {
    requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(
            'main [aria-invalid="true"]',
        );
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: 'center' });
    });
}
