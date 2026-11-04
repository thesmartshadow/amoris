---
name: amoris-ui
description: Use whenever building, restyling or reviewing any AMORIS storefront UI (React/Inertia pages, components, CSS, animation, 3D). Loads the Foil & Fold design language and its hard bans.
---

# AMORIS UI — Foil & Fold

Before writing UI code, read `docs/DESIGN.md` (sections relevant to the task) and `resources/css/tokens.css`. These are binding; this skill is the short checklist.

## Build checklist
1. **Arabic first.** Build and check the `/ar` (RTL) version first, then `/en`. Logical utilities only (`ms/me/ps/pe/start/end`, `text-start`). Mirror layout, never the logo or numbers.
2. **Tokens only.** Colors, radius, durations, easings from tokens. Gender color via `data-gender` + `--g-*` variables. Foil ≤ 5% of the viewport; never gold body text; on ivory use `--foil-ink`.
3. **Shape.** Corners 0 (inputs 2px). Structure with 1px hairlines, not shadows. The frame motif for images and focus. Dieline marks only where measurements are shown (sizes).
4. **Spine.** Home hero, section openers and product header use the 13:3:13 spine grid on desktop; band on mobile. Catalog/checkout use the plain 12-col grid.
5. **Type.** Fonts from DESIGN.md §5 (frozen). Never letter-space Arabic. Middot labels `·EDP·`. Tabular figures for prices; respect the `display.arabic_digits` setting via the shared `formatPrice()`.
6. **Motion.** Brand surfaces follow DESIGN.md §10 "Cinematic rules" (authored choreography from `docs/design/STORYBOARD.md`, tiers HIGH/MID/LOW, no overshoot, no idle loops); shop surfaces stay calm (fades/translates ≤ 12px). `useMotionSafe()` always. Respect `experience.motion_level` and `prefers-reduced-motion`. DOM animates transform/opacity/clip-path/masks only; heavy work in WebGL. Shader colours = uniforms from tokens.
7. **Copy.** Short, concrete MSA; no banned phrases (DESIGN.md §3). Every string through the translation layer — no hard-coded Arabic or English in components.
8. **Accessibility.** Semantic elements, visible focus (foil frame), labels, alt text from product name + brand + size, 44px targets, color never the only signal.
9. **shadcn.** Use shadcn primitives for behavior (dialog, sheet, select, popover) but restyle completely with tokens; a component must not look like default shadcn.

## Verify before saying done
- Screenshot the changed screen with Playwright: 390×844 and 1440×900, AR and EN, plus `reducedMotion: 'reduce'`. Look at the images yourself.
- Ask the `design-critic` subagent to score them against DESIGN.md §14 when the change is user-visible and non-trivial.
- The design-guard hook must pass (it runs automatically after edits).
