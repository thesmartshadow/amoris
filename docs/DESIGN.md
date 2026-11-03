# AMORIS — Design direction and system

Reference: `docs/packaging-reference.png` (client's box packaging). The website must feel like **opening that box**, not like a template.

## 1. What the identity already gives us (extract, don't reinvent)
| Element | Observation from packaging | How the site uses it |
|---|---|---|
| Colors | Deep navy box, deep wine/burgundy box, copper-gold foil | Navy = men + brand base, Wine = women, Gold = brand accent + unisex |
| Texture | Fine **diagonal pinstripe** across the whole surface | Subtle background texture (SVG pattern, 3–5% opacity), never loud |
| Monogram | Two interlocking line-drawn "A" triangles (Λ shapes) inside a thin gold frame | Loader, favicon, section dividers, line-draw animation, 3D hero object |
| Wordmark | Custom geometric caps "AMORIS" (A without crossbar, M with inner V), "·FRAGRANCE·" widely tracked | Header logo (SVG only). Never re-typeset it with a font |
| Frame | Thin gold rectangular frame around the monogram | Product card frame / hover outline motif, image frames |
| Structure | Box with flaps: 65mm panel · 15mm spine · 65mm panel | "Unfolding panel" reveal transitions between sections |

**Required from client:** the original vector logo (AI/SVG/PDF). If only raster exists, a faithful SVG redraw must be approved by the client before use.

## 2. Tokens (starting values — sample exact values from the vector logo/print file and adjust in Phase 1)
```css
/* resources/css/tokens.css — values are a starting point, finalize in Phase 1 */
--navy-950: #0d1530;  --navy-900: #141d3d;  --navy-800: #1b2650;  --navy-600: #2c3b78;
--wine-950: #3a0a1f;  --wine-900: #520e2c;  --wine-800: #6a1238;  --wine-600: #8c1d4a;
--gold-500: #c9a26b;  --gold-400: #d8b98a;  --gold-600: #a97f4e;  --gold-gradient: linear-gradient(120deg,#a97f4e,#e2c495 45%,#b88c58);
--ivory-50: #f8f4ee;  --ink-900: #111318;  --stone-400: #9a958e;

/* semantic */
--accent: var(--gold-500);
[data-gender="men"]    { --g-bg: var(--navy-900); --g-tint: color-mix(in oklch, var(--navy-600) 12%, var(--ivory-50)); --g-line: var(--navy-600); }
[data-gender="women"]  { --g-bg: var(--wine-900); --g-tint: color-mix(in oklch, var(--wine-600) 12%, var(--ivory-50)); --g-line: var(--wine-600); }
[data-gender="unisex"] { --g-bg: var(--ink-900);  --g-tint: color-mix(in oklch, var(--gold-500) 14%, var(--ivory-50)); --g-line: var(--gold-600); }
```
- Gold on navy/wine must pass contrast for text ≥ 4.5:1 at body size; use gold for display text and accents, ivory for body text on dark.
- Two surfaces: **dark editorial** (hero, brand moments, section headers) and **light ivory** (catalog, product grid, checkout — readability first). Do not make the whole shop dark.

## 3. Typography (candidates — choose in Phase 1 by side-by-side test)
- Latin display (echo the geometric wordmark, wide tracking): candidates *Josefin Sans*, *Tenor Sans*, *Montserrat Alternates*, *Syncopate* (headings only).
- Latin body: *Inter* / *Manrope*.
- Arabic display: *Alexandria*, *Reem Kufi*, *El Messiri* — geometric Kufi-leaning to match the line-drawn mark.
- Arabic body: *IBM Plex Sans Arabic* / *Readex Pro* / *Noto Kufi Arabic*.
- Self-host (fontsource), subset, `font-display: swap`, preload the 2 critical files only. Arabic and Latin pairs must have matching visual weight and x-height in mixed lines (brand names are Latin inside Arabic text).

## 4. Gender color coding (spec requirement)
- Applied to: category tiles, product cards (tinted backdrop behind the bottle, thin colored rule, small gender chip), search results, product page accents, section headers.
- **Never** recolor or overlay product photos. Tint the backdrop/frame instead.
- Also communicate with a text chip ("رجالي / Men") — color is never the only signal (accessibility).

## 5. Product imagery (biggest risk for a premium look)
Multi-brand photos arrive with different backgrounds and lighting. Rules:
- Request from client: transparent PNG or bottles on a plain white/light background, min 1600px, 4:5 or square.
- Admin upload: auto-generate AVIF/WebP at 320/640/960/1440. Optional background-removal is **out of scope** unless approved.
- Card layout puts the bottle on the gender-tinted backdrop with a soft floor shadow so inconsistent sources look uniform.

## 6. Motion principles
- Purpose: guide attention, give feedback, signal luxury through **restraint**. Durations 200–700ms, easing `cubic-bezier(.2,.7,.1,1)`; no bounce, no spin, no parallax overload.
- Signature moments (max 4 on the whole site):
  1. **Monogram line-draw** — the two "A" strokes draw in gold on first visit (≤1.2s, skipped on repeat visits and reduced motion).
  2. **Box unfold** — hero/section panels open like the packaging flaps (clip-path/transform), used once on home.
  3. **Foil sheen** — a single diagonal light sweep across gold elements/cards on hover (follows the pinstripe angle).
  4. **Add-to-cart flight** — small bottle thumbnail moves to the cart icon, cart count ticks.
- Library: Motion for components/layout/presence; GSAP + ScrollTrigger only for the home scroll story if Motion can't do it cleanly.
- `prefers-reduced-motion`: all of the above become instant fades or nothing. Test it.
- Performance: animate only `transform`, `opacity`, `clip-path`. No layout thrash. INP < 200ms.

## 7. 3D (homepage hero only, optional, after design approval)
- Concept: the AMORIS monogram as a **gold/glass prism object** (extruded line-art "A"s inside a thin frame) slowly rotating, catching light, reacting gently to pointer/scroll. Not a specific brand's bottle — AMORIS is a multi-brand retailer; the 3D object represents AMORIS itself.
- Build with R3F + drei (`MeshTransmissionMaterial` or `MeshPhysicalMaterial` with env map), geometry generated from the monogram SVG (`SVGLoader` + `ExtrudeGeometry`) — no heavy GLB.
- Budget: ≤ 250KB gz for the 3D chunk, loaded after LCP via dynamic import, only when `matchMedia('(min-width: 768px)')`, WebGL2 available, `hardwareConcurrency >= 4`, not reduced-motion, not Save-Data. Otherwise a pre-rendered static image (exported from the same scene) is shown.
- `frameloop="demand"` when idle, pause when off-screen (IntersectionObserver), DPR capped at 1.5.
- LCP element is the text/heading or the static image — **never** the canvas.

## 8. Layout and components
- Grid: 4/8/12 columns, generous whitespace, editorial asymmetry on home only; catalog stays strict and scannable.
- Header: logo, categories (رجالي / نسائي / للجنسين + extras), search (command-style overlay), language switch, account, wishlist, cart with count. Sticky, compacts on scroll.
- Product card: image on tinted backdrop in thin frame, brand (small caps), name, size range, price (with struck original if discounted), gender chip, availability, quick wishlist. Whole card is one link; buttons are separate focusable targets.
- shadcn/ui is the base for forms, dialogs, sheets, dropdowns — restyled with tokens. Do not ship default shadcn look.
- RTL first: design in Arabic, verify English. Mirror layout, not numbers or the logo. Numbers use Latin digits (decide in Phase 1 with client).

## 9. Phase 1 deliverables (design gate)
1. `/design-lab` route (dev only) with: tokens page, typography specimen (AR + EN), monogram animation, 2–3 **home hero directions**, product card variants (men/women/unisex, discounted, out of stock), product page header.
2. Playwright screenshots: 390×844 and 1440×900, AR and EN, light content — saved in `docs/design/screens/`.
3. Client picks a direction → tokens frozen → `DESIGN.md` updated with final values. No storefront page is built before this approval.
