// Page transitions (P08, DESIGN §10 shop surfaces): a plain link visit between shop pages
// crossfades through paper (the root ::view-transition rules in tokens.css: out --dur-1, in
// --dur-2; header and announcement bar stay put). The card → product link keeps its own named
// bottle transition. No transition for partial reloads, filters/pagination (state or scroll
// kept), form posts, reduced motion, or the 3D brand surfaces (home, men's and women's
// collections), whose own film is the hand-off.
import type { VisitOptions } from '@inertiajs/core';

const BRAND = /^\/(ar|en)(\/collections\/(men|women))?\/?$/;
const LAB = /^\/(ar|en)\/design-lab\//;

function path(href: string): string {
    try {
        return new URL(href, window.location.href).pathname;
    } catch {
        return '';
    }
}

export function calmPageTransition(
    href: string,
    options: VisitOptions,
): boolean {
    if (
        typeof document === 'undefined' ||
        !('startViewTransition' in document)
    ) {
        return false;
    }
    if (
        (options.method ?? 'get') !== 'get' ||
        (options.only?.length ?? 0) > 0 ||
        (options.except?.length ?? 0) > 0 ||
        options.preserveState ||
        options.preserveScroll ||
        options.prefetch
    ) {
        return false;
    }
    if (
        document.documentElement.dataset.motion === 'reduced' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return false;
    }
    const from = window.location.pathname;
    const to = path(href);

    return ![from, to].some((p) => p === '' || BRAND.test(p) || LAB.test(p));
}

/**
 * createInertiaApp `defaults.visitOptions`. Inertia's <Link> always sends `viewTransition`
 * (false by default), so only a visit that asks for one (the card → product bottle) keeps its
 * own; every other visit gets the calm crossfade when it qualifies.
 */
export function pageTransitionDefaults(
    href: string,
    options: VisitOptions,
): VisitOptions {
    return options.viewTransition
        ? {}
        : { viewTransition: calmPageTransition(href, options) };
}
