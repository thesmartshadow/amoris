# AMORIS — Design language: "Foil & Fold" (ذهب وطيّ)

**Thesis.** AMORIS already has a physical identity: a folded box in deep navy or wine, a fine diagonal pinstripe, copper-gold foil, a line-drawn double-"A" monogram in a hairline frame, and a dieline with measurements. The website is that box translated to a screen — flat deep fields, hairline gold rules, sharp corners, a spine, a frame. Luxury comes from **precision and restraint**, never from effects.

Everything below derives from `docs/packaging-reference.png`. If a design decision cannot be traced to the packaging, the Arabic-first reading experience, or a usability need, it does not belong.

---

## 1. Measured source values
Measured from the packaging mockup (a screen image, not the print file). Treat as starting points; re-measure from the vector/print file when the client provides it.

| Element | Measured | Notes |
|---|---|---|
| Navy field | median `#1a2845`, shadow `#12203e` → token **`#162443`** | Very dark, slightly blue-violet; not "royal blue" |
| Wine field | `#6d103c` (very uniform) | Burgundy leaning magenta — not brick red |
| Foil on screen | anti-aliased median `#bf9f82`, highlights `#d3ad97` | Real foil is a material: build it as a gradient, not one flat hex |
| Pinstripe | fine diagonal lines, ≈6–7px period at mockup scale, rising toward the end side at roughly 25–30° | Exact angle/period from vector file |
| Box geometry | 65mm panel · 15mm spine · 65mm panel × 110mm height | Ratio **13 : 3 : 13**, height ≈ 1.69 × panel |
| Monogram | two interlocking open triangles (Λ) with feet, inside a hairline rectangle ≈ 1 : 1.45 | Stroke weight ≈ wordmark stroke |
| Wordmark | geometric caps; A has no crossbar, M has an inner V, R/S are angular; "·FRAGRANCE·" widely tracked with middots | The middot `·` becomes a system device |

P01a re-measurement (eroded core pixels, FFT/line-variance for the stripe): navy median `#172746` (stripe phases `#132241`/`#1a2a4a`, token kept `#162443`); wine `#6e113d` (token kept); foil core `#c8a588` (shadow `#bb9373`, highlight `#d0af97`) → `--foil-500 #c8a588`; pinstripe **27°, rising to the right**, period ≈ 6.7 px (1.15 mm print), luminance contrast only 1.05–1.11 → 3.5% opacity, **not mirrored in RTL**.

Contrast checks (WCAG): gold `#c4a184` on navy = **6.42** ✓, on wine = **4.91** ✓ (measured foil core: 6.65 / 5.19); ivory `#f6f1ea` on navy = 13.67, on wine = 10.44. **Gold on ivory = 2.13 ✗ — fails even the 3:1 large-text rule → on light surfaces gold text ALWAYS uses `--foil-ink` (`#7a5c3a`, 5.47:1).** The darkest foil stop on wine is 4.16 ✗ → **no small foil-gradient text on wine** (flat `--foil-500` or ≥ 24px only).


### Contrast table (P01a, computed from tokens.css; gender tints approximated in sRGB)
| Text | Background | Ratio | WCAG | Use |
|---|---|---|---|---|
| `--ink-900` | `ivory-50` | 15.39 | AA | body text, headings |
| `--ink-600` | `ivory-50` | 8.19 | AA | secondary text, captions |
| `--foil-ink` | `ivory-50` | 5.47 | AA | gold text on paper (labels, prices accent) |
| `--foil-500` | `ivory-50` | 2.03 | fail | gold on paper — NOT for text |
| `--ink-900` | `ivory-100` | 14.22 | AA | text on sand panels |
| `--ink-600` | `ivory-100` | 7.56 | AA | secondary on sand |
| `--ivory-50` | `navy-900` | 13.67 | AA | text on navy field |
| `--foil-500` | `navy-900` | 6.72 | AA | gold text/labels on navy |
| `--ivory-50` | `wine-900` | 10.44 | AA | text on wine field |
| `--foil-500` | `wine-900` | 5.14 | AA | gold labels on wine (flat foil only) |
| `--foil-shadow` | `wine-900` | 4.21 | AA large only | darkest foil stop on wine — NOT for small text |
| `--ivory-50` | `ink-900` | 15.39 | AA | text on unisex ink field |
| `--foil-500` | `ink-900` | 7.57 | AA | gold on ink field |
| `--ink-900` | `g-tint men` | 13.39 | AA | card text, men |
| `--ink-600` | `g-tint men` | 7.12 | AA | card secondary, men |
| `--ink-900` | `g-tint women` | 13.49 | AA | card text, women |
| `--ink-600` | `g-tint women` | 7.17 | AA | card secondary, women |
| `--ink-900` | `g-tint unisex` | 14.25 | AA | card text, unisex |
| `--ink-600` | `g-tint unisex` | 7.58 | AA | card secondary, unisex |
| `--navy-900` | `ivory-50` | 13.67 | AA | navy text/icons on paper |
| `--wine-900` | `ivory-50` | 10.44 | AA | wine text (discount price) on paper |

