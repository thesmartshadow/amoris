/**
 * After a refused submit: focus the first field the server marked (its plain-language message,
 * in the page's language, is read through aria-describedby) and bring it into view.
 *
 * P09: Inertia calls onError before React has committed the new errors (the page update is a
 * transition), so the marked field may not exist on the next frame yet: look again on each frame
 * for up to ~half a second. A field the person already focused is left alone.
 */
export function focusFirstInvalid(): void {
    let frames = 30;
    const attempt = () => {
        const el = document.querySelector<HTMLElement>(
            'main [aria-invalid="true"]',
        );
        if (el) {
            if (document.activeElement !== el) {
                el.focus({ preventScroll: true });
                el.scrollIntoView({ block: 'center' });
            }

            return;
        }
        if (--frames > 0) {
            requestAnimationFrame(attempt);
        }
    };
    requestAnimationFrame(attempt);
}
