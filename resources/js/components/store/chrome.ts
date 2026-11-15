// Shared by the fixed chrome (StoreLayout) and the night page's thumb bar.

/** viewport-fit=cover: fixed bars keep clear of a landscape notch (physical sides) */
export const SAFE_SIDES = {
    paddingLeft: 'max(var(--bar-gutter, 0px), env(safe-area-inset-left))',
    paddingRight: 'max(var(--bar-gutter, 0px), env(safe-area-inset-right))',
} as const;
