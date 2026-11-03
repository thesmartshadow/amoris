# P01b ★ gate — design direction for approval

Branch `phase/01b-design` (not merged). Everything below is local-only design-lab work; no storefront page exists yet.

## 1. Screenshots per direction

| Direction | Contact sheet (AR/EN × 1440/390) | All captures (390/1440 × AR/EN × normal/reduced + grayscale) |
|---|---|---|
| **The Two Boxes** (recommended) | [sheet](screens/p01b/two-boxes/sheet.png) | `screens/p01b/two-boxes/` |
| Unfold (option B) | [sheet](screens/p01b/unfold/sheet.png) | `screens/p01b/unfold/` |
| Monogram Object | [sheet](screens/p01b/monogram/sheet.png) | `screens/p01b/monogram/` |
| Shared components (header, 5 card states, product header + dieline sizes, prices in both digit styles, buttons, fields, select, checkbox, empty cart, dialog, toast) | [sheet](screens/p01b/components/sheet.png) | `screens/p01b/components/` |

Live (local only): `/{ar|en}/design-lab/direction/{two-boxes|unfold|monogram}`, `/{ar|en}/design-lab/components`. Re-capture: `docker compose run --rm playwright npx playwright test --config playwright.screens.config.ts`.

## 2. Recommendation — The Two Boxes

The page *is* the two boxes: navy (رجالي) and wine (نسائي) joined by the spine, drawn as the box's fold (foil fold lines, the packaging's tuck-slot dieline rectangles), carrying the line-drawn monogram and «للجنسين» as the third choice. Choosing a panel is choosing a collection — the identity is the navigation. At 390 the boxes sit side by side so products reach the first viewport.

**Strongest argument against (design-critic):** a split men/women hero is a common fashion pattern; its distinctiveness rests entirely on the spine. Mitigated by making the spine the box's real fold with «للجنسين» as a full button — but if the spine is ever simplified, the direction drifts toward a generic split hero.

Option B: Unfold (one-time box opening); its cover could later be layered onto Two Boxes. Monogram Object is the weakest for the shop's job (collections become secondary).

## 3. design-critic — final report (3 rounds, the maximum)

| Round | Verdict | Main findings → action |
|---|---|---|
| 1 | REVISE | Unfold hid content for reduced-motion users (CSS order bug) → fixed; Two Boxes unisex was a 14px link, panels not links → full button, whole-panel links, spine as fold; identical 4-up home row → featured + four with a spine opener; Arabic line-height never set → `:lang(ar)` 1.8/1.4; foil at 390 ≈5% → bordered CTAs below lg; card frame, overlay shadow, mobile ergonomics, digit setting → all fixed |
| 2 | REVISE (1 blocker) | middle tuck slot collided with «للجنسين» → the button *is* the middle slot; 8 non-blockers fixed |
| 3 | REVISE (1 blocker) | brand names that wrap aligned left inside Arabic cards (introduced by the round-2 wrap fix) → fixed after round 3 (block keeps page direction, only the brand is LTR) and verified on the AR 390 captures; non-blockers W3 (sheet inner hairline), W4 (foil border on «للجنسين») applied, W2 (featured frame vs real 4:5 photos) moved to the photo gate |

Final §14 rubric (round 3): The Two Boxes 9/10 and components 9/10, the single fail being the brand-alignment blocker — now fixed. **No disagreements remain open with the critic**; it agrees with both logged deviations (below), which need your sign-off.

## 4. Chosen fonts (P01a, critic-approved)

Alexandria (Arabic display) · Readex Pro (Arabic + English text) · Josefin Sans caps (Latin labels, brand names) · Alexandria tabular digits for prices. Specimens: `screens/p01a/type-*`. Self-hosted, full OpenType features.

## 5. Logo

[Overlay: reconstruction vs packaging raster](logo-overlay.png) — **reconstruction, pending the client's vector**; 16 open details in [LOGO-QUESTIONS.md](LOGO-QUESTIONS.md).

## 6. Needs your approval

1. **Direction:** The Two Boxes (or Unfold / Monogram Object).
2. **Deviation from DESIGN §9:** the panel does not *widen* on hover; the whole panel is a link and its bottles lift (layout-stable).
3. **Deviation from DESIGN §4:** at 390 the boxes sit **side by side** with the spine band below (not stacked), so products appear in the first viewport.

After approval: freeze tokens and fonts in DESIGN.md (direction, final values, the two deviations), remove the rejected directions' code (keep their screenshots), record the approval in PROGRESS.md, add the ◆ photo gate as an open item, merge `phase/01b-design` → `main`, tag `p01b-done`.

## 7. Decisions made alone (autonomy mode) — all logged in PROGRESS.md

| Phase | Decision | Reversible by |
|---|---|---|
| P01a | Fonts self-hosted from upstream google/fonts, re-subset keeping all OpenType features (Google CDN subsets drop `tnum`) | — |
| P01a | Type pairing: Alexandria / Readex Pro / Josefin caps / Alexandria tabular prices (critic hybrid; Readex has no `tnum`) | option B: A1 with Lexend Zetta labels |
| P01a | Logo from measured geometry; wordmark A at measured 61°; ambiguous details → simpler form; inner legs square-ended (per your brief); tagline uniform tracking (raw measured centres = option B) | `scripts/brand/logo.py` constants |
| P01a | Minimum wordmark width 112px (96px fills in at DPR 1) | DESIGN §13 |
| P01a | Gender tints raised to ≥1.2:1 vs ivory; women's tint from wine-900; field borders `--line-on-field` (≥3:1) | tokens.css |
| P01a | Kit's Bunny-hosted Instrument Sans removed (third-party request) | — |
| P01a | Translations: `lang/{ar,en}.json` shared by Laravel and React, parity test | — |
| P01b | Step 1 decided without stopping: all three directions built, Two Boxes recommended | your choice at this gate |
| P01b | Store UI primitives on Radix in `components/store/ui`; the kit's `components/ui` stay for kit pages until P06 | — |
| P01b | Two Boxes spine = unisex ink field + foil fold lines; «للجنسين» lives on the spine | — |
| P01b | Arabic line-height through `:lang(ar)` per-size variables (1.8 body, ~1.4 headings) | tokens.css |
| P01b | Numeric columns align on the units digit (physical right, `num-col`) | tokens.css |
