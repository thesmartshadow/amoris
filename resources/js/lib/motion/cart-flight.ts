// Add-to-cart flight (DESIGN §10 / P01c moment 4), shared by the store and the design lab: a
// copy of the bottle travels to the header bag along a short arc, then the count ticks
// (SiteHeader waits for `cartLanding()` before it shows the new number). Compositor work only
// (transform + opacity on a fixed copy). Reduced motion, a missing image or no visible bag:
// no flight, the count updates at once.
import { animate } from 'motion/react';
import { dur, easeInOut } from '@/lib/motion/tokens';

let landing: Promise<void> | null = null;

/** The flight in the air, if any: the header shows the new count when it lands. */
export function cartLanding(): Promise<void> | null {
    return landing;
}

function visible(el: Element): DOMRect | null {
    const r = el.getBoundingClientRect();
    const onScreen =
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > 0 &&
        r.top < window.innerHeight &&
        r.right > 0 &&
        r.left < window.innerWidth;

    return onScreen ? r : null;
}

function bag(): HTMLElement | null {
    return (
        [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].find(
            (el) => visible(el) !== null,
        ) ?? null
    );
}

/**
 * Flies the bottle inside `source` (an <img> or the placeholder <svg>) to the bag. When the
 * bottle is scrolled out of view (the phone's sticky bar), a small copy leaves from `trigger`
 * (the button that was pressed) instead.
 */
export function flyToCart({
    source,
    trigger = null,
    reduced,
}: {
    source: Element | null;
    trigger?: Element | null;
    reduced: boolean;
}): Promise<void> {
    const target = bag();
    const art = source?.querySelector<HTMLElement | SVGSVGElement>('img, svg');
    if (reduced || !art || !target) {
        return Promise.resolve();
    }

    let from = visible(art);
    if (from === null) {
        const button = trigger ? visible(trigger) : null;
        if (button === null) {
            return Promise.resolve();
        }
        const box = art.getBoundingClientRect();
        const h = 56;
        const w = box.height > 0 ? (box.width / box.height) * h : h / 2;
        from = new DOMRect(
            button.left + button.width / 2 - w / 2,
            button.top + button.height / 2 - h / 2,
            w,
            h,
        );
    }

    const to = target.getBoundingClientRect();
    const ghost = art.cloneNode(true) as HTMLElement | SVGSVGElement;
    ghost.removeAttribute('loading');
    ghost.removeAttribute('id');
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
        position: 'fixed',
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
        height: `${from.height}px`,
        margin: '0',
        zIndex: '60',
        pointerEvents: 'none',
        transformOrigin: 'center',
        objectFit: 'contain',
    });
    document.body.appendChild(ghost);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = Math.max(0.08, to.height / from.height);
    // a short arc: up first, then into the bag
    const flight = animate(
        ghost,
        {
            x: [0, dx * 0.55, dx],
            y: [0, dy * 0.55 - 60, dy],
            scale: [1, 0.5, scale],
            opacity: [1, 1, 0.2],
        },
        { duration: dur[3] + 0.1, ease: easeInOut },
    ).then(
        () => ghost.remove(),
        () => ghost.remove(),
    );

    const mine: Promise<void> = flight.then(() => {
        if (landing === mine) {
            landing = null;
        }
    });
    landing = mine;

    return mine;
}
