<!--
MODEL: opus   EFFORT: high
START:  /model opus   then   /effort high
MODE:   Plan mode first
SKILLS: amoris-ui, frontend-design · AGENTS: design-critic, rtl-a11y-auditor · MCP: Playwright, Chrome DevTools
BRANCH: phase/04-shell
-->

# P04 — Storefront shell and home page

Read `CLAUDE.md`, `docs/DESIGN.md` (final, frozen), `docs/SPEC.md` §3, `docs/PLAN.md` P04, the approved screenshots in `docs/design/screens/p01b/`. Load `amoris-ui`.

Rule for this phase: **implement the approved design faithfully**. The design-lab components are the source of truth — promote them into production components; do not redesign. If something can't be built as designed, stop and tell me.

## Plan first
Component tree; shared Inertia props (locale, dir, auth user, cart count, wishlist ids, settings subset — only what the UI needs, cached); layouts; mapping of each `home_sections.type` to a component; how settings (announcement, motion level, intro animation, digits, currency label) reach the UI; i18n approach (Laravel lang files shared to React, typed keys). Wait for approval.

## Build
- Layouts AR/EN; header with every SPEC §3 item; compact-on-scroll; mobile nav sheet; search trigger (overlay built in P05 — stub it).
- Language switch keeps the current path and query; `hreflang` alternates in head.
- Footer from settings (store info, phones, socials, address, policy links — policy links only when the policy has content).
- Home from `home_sections` by `sort`; hidden sections and sections with zero visible products are not rendered (feature test). Hero = approved direction, static (3D in P08). Monogram line-draw obeys settings + reduced motion.
- Shared `formatPrice()` honoring `display.arabic_digits` and `currency_label`; `useMotionSafe()` honoring OS + `experience.motion_level`.
- 404/500 pages in brand style, correct status codes.

## Verify
- SSR: HTML without JS contains real content; no hydration warnings (Playwright console check).
- Screenshots 390/1440 × AR/EN vs the P01b references; list differences and fix.
- Chrome DevTools MCP performance trace on home (mobile throttling): record LCP/CLS/INP as the **baseline** in PROGRESS.md; Lighthouse mobile ≥ 90.
- `rtl-a11y-auditor` and `design-critic` — fix findings.
Commit, PROGRESS.md.
