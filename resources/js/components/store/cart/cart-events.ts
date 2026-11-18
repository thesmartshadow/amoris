// Opening the cart drawer from anywhere (header bag, add-to-cart toast) without importing it.
export const OPEN_CART = 'amoris:open-cart';

export function openCart(): void {
    window.dispatchEvent(new Event(OPEN_CART));
}
