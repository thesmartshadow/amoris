import { expect, test } from '@playwright/test';
import { formatDate } from '../../resources/js/lib/format-date';

// P10a-QA: the order page's time is formatted on the server (Node, SSR) and again in the browser.
// With `hour: 'numeric'` Node wrote "9:05" and Firefox "09:05" for en-GB — React threw away the
// server HTML (hydration error #418). English now asks for a two-digit hour, which every engine
// prints the same; this checks what the server render prints.
test('order times read the same on the server and in every browser', () => {
    expect(formatDate('2026-11-26T09:05:00+03:00', 'en', 'latin', true)).toBe(
        '26 November 2026 at 09:05',
    );
    expect(formatDate('2026-11-26T21:40:00+03:00', 'en', 'latin', true)).toBe(
        '26 November 2026 at 21:40',
    );
    // Arabic is unchanged: a 12-hour clock with ص / م
    expect(
        formatDate('2026-11-26T09:05:00+03:00', 'ar', 'latin', true),
    ).toMatch(/9:05 ص$/);
});
