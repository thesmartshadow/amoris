import { usePage } from '@inertiajs/react';
import ar from '../../../lang/ar.json';
import en from '../../../lang/en.json';

// One source for both sides: lang/{ar,en}.json are Laravel JSON translations
// (`__('store.cart.empty_title')`) and are imported here for the storefront.
export type MessageKey = keyof typeof en;

const messages: Record<'ar' | 'en', Record<MessageKey, string>> = { ar, en };

export function translate(
    locale: 'ar' | 'en',
    key: MessageKey,
    replace: Record<string, string | number> = {},
): string {
    return Object.entries(replace).reduce(
        (text, [name, value]) => text.replaceAll(`:${name}`, String(value)),
        messages[locale][key],
    );
}

export function useT() {
    const { locale } = usePage().props;

    return (key: MessageKey, replace?: Record<string, string | number>) =>
        translate(locale, key, replace);
}
