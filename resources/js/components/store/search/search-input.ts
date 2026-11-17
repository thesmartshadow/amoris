// Search inputs (P05): mobile keyboards show a search key, Arabic and Latin both type naturally
// (direction follows the text), no autocorrect/autocapitalize; 16 px text keeps iOS from zooming.
export const searchInputProps = {
    type: 'search',
    inputMode: 'search',
    enterKeyHint: 'search',
    dir: 'auto',
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'off',
    spellCheck: false,
} as const;
