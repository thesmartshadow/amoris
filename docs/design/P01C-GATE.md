# P01c ★ gate — signature experience (motion + 3D), for approval

Branch `phase/01c-signature` (not merged). Lab-only work; the storefront integration is P08.
Live (local): `/{ar|en}/design-lab/signature` (dev panel bottom corner: reduced motion, 3D, intro, motion level, mobile variant, glass tier, replay intro) · `/{ar|en}/design-lab/signature/product/{101|102|1…5}` · `?studio=women|men&angle=0|32|-32` one bottle · `?intro=1` replays the intro · `?tier=high|low` · `?mobile=tap|snap` · `?sections=1` perf control.

## 1. Evidence
| What | Where |
|---|---|
| Videos (Playwright, SwiftShader WebGL, light glass tier forced — not fps evidence) | `docs/design/videos/desktop-1440-ar.webm`, `desktop-1440-en.webm`, `mobile-390-ar-tap.webm`, `mobile-390-ar-snap.webm`, `desktop-1440-ar-reduced.webm` |
| Key frames per video + contact sheets | `docs/design/videos/frames/`, `docs/design/videos/sheet-*.png` |
| High (transmission) tier on the host GPU | `frames/host-high-ar-rest.png`, `frames/host-high-ar-women-open.png` |
| Photo vs render | `frames/r3-photo-vs-render.png` (round 3), progress gallery milestone 1 (round 0) |
| Intro frames | `frames/r2-intro-strip.png`, `frames/r3-intro-1440-ar-wipe.png`, `frames/r3-intro-390-ar.png` |
| House captions at the end of the pour | `frames/house-end-{ar,en}-{1440,390}.png` |
| Progress gallery (newest first) | `docs/design/progress/index.html` |
| Bottle measurements | `docs/brand/bottles/measurements.json`, overlays `measure-{women,men}.png`, DESIGN.md §1b |

## 2. Measurements (DESIGN.md §1b)
Body H:W 2.0 · corner radius 0.02 W (3D uses 0.03) · thick clear base 0.21 H · side walls 0.15 W · collar Ø 0.43 W × 0.09 H · cap 0.89 W × 0.22 H · overall ≈ 2.6 W · ombré: women full → 0.69 / half 0.78 / clear 0.90 H, men 0.56 / 0.68 / 0.82 H, UI curve 62 / 73 / 86% · print: monogram top 0.115 H width 0.30 W, AMORIS 0.30 H / 0.56 W, ·FRAGRANCE· 0.36 H / 0.52 W, EDP + 50 ml at 0.78 / 0.82 H · women print gold, men print white/silver.

## 3. Budgets
See `docs/PROGRESS.md` → "P01c budget results". Pass: LCP never the canvas, CLS 0.00 (load, hover, pour, View Transition), INP 42–57 ms, 60 fps (p95 5.6 ms), 3D chunk 253 KB gz and absent from SSR, motion libs code-split. **Fail: LCP regression +14–21% (+16–28 ms) and mobile long tasks** — cause and option B listed there.

## 4. design-critic (3 rounds, the maximum) — final verdict **APPROVE** (all 10 rubric items pass)
| Round | Verdict | Main findings → action |
|---|---|---|
| 1 | REVISE (rubric 4, 7, 8, 10 fail; 1 partial) | intro read as a logo splash with a door wipe → rebuilt as the box; ombré alpha stops greyed into a fog band → opaque stops; receded side dimmed below AA → no dimming; mixed silhouette/3D grid → one imagery style per grid; no thumb-reach CTA on the product page → sticky bar; tap variant chosen |
| 2 | REVISE (4, 10 fail) | receded CTA 2.1:1 (foil utility outranked bg-none) → bordered variant; mobile heart 2.5:1 → band in px; intro lockup overflow at 390 + purple tween → sized to flap + clip wipe; VT white flash → paper behind, overlapping fades, header above; house caption dead band → caption on paper; toast off-centre, sold-out row, section 04 heading, glass thickness, men tint |
| 3 | REVISE → **APPROVE** after 2 blocker fixes | all round-1/2 contrast fails pass (receded CTA 10.4–13.7, house captions 15.4, card heart 10.4–15.4); blockers: intro lockup misdrawn (`fillRule="evenodd"` cancelled overlapping letters → nonzero) and women's copy aligned per line (→ block aligned) — fixed in f6ef790, confirmed on re-captured frames; P04: card band vs dark caps at 390, EN women block 85 px vs 48 px inset; P08: collar brightness, men chroma, lower print, small mobile spacing |
Found during the round-3 capture (not by the critic): the hero box was never one link — the CTA's stretched `::after` collided with its own foil sheen → overlay link per box (36193f6).

## 5. Decisions made alone (reversible; PROGRESS.md decisions log has the reasoning)
- Motion AI Kit installed by hand (installer needs a TTY; free `motion` MCP only).
- No drei; RoundedBoxGeometry + in-scene PMREM lighting.
- Glass tiers: high = transmission over an in-scene repaint of the ombré; low = alpha glass with emitted tint (also the stills); auto + slow-frame/context-loss fallback.
- Widening via clip-path + transformed spine (not Motion layout): zero layout shift.
- Reduced motion = no widening/turning/intro/scroll story/flight.
- Card → product = Inertia v3 `viewTransition` (only the clicked bottle is named).
- Mobile hero = tap-to-expand (critic); snap = option B.
- Ombré: one shared UI curve (62/73/86); opaque stops over paper; no pinstripe on ombré panels; house stills only in the AMORIS collection.
- Intro decided before first paint (inline script, lab only) with a 3 s CSS failsafe.
- Shared header (cart target + CSS count tick, VT name) and toast (hook-free view, centred) changed.
- Women's glass on the brand wine tokens; men's glass gets its own measured tint `--bottle-glass-men`.
- Hero boxes are one link through a pointer-only overlay link (the P01b stretched `::after` collided with the foil sheen and never covered the box).

## 6. Open client questions
- AMORIS house line: `brands.is_house` + "AMORIS Collection" home section (P02/P04) — one brand among others, or always first? Product list (photos show 50 ml EDP).
- Glass hue: oxblood (photo) vs packaging wine (tokens) for the women's bottle.
- Men's print colour white/silver vs gold; exact bottle dimensions and cap height (LOGO-QUESTIONS #17–18).

## 7. Not done / not verified
- Videos are SwiftShader recordings with the light tier; the transmission tier is shown only in host-GPU stills.
- `content-visibility:auto` sections and the accessibility tree: confirm with the rtl-a11y-auditor in P08.
- CSP nonce for the inline intro script (P09).