## 1b. The AMORIS house bottle (P01c, measured)
Source: the client's hand-held photos `docs/brand/bottles/amoris-bottle-{women,men}.jpg`, measured by `scripts/brand/bottle_measure.py` → `docs/brand/bottles/measurements.json`, edge overlays `docs/brand/bottles/measure-{women,men}.png`. Hand-held perspective (the men's shot is from below): ratios are ± ~3%; the women's shot is the more frontal one and wins where they disagree. All values relative to the **body** (W = body width, H = body height).

| Element | Women | Men | Spec (3D + UI) |
|---|---|---|---|
| Body H : W | 2.00 | 1.96 | **2.0 : 1**, rectangular flacon, depth ≈ 0.45 W (not visible in the photos — standard for this flacon; confirm) |
| Corner / edge radius | 4–7 px of 288 | 4–7 px of 342 | **0.02 W** (± 0.01) — softly rounded, reads sharp at a distance. The 3D model uses the upper value **0.03 W** so the edges catch the strip lights |
| Thick clear base (outer bottom → cavity floor) | 0.207 H | 0.205 H | **0.21 H** |
| Side walls (outer → cavity) | 0.148 W | 0.152 W | **0.15 W**; cavity has rounded inner corners |
| Collar (gold cylinder) | 0.43 W wide, 0.09 H tall | 0.35 W (partly hidden by the cap) | **Ø 0.43 W × 0.09 H**, polished gold |
| Cap (square block) | 0.89 W wide, 0.22 H tall, matte black | 0.86 W, charcoal with wood grain (height reads 0.30 H from below — perspective) | **0.89 W × 0.22 H**, square in plan |
| Overall height (cap top → base) | 2.64 W | 2.54 W | **≈ 2.6 W** |
| Dip tube | clear, visible through the glass, curves to a back corner | same | thin clear tube, Ø ≈ 0.02 W |
| Ombré: full tint until | 0.69 H | 0.56 H | UI shared curve **62%** |
| Ombré: half tint at | 0.78 H | 0.68 H | **73%** |
| Ombré: clear from | 0.90 H | 0.82 H | **86%** (the clear base is never tinted) |
| Ombré colour (through glass, backlit) | `#3d0102` deep wine | `#05123b` deep navy | tokens **`--wine-950`→`--wine-900`**, **`--navy-950`→`--navy-900`** (the photo reads darker because the hand is behind the glass) |
| Print colour | gold, `#f4c9b2` under warm light | **white/silver** `#e3ebf3` | women `--foil-500`; men `--ivory-50` for now (LOGO-QUESTIONS #17) |
| Print: monogram | top 0.12 H, width 0.30 W | 0.11 H, 0.29 W | **top 0.115 H, width 0.30 W**, centred |
| Print: AMORIS | top 0.31 H, width 0.57 W | 0.29 H, 0.55 W | **top 0.30 H, width 0.56 W** |
| Print: ·FRAGRANCE· | top 0.37 H, width 0.52 W | 0.35 H, 0.51 W | **top 0.36 H, width 0.52 W** |
| Print: EAU DE PARFUM / 50 ml 1.7 FL.OZ. | top 0.79 / 0.83 H, width 0.38 / 0.35 W | 0.76 / 0.80 H | **two lines at 0.78 / 0.82 H** (on the cavity floor), width 0.37 W |

**The ombré is the house signature**: saturated colour at the top fading to clear glass at the bottom — wine for women, navy for men. In the UI it is the core motif, stronger than the pinstripe: hero panels, the card backdrop, the scroll "pour". It is the **one sanctioned gradient** (see §3).

## 2. Tokens — FROZEN (P01b ★ gate, 2026-11-03)
Source of truth: `resources/css/tokens.css` (the only file with raw colours; mapped into Tailwind v4 `@theme`). Changes after this point are a design task, not a code edit. Values differing from the starting set are marked ←.
```css
:root {
  /* fields */
  --navy-950:#0e1830; --navy-900:#162443; --navy-800:#1f3058; --navy-600:#33467a;
  --wine-950:#3d0821; --wine-900:#6d103c; --wine-800:#841a4b; --wine-600:#a3325f;
  /* foil — a material, never a flat fill on large areas */
  --foil-300:#e2c7a5; --foil-400:#d6b48f; --foil-500:#c8a588 /* ← measured core */; --foil-600:#a98563; --foil-ink:#7a5c3a;
  --foil-shadow:#bb9373; --foil-highlight:#d0af97;            /* ← measured */
  --foil: linear-gradient(115deg,var(--foil-shadow) 0%,var(--foil-highlight) 38%,var(--foil-500) 55%,var(--foil-shadow) 100%);
  /* paper */
  --ivory-50:#f6f1ea; --ivory-100:#efe8de; --sand-300:#d9cfc2; --ink-900:#1b1a1f; --ink-600:#4a4650;
  /* geometry */
  --radius-input:2px; --hairline:1px;                        /* corners 0 everywhere else */
  --spine:clamp(40px,7.5vw,112px);
  --stripe-angle:27deg; --stripe-period:7px; --stripe-opacity:3.5%;  /* ← measured; rising to the right, never mirrored */
  --line-on-field: color-mix(in oklch,var(--ivory-50) 45%,transparent); /* ← UI borders on fields, >= 3:1 */
  --overlay-shadow: 0 18px 36px -18px color-mix(in oklch,var(--navy-950) 38%,transparent); /* ← the one overlay shadow */
  /* motion */
  --ease-out:cubic-bezier(.2,.7,.1,1); --ease-inout:cubic-bezier(.65,0,.35,1);
  --dur-1:180ms; --dur-2:320ms; --dur-3:560ms; --dur-4:900ms;
  /* type roles (§5) */
  --font-display: Alexandria; --font-sans: Readex Pro; --font-label: Josefin Sans (caps); --font-price: Alexandria (tnum)
}
[data-gender="men"]    { --g-field:var(--navy-900); --g-line:var(--navy-600); --g-tint:color-mix(in oklch,var(--navy-600) 12%,var(--ivory-50)); } /* ← >=1.2:1 vs ivory */
[data-gender="women"]  { --g-field:var(--wine-900); --g-line:var(--wine-600); --g-tint:color-mix(in oklch,var(--wine-900) 10%,var(--ivory-50)); } /* ← from wine-900 */
[data-gender="unisex"] { --g-field:var(--ink-900);  --g-line:var(--foil-ink); --g-tint:color-mix(in oklch,var(--foil-500) 29%,var(--ivory-50)); } /* ← */
:lang(ar) { /* ← Arabic leading via Tailwind's per-size variables: body 1.8, headings ~1.4 */ }
```
**P01c addition — ombré** (from §1b; the tokens above stay frozen):
```css
:root { --ombre-start:62%; --ombre-mid:73%; --ombre-end:86%; }
/* colour top → clear bottom, vertical only, over whatever surface is below (paper) */
--ombre-men:   linear-gradient(180deg, var(--navy-950) 0%, var(--navy-900) 30% var(--ombre-start), color-mix(in oklch,var(--navy-900) 45%,transparent) var(--ombre-mid), color-mix(in oklch,var(--navy-900) 6%,transparent) var(--ombre-end), transparent);
--ombre-women: (same with --wine-950 / --wine-900)      --ombre-unisex: (same with --ink-900)
[data-gender] { --g-ombre: var(--ombre-<gender>); }
```
Text never sits below `--ombre-start` on an ombré field unless it switches to ink colours (contrast is checked per position).

Utilities: `field-navy` / `field-wine` (pinstripe), `ombre` (the `--g-ombre` field), `foil`, `foil-sheen` (hover/focus only), `price` (tabular), `label-caps` (Latin only), `num-col` (numbers keep the units digit at the physical right), `monogram-draw`.

## 3. Hard bans — the "AI look" (enforced by `.claude/hooks/design-guard.sh` and the design-critic agent)
**Visual**
- Rounded cards (`rounded-xl/2xl/3xl`), soft drop-shadow card grids, cards inside cards, identical 3/4-up card grids on the home page.
- Purple/blue/cyan gradients, gradient text (`bg-clip-text text-transparent`), glow, glassmorphism/backdrop-blur panels, blobs, mesh gradients, noise-on-everything, bento grids.
- The **"generic luxury" cliché**: black page + gold + *Cormorant/Playfair* italic + centered hero + two pill buttons + "Discover your signature scent". AMORIS is navy/wine, geometric, Arabic-first — not that.
- Inter/Roboto/Poppins/system UI as the visual voice; monospace as decoration.
- Emoji, sparkle icons ✨, AI-star icons, stock 3D illustrations, floating particles.
- Bounce/elastic/spring overshoot easing, perpetual looping animations (incl. idle 3D rotation), parallax on every section, scroll-jacking, pins longer than one viewport.
- **Gradient carve-out (P01c):** the ombré (§1b) is the only allowed gradient — vertical, one gender colour to clear, built from the `--ombre-*` tokens, traced to the bottle. Plus the existing `--foil` material on small elements. No other gradients.
- Default shadcn look (zinc, rounded-md, ring offsets) shipped as-is.
- Hard-coded colors, physical `left/right/ml/mr` utilities.

**Copy (AR + EN)**
- Banned: "ارتقِ بـ…", "اكتشف عالماً من…", "تجربة لا مثيل لها", "Elevate", "Unleash", "Indulge", "Discover your signature scent", "Experience luxury like never before", exclamation marks in headings.
- Voice: short, concrete, confident Modern Standard Arabic that reads naturally to Iraqi customers. Say what it is, the size, the price, whether it's in stock. One idea per sentence.

## 4. Grid — the spine
- **Spine grid** (home hero, section openers, product page header, desktop ≥ 1024px): `[panel 13fr][spine var(--spine)][panel 13fr]`. The spine carries: section index (`٠١ / 01`), a vertical hairline in foil, the monogram at small size, middot labels. It is the signature layout device — no other site has it because it comes from this box.
- **Content grid** (catalog, account, checkout): strict 12 columns, 24px gutters, max 1360px. Catalog is calm and scannable; editorial asymmetry lives only on home and product header.
- Mobile (approved P01b): on the home hero the two boxes sit **side by side** (compact: label, title, button) with the spine as a band **below** them, so products reach the first viewport; elsewhere (product header) the spine is a 48px band between stacked blocks — like folding the box flat.
- RTL: the grid mirrors; the monogram and Latin wordmark never mirror.

## 5. Typography — Arabic-first
**P01a decision (design-critic reviewed; frozen at the P01b gate):**

| Role | Family | Notes |
|---|---|---|
| Arabic display | **Alexandria** (variable 100–900) | monoline Kufi geometry matches the line-drawn Λ monogram; clear weight steps |
| Text — Arabic and English body/headings | **Readex Pro** (variable 160–700) | open apertures at 12–14px; Latin is Lexend-based. Has **no tabular figures** |
| Latin labels, brand names | **Josefin Sans**, caps only, 0.18em | the ·FRAGRANCE· tagline is rebuilt from Josefin outlines; pointed A/M echo the Λ |
| Prices | **Alexandria** digits + `tabular-nums` (`.price`) | only shortlisted face with `tnum` on Latin digits; Arabic-Indic digits are proportional in every face → numeric columns align on the units digit |

Latin uses two families (Readex Pro, Josefin Sans); Arabic two (Alexandria, Readex Pro). Self-hosted from upstream google/fonts, re-subset keeping all OpenType features (`resources/fonts/`), storefront loads only `app-fonts.css`. No face supports kashida justification (`jalt`) → Arabic is never justified. Rejected: Reem Kufi (word spaces collapse at display size, flat 400–700 ramp), Lexend Zetta (slab-serif I, double-wide tracking), Syncopate (crossbar A, untested at heading size), IBM Plex Sans Arabic (corporate Latin voice, ≈140 KB). Specimens: `/{locale}/design-lab/type`, screenshots `docs/design/screens/p01a/`.

- Choose in P1 by side-by-side specimens with real strings (Arabic text with Latin brand names, IQD prices, sizes). Candidates (all free, self-hostable):
  - Arabic display: **Alexandria**, **Reem Kufi**, **Noto Kufi Arabic** (geometric/Kufi — matches the line-drawn monogram).
  - Arabic text: **IBM Plex Sans Arabic**, **Readex Pro**, **Noto Sans Arabic**.
  - Latin display (labels, brand names, wide caps): **Tenor Sans**, **Josefin Sans**, **Syncopate**, **Unica One** — test against the wordmark.
  - Latin text: **Manrope**, **Albert Sans**, **Figtree** (not Inter).
- Rules:
  - **Never letter-space Arabic** (it breaks letter joining). Tracking is for Latin caps only (0.18–0.32em).
  - Arabic body line-height 1.75–1.9; Latin 1.5–1.6. Arabic sizes ≈ 1.08× Latin to match optical size in mixed lines.
  - No italics in Arabic. Weight contrast, not size inflation, creates hierarchy.
  - Labels use the packaging middot device: `·رجالي·`, `·EAU DE PARFUM·`.
  - Prices: tabular figures; digit style is a store setting (Latin vs Arabic-Indic, see DOMAIN §9).
  - Max 2 families per script; subset; preload only the 2 critical files.

## 6. Shape, line and texture
- Corners: 0. Inputs 2px max. Chips may be fully rectangular.
- Hairlines (1px, foil or `--g-line`) define structure instead of shadows. Elevation only for overlays (drawer/dialog) with a single soft shadow.
- **Frame**: the monogram's hairline rectangle becomes the product image frame and the focus ring motif (inset 1px foil outline).
- **Dieline marks** (from the reference sheet's dimension lines): used for size display — the size selector shows each bottle size like a dimension annotation (`├── 100 ml ──┤`). Used sparingly also as crop ticks on hero corners. This is unique to AMORIS.
- **Pinstripe** texture: CSS `repeating-linear-gradient` at `--stripe-angle`, 3–6% opacity, only on navy/wine fields. Never on ivory content areas, never animated continuously.

## 7. Color roles
- Two surfaces: **fields** (navy/wine, dark, brand moments: header band, hero, section openers, footer, gender landing) and **paper** (ivory, all reading/shopping: grids, product details, cart, checkout, account).
- **Foil budget**: ≤ 5% of any viewport. Foil = rules, frame, monogram, primary CTA border/fill, active states. Never body text, never large fills.
- Gender coding (spec §2): card backdrop tint, top hairline, gender chip with text, gender landing pages take their field color. Never touch product photos. Color is never the only signal (chip text).
- Unisex: ink field + foil line.

## 8. Key components (spec in P1, built in P4–P7)
- **Header**: thin field band (navy) with wordmark centered on desktop, categories start-side, actions end-side (search, language, account, wishlist, cart count). Compacts on scroll to the monogram. Announcement bar above in ivory with foil middots.
- **Product card** (built P01b): inset hairline frame in `--g-line` on the `--g-tint` backdrop, gender top hairline; Latin brand in a direction-keeping block (wraps to 2 lines, never truncated); a `featured` variant fills a 2×2 cell. Originally: framed image on `--g-tint` backdrop with a soft floor shadow (makes mixed-source bottle photos look consistent) · brand in wide Latin caps · name · `·EDP·` concentration label · size range · price (old price struck when discounted) · availability text · gender chip · wishlist toggle. Whole card is a link; actions are separate focus targets. No rounded corners, no lift-on-hover shadow — hover = foil sheen across the frame + image scale 1.03.
- **Size selector**: dieline segmented control; disabled sizes visible with "نفد" label.
- **Buttons**: primary = foil 1px border + field fill + ivory label (on dark: bordered below `lg`, `foil` gradient fill + navy label from `lg`); secondary = hairline; text links underline on hover with foil. Rectangular, generous horizontal padding.
- **Inputs**: bottom-hairline or 1px boxed, 2px radius, label above, errors in plain language.
- **Overlays** (sheet, dialog, toast, select): one foil top rule, the single `--overlay-shadow`, fade only. Cart count sits beside the bag icon, never on it.
- **Empty states** written like a shop assistant, with a single clear action. No illustrations of shrugging people.

## 9. Home hero — **The Two Boxes** (approved at the P01b ★ gate, 2026-11-03)
Split field: navy panel (رجالي, start side) | spine | wine panel (نسائي). Built in `resources/js/components/store/hero/two-boxes.tsx` (P01b) and `resources/js/components/signature/` (P01c).
- **Each panel is one link** to its collection (stretched link on the CTA).
- **P01c (reverses the P01b "no widening" deviation):** each panel is an **ombré field** (§1b). Hover/focus a box → it **widens to ≈ 62%**, its AMORIS bottle turns to face the viewer and steps forward, one light sweep crosses its glass; the other box and bottle recede. Built layout-stable: both panels are full-width layers revealed by `clip-path`, the spine moves by `transform` — zero layout shift, compositor-only (see PROGRESS decisions).
- **The spine is the box's fold:** unisex ink field, foil fold lines on both edges, the packaging's tuck-slot dieline rectangles (top and bottom); the middle slot **is** the «للجنسين» button (foil border, crosses the fold lines); line-drawn monogram (signature moment 1); Latin `01` index.
- **Mobile:** boxes side by side, spine band below (see §4). *Approved deviation from "stacked".*
- Field CTAs: bordered below `lg` (foil budget at 390), `foil` gradient fill from `lg`.
- The paper section below opens in the spine idiom (`02` index + monogram on a foil hairline) with one featured card and four cards — never an identical 4-up row.
Rejected (screenshots kept in `docs/design/screens/p01b/`): Unfold (option B — its one-time cover could later be layered onto Two Boxes) and Monogram Object.

## 10. Motion — the signature experience (P01c)
One module (`resources/js/lib/motion/`): durations/easings mirror the tokens, `useMotionSafe()` combines `prefers-reduced-motion` with `experience.motion_level` (`full` / `reduced`) and the `enable_*` settings. Motion (`motion/react`) for interaction and layout, GSAP (+ ScrollTrigger, DrawSVG) for the intro timeline and scroll story; both code-split, client-only. No tween uses overshoot.

Signature moments:
1. **The unboxing intro** (first visit, once per session, ≤ 1.8 s, skippable by any input, `enable_intro_animation`): navy field → the monogram draws in foil (DrawSVG) → the box opens along the spine → the panels part into the Two Boxes → each bottle rises out of its box. The hero's text is painted underneath from the first frame (LCP never waits for the intro).
2. **The Two Boxes interaction** (§9): widen to 62%, bottle turns + steps forward, one light sweep.
3. **The scroll story** (ScrollTrigger, no scroll-jacking, no pin > 1 viewport): the spine line grows with page progress; section openers draw their dieline marks + index; product rows enter with a short stagger; one ombré **pour** — colour fills one section from the top like liquid, once.
4. **The card**: ombré backdrop, foil sheen at 27° on hover/focus, image lift 1.03, quick-add reveal; **add-to-cart** flight to the bag + count tick; **card → product** shared-element transition.
Everything else: opacity/translate ≤ 12px, `--dur-2`, `--ease-out`. Only `transform`, `opacity`, `clip-path`. `reduced` / OS reduced motion: no movement — fades ≤ `--dur-1` or nothing; the intro is skipped and the hero renders in its final state.

## 11. 3D — the AMORIS bottle (P01c lab, integrated in P08; owner can disable)
- **The object is the real AMORIS house bottle** (§1b) — replaces the abstract monogram object. Procedural, no GLB: rounded-box body in transmission glass with the vertical **ombré** tint, thick clear base, inner cavity, dip tube, polished gold collar, square cap (women matte black, men charcoal with wood grain), print as a texture drawn from our logo geometry.
- Lighting: generated in-scene (light formers / room environment) tuned to the navy and wine fields — no downloaded HDRs.
- No idle loop: `frameloop="demand"`, frames only while something animates (interaction, intro, pointer response with damping).
- Gate: ≥ 1024px, WebGL2, `hardwareConcurrency ≥ 4`, no reduced motion, no Save-Data, `enable_3d_hero`. Quality tiers: **high** (transmission glass), **low** (cheaper physical glass, no transmission pass). Else and on mobile: **AVIF stills rendered from the same scene** (front + ¾), also used as poster and for future AMORIS product cards.
- ≤ **300KB gz** chunk, dynamic import after first paint, client-only, absent from the SSR bundle; DPR ≤ 1.5; paused off-screen; disposal + context-loss handling. LCP is never the canvas (the still is painted first).

## 12. Imagery
- **AMORIS house line (P01c):** product imagery comes from the 3D scene's AVIF stills until studio photos exist.
- **Now:** no product photos yet. Use generic placeholder bottle silhouettes (SVG, drawn in the project, clearly labelled placeholder). Never download brand photos from the web.
- **Ask the client:** bottles on plain white or transparent background, ≥ 1600px, consistent angle, 4:5.
- **Re-validation gate:** when ≥ 12 real photos from ≥ 4 brands arrive, re-run the P1 card screenshots with them and adjust backdrop/shadow before launch.

## 13. Logo (only a raster mockup exists today)
**Status (P01a): reconstruction — pending the client's vector.** Built from measured geometry by `scripts/brand/logo.py` → `resources/brand/*.svg`, React components in `resources/js/components/brand/logo.tsx` (Monogram, MonogramFramed, Wordmark, WordmarkFragrance, Lockup). Overlay evidence `docs/design/logo-overlay.png`; open details `docs/design/LOGO-QUESTIONS.md`. Favicons, touch/PWA icons and `public/og-default.png` are generated from the same geometry.

- Reconstruct the monogram and wordmark as SVG from **geometry** (lines, angles, stroke widths measured from the image), not auto-trace. Overlay the SVG on the raster at 400% and iterate until edges align; save the overlay diff image as evidence.
- Mark it "reconstruction — pending client approval" in PROGRESS.md; swap in the original vector file the moment it arrives.
- Usage: clear space = height of the monogram's "A" foot; min sizes 24px (monogram), **112px wide (wordmark)** — at 96px the M's inner V and the A's inner stroke fill in at DPR 1 (P01a lab); foil on dark, `--foil-ink` or navy on light.

## 14. Design QA rubric (each item pass/fail; P1 needs 100% pass)
1. Could this screen belong to any other perfume store? (must be **no**) 
2. Every visual device traces to the packaging (spine, frame, foil, pinstripe, middot, dieline).
3. Arabic version designed first; English is not a mirrored afterthought; no tracked Arabic.
4. Foil ≤ 5% of viewport; no gold body text; all text AA.
5. Zero banned patterns from §3.
6. Hierarchy readable in grayscale screenshot.
7. Product photos (or placeholders) look consistent across the grid.
8. Mobile at 390px: thumb-reachable cart/CTA, no horizontal scroll, tap targets ≥ 44px.
9. Reduced-motion screenshot identical in layout, no missing content.
10. A real designer would ship it without "it looks AI-generated" feedback — the critic must name at least 3 specific weaknesses before passing.
