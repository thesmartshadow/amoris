# P01d — "AMORIS Night" storyboard (v2)

v2 = v1 + creative-director round 1 (REVISE: 7/6/6/7/7/8/6). Changes are marked ◆.

One film, one canvas, one camera. The DOM is real, selectable text over a fixed WebGL layer. Every scene hands the next one a shared object:
**monogram drawn by light (S0) → foil stamp on the box spine (S1) → the lid flaps' front edges = the seam's foil lines (S2) → the chosen bottle carries the reader (S3) → the notes settle into the double-Λ (S3) → the box's 13 : 3 : 13 becomes the plinths (S4).** Pages change by the ombré **pour**.

Conventions
- Units = bottle body widths (W = 1; bottle 2.62 tall incl. cap, DESIGN §1b). Bottle origin = centre of its base. World origin = floor under the spine, +x = screen right, +y up, +z toward the viewer. fov is vertical. Visible height = 2·d·tan(fov/2) (checked for every framing below).
- **RTL:** the start side is the men's world. AR: men = right (+x), women = left (−x); EN negates x. Only *which world sits where* mirrors — textures, the monogram, Latin print, the 27° pinstripe and numbers never mirror. ◆ Every light sweep travels **from the start side to the end side** (reading direction) along the 27° stripe.
- Easing = GSAP names: `p2/p3.in|out|inOut` (power2/3), `expo.inOut`. Never back/elastic/bounce (§3). DOM micro-moves: `--ease-out`.
- ◆ Box (packaging 65 · 15 · 65 × 110 mm → 13 : 3 : 13 × 22): flaps 1.90 × 3.22, spine 0.44 × 3.22, **depth 1.0** (fits the 0.89 cap of a bottle lying down). The box is **recessed: its rim is the floor**, centre (0, −0.5, −1.2). Lid = navy flap (men) | ink spine (foil fold lines, tuck-slot dieline marks, foil-stamped monogram) | wine flap (women).
- ◆ **Glass and ombré:** the ombré is a coating, rigid in bottle space (a 0.005 inner shell with the measured stops, §1b) — never a liquid that is dark on top. The perfume is a separate, nearly clear mesh filled to 0.9 of the cavity; only its **meniscus** wobbles.
- Colours are token uniforms; tone mapping is Khronos **Neutral** (keeps the field tokens exact below ~0.76, compresses highlights).
- Digits (`٥٠` / `50`) always come from the `display.arabic_digits` setting through `formatNumber`.

## S0 — Preloader: the monogram drawn by light (first visit per session)
| Shot | t (ms) | Camera | Light / FX | DOM |
|---|---|---|---|---|
| 0.0 First paint (SSR) | 0 | — | Navy-950 void; the monogram as a 1 px ivory hairline at 6 % (guide), height `min(28vh, 40vw)` | Cover `aria-hidden`; «تخطَّ المقدمة» / "Skip intro" (visible on focus); poster + hero text painted underneath (LCP) |
| 0.1 Filaments | hydration → done | 2D (tiny raw-WebGL2 chunk, no three) | 2 400 additive sprites (MID 900) sampled along the monogram path. Lit when `s < P`: a head (foil-300 core 3 px + halo 18 px at 12 %) runs ahead, tail cools to foil-500 → foil-shadow over 0.08 of the path. Overlapping halos = bloom without a post pass | — |
| Progress `P` | | | `P` follows real progress `R` (3D chunk 0.45, textures + environments 0.20, `compileAsync` 0.25, fonts 0.10), τ = 160 ms, **minimum draw 1 100 ms**. If `R` stalls the head holds still | |
| 0.2 Stamp | P = 1 → +450 | | scatter 0.02 → 0, halo 18 → 6 px over 300 ms `p3.out`; 150 ms hold | — |
| ◆ Hand-off | +450 → +900 | 3D camera top-down over the stamp, distance set so the stamp's projected height = the 2D monogram | The 3D canvas is already at opacity 1 **underneath** (no double fade = no brightness dip); the key strip is parked over the stamp from −300 ms so the stamp matches the 2D foil-500 within 10 %. The 2D canvas fades out 450 ms `p2.inOut` | — |
Failsafe 6 s → poster. Skip / any input → `P` jumps to `R`; if 3D is not ready, go to the poster. Repeat visit in the session: no S0; S1 starts at shot 1.2 and runs 2.4 s. **MID:** 900 particles, core only. **LOW:** SVG `stroke-dashoffset` draw tied to fonts + poster decode (min 900 ms), 300 ms fade. **Reduced:** no cover.

## S1 — Unboxing (4 400 ms; any input → end state in 400 ms)
| Shot | t (ms) | Camera pos → target · fov | Light | Objects | DOM |
|---|---|---|---|---|---|
| 1.1 Crane off the stamp | 0 – 1 400 | (0, 2.47, −1.19) [top-down over the stamp] → arc via (0, 3.2, 3.0) → ◆ **(0, 3.6, 9.4) → (0, 0.3, 0)**, fov 26 · `p3.inOut` | Key strip (ivory-50, 4 × 0.25, int. 2) crosses the lid **start → end** along 27°, 200 → 1 200 ms `p2.inOut`: the pinstripe normal/roughness map lights line by line; the stamp (metal, foil-500, roughness 0.22) flares once. Rim foil-shadow 0.6 | Box closed, flush with the floor | — |
| 1.2 Hinge | 1 000 – 2 200 | holds | ◆ The spill has a source: one ivory-100 RectAreaLight per compartment facing up, intensity 0 → 3 following the flap angle (0° → 60°) = light bouncing off the ivory lid lining; the light shafts are the key strip's beam entering the opening, max 0.35 | Flaps hinge **on the spine edges**, ◆ stop at **90°** (vertical, edge-on to the camera): men first `p3.inOut` 1 200 ms, women +120 ms | ◆ 1 600 (flaps pass 25°): headline reveal starts |
| 1.3 Rise | 2 200 – 3 750 | holds, ◆ dolly starts 3 000 | Each world's environment fades in on its bottle (S2 studios) | ◆ **No levitation:** each bottle lies in a cradle insert (ink card, foil edge); the insert **hinges the bottle upright about its base edge**, x-rot −90° → 0, 1 400 ms `p3.inOut`, men at 2 200, women at 2 350; the base lands at y 0. The perfume's meniscus sloshes and settles (wobble, S2) | ◆ 2 800: both CTAs + label |
| 1.4 Dolly in | 3 000 – 4 400 | (0, 3.6, 9.4) → ◆ **desktop rest (0, 1.45, 7.4) → (0, 1.3, 0)**, fov 26 · `expo.inOut` 1 400 ms | DOF (HIGH) focus pulls lid → bottles 3 000 – 3 800 | ◆ **Flap → seam:** 3 800 – 4 100 the flaps' inner faces fade; the seam's two foil lines are drawn at the **projected x of the flaps' vertical front edges** and grow to full height 300 ms `p3.out`; then the flap meshes hide. The spine band width = that projection | — |

◆ **Headline, split per world, the comma on the seam:** men's column «عطور رجالية بلون الليل،» · women's column «ونسائية بلون العنّاب» — EN "Men's perfume in night navy." · "Women's, in wine." Label (Latin, both): `AMORIS · EAU DE PARFUM · 50 ML`.
Arabic reveals **per word** (letters never split): each word is an inline-block with its width locked to the final weight (zero layout shift). ◆ Mask `clip-path: inset(-0.4em -0.1em 100% -0.1em) → inset(-0.4em -0.1em -0.45em -0.1em)` (shadda and dots never shaved), then the clip is removed; y 0.35em → 0, 700 ms `p3.out`, stagger 110 ms in reading order. Weight `wght` 300 → 560 over 600 ms `p2.out` (◆ the one paint-cost DOM tween, headline only, width-locked — DESIGN §10.8 exception). EN per word; the Latin label per character (18 ms). Text is SSR-painted; the pre-paint script hides it only when the film will play, ◆ and the CSS failsafe is cancelled the moment the film starts (re-armed if it stalls).
**MID:** no DOF, a static additive card instead of shaft geometry. **LOW:** poster + the word reveal. **Reduced:** poster + text in its final state.

## S2 — Two Worlds (interactive rest)
◆ Framing: **desktop** camera (0, 1.45, 7.4) → (0, 1.3, 0), fov 26 → visible y −0.41 … 3.01 (bottle 77 % of the height); bottles at x ±0.80, men rotY −18°, women +18° (turned in toward the seam); headline in each world's outer column (outer edge → bottle). **Phone 390 × 844:** (0, 1.2, 11.0) → (0, 1.0, 0), fov 32 → visible ±1.46 × 6.3; bottles at ±0.80 (≈ 42 % of the height — the 0.44 seam gap forbids bigger); text in the bottom 34 %.
- **One canvas, two worlds.** Background shader split at the seam: start side **navy night** (navy-950 top → navy-900 at the horizon, a cool navy-600 horizon line at 12 %), end side **wine dusk** (wine-950 → wine-900, a low foil-shadow band at 10 %). ◆ Behind each bottle a **lit seamless backdrop** (a soft elliptical pool of gender-600 at 42 %, following the bottle's projected centre) — the studio paper that makes the clear base and the ombré read. Each bottle has its **own Lightformer studio** (cube map captured once): men = cool ivory strip key at 45°, foil-shadow rim, navy-600 fill from below, ivory ring; women = warm foil-300 key at 35°, ivory card fill, wine-600 fill from below.
- **The seam** = the spine: ink band between two 1 px foil lines, width from the S1 projection (desktop ≈ `clamp(40px, 7.5vw, 112px)`), **still at rest**. Pointer x moves its base (pointed-at world opens toward 62 %, τ 160 ms); pointer velocity adds a gaussian bulge at the pointer's height (σ 0.18 H, ≤ 0.05 W, τ 120 ms) — viscous, no oscillation.
- **Nearer bottle turns to camera:** rotY → 0°, z +0.35 (exponential, τ 180 ms ≈ 700 ms to rest); the other rotY → ±28°, z −0.25, its key −20 % (text never dims). ◆ **Wobble** (meniscus only): damped oscillator ω 9 rad/s, **ζ 0.6**, max tilt 6°, driven by angular velocity and sideways acceleration → overshoot ≤ 10 %, at rest in ~0.75 s.
- **Floor:** HIGH = drei `MeshReflectorMaterial` ◆ at 512, blur 400 × 120, fading to the backdrop by an alpha map (no horizon seam); caustics under each bottle tinted gender-600, recomputed only while a bottle moves. MID = env-lit floor, caustics baked once.
- **Cursor = light:** ◆ a RectAreaLight (ivory-50, 0.9 × 3.2, int. 2.4) on the plane z 3.2, following the pointer (τ 120 ms, ±1.6 × ±1.0), aimed at the bottles — a soft strip highlight that slides across the glass and the collar (a point light made hot pinpoints that bloomed into sparkle — rejected). Keyboard focus parks it over the focused world.
- **DOM:** each world: headline (top of the outer column), CTA at the bottom of the outer column — «تسوّق الرجالي» / «تسوّق النسائي» ("Shop men's" / "Shop women's"), foil border. Focus = hover. Touch: first tap opens a world, the CTA pours.
- ◆ **Performance:** one shared transmission buffer for both bottles; the backside pass only on the focused bottle; samples 10 → 6 while anything moves fast.
- ◆ **MID:** env-refraction glass, same choreography. **LOW:** poster; hover/focus cross-fades (180 ms opacity) to a pre-rendered "world open" still per side; CTAs work. **Reduced:** no canvas (poster), hover/focus swaps the "world open" stills with a 180 ms opacity change, no Lenis, no masks.

### S2.P — The pour (click / Enter on a world) ◆ rewritten
| t (ms) | What |
|---|---|
| 0 | Inertia visit to `/design-lab/night/collection/{men|women}` starts immediately (prefetched on hover/focus); persistent canvas |
| 0 – 650 | The seam sweeps to the far edge `expo.inOut` (bulge ≤ 0.04): the chosen world floods sideways; its bottle steps to centre (x → 0, `p3.inOut`), the other is pushed out of frame |
| 250 – 650 | Scene exposure 1.0 → 0.55 (the world darkens so the pour reads) |
| 450 – 1 250 | **Ombré front falls** from the top `p2.inOut`: above it gender-950 → gender-900; its lip is a 1.5 px **foil-500 line at 70 %** (the seam's foil edge, turned horizontal) |
| max(1 250, props + 1 frame) → +800 | The clear end of the ombré rises `p3.out`: the lower part turns clear onto the collection's paper while the top stays field — the pour **becomes the collection's ombré header** (62 / 73 / 86 %). Camera settles on the collection shot (bottle at the end side of the header, rotY 12°) |
Focus moves to the collection `<h1>`. Back pours navy-950. ◆ **Shop navigation** (cards, product pages) uses a 700 ms pour (front 450 ms `p2.in`, clear rise 250 ms); the full pour only from S2 and collection openers. **MID:** half-res. **LOW:** DOM overlay with `--ombre-<gender>`: `clip-path` top 0 → 100 % (450 ms `p2.in`), clear stop rises 250 ms. **Reduced:** 180 ms cross-fade.

## S3 — Scroll story (≈ 320 vh, canvas fixed, nothing pinned)
Lenis smooths native scroll (`lerp 0.1`, wheel only, native touch), driven by `gsap.ticker` (`lagSmoothing(0)`), `lenis.on('scroll', ScrollTrigger.update)`; keyboard, find-in-page, anchors, scrollbar stay native. ◆ Not instantiated under reduced motion or LOW. One timeline, `scrub 0.8`, camera on a `CatmullRomCurve3` (arc-length), rhythm **move 40 % – hold 35 % – hand-off 25 %**. The story bottle = the last focused world (default men); the other slides back into the dark.
| Chapter | Scroll | Camera pos → target · fov 26 | Bottle / light | DOM |
|---|---|---|---|---|
| ◆ A «الكتف» / "The shoulder" | 0 – 25 % | rest → **(1.4, 2.3, 2.2) → (0, 2.1, 0)** | Close ¾ on collar and cap: one strip sweep (start → end, 27°, 900 ms `p2.inOut`) on hold, the gold collar flares (specular, no emissive) | «طوق ذهبي وغطاء مربّع.» + men: «خشب داكن» / women: «أسود مطفأ» — end side |
| ◆ A′ «القاعدة» / "The base" | 25 – 45 % | → **(−1.6, 0.5, 1.9) → (0, 0.4, 0)** | Low pass through the thick clear base; the floor caustics fill the frame edge; hold 35 % | «قاعدة زجاج سميكة، ولون يتدرّج من الأعلى حتى يصفو.» + `·٥٠ مل · ماء العطر·` (digits from the setting) — start side |
| ◆ B «النفحات» / "The notes" | 45 – 80 % | → **(0, 2.5, 7.2) → (0, 2.45, 0)** (visible y 0.79 – 4.11) | The **coating fades** (ombré 1 → 0, top → bottom). Notes rise from the collar as three particle groups (600 each, MID 150) on precomputed curved paths (scroll-scrubbed, reversible) and **come to rest as the double-Λ monogram** — the monogram already is a note pyramid: **base** = the feet (y 2.85, foil-600), **heart** = the legs (y 3.35, gender-600 lifted), **top** = the apex (y 3.85, foil-300), with its hairline frame. S0 drew it with light; S3 builds it from scent | Three DOM labels anchored to the projected points of feet / legs / apex with foil leader hairlines (dieline idiom): «العليا · …», «القلب · …», «القاعدة · …» — notes are **lab placeholders** (house-fixtures, PROGRESS open item). The labels are a real `<dl>` in reading order |
| B → S4 | 80 – 100 % | → **(0, 3.4, 8.5) → (0, 1.2, −2.0)** | Coating refills top → bottom; the monogram dissolves back into the collar; crane up reveals the plinths | — |
**MID:** same, ¼ particles, no caustic updates. **LOW / reduced:** no fixed canvas — each chapter's AVIF still (same camera keys) in normal flow beside its text; notes as the `<dl>`.

## S4 — AMORIS Collection (≈ 150 vh)
- The display **is the box layout**: men plinth (1.90) | spine plinth (0.44, ink, foil fold lines, stamped monogram) | women plinth (1.90). Plinth tops: card material with the pinstripe normal map, foil top edge as metal (◆ roughness 0.18, **no emissive**), reflective top (HIGH reflector 512; MID env reflection).
- Orbit is **scroll-driven, never idle**: azimuth −20° → +20° around (0, 1.2, −2.0) across the section, radius 8.5 → 7.2, `scrub 0.8`; pointer adds ±4° (τ 200 ms). Scroll stops → camera stops.
- **Foil spotlight on hover/focus:** SpotLight (foil-300, angle 0.32, penumbra 0.8, 0 → 40 over 450 ms `p2.out`) from (x, 4.5, 0.5) onto that plinth; ◆ the foil edge blooms only by its **specular peak** (> 1.0); the other plinth −25 %; DOF (HIGH) on the hovered bottle. Leave: 600 ms `p2.inOut`.
- DOM: two product cards (name, ·EDP·, 50 ml, price, add to cart) under their plinths; click → product via the 700 ms pour.
**MID:** no DOF. **LOW / reduced:** plinth still + cards.

## Global
- `frameloop="demand"`: shots, scrub, damped input or a settling meniscus keep it running; at rest it renders nothing.
- **Tiers** (detect-gpu, self-hosted benchmarks; `?tier=`): HIGH = desktop tier 3 → transmission (samples 10, buffer 1024 shared, backside on the focused bottle, thickness 0.35, ior 1.5, chromaticAberration 0.04, anisotropicBlur 0.1, distortion 0.08, temporalDistortion 0), bloom (threshold 1.0, mipmap, 0.45), DOF S1/S4, grain, vignette; DPR ≤ 1.75. MID = desktop tier 2 / mobile tier ≥ 2 → env-refraction glass, half-res bloom + vignette, ¼ particles, DPR ≤ 1.5. LOW = tier ≤ 1, no WebGL2, Save-Data. Runtime guard: 60 frames > 22 ms on HIGH → MID; > 28 ms on MID → LOW (cross-fade to the poster). Context loss → LOW.
- **LCP:** SSR `<img>` AVIF of the S2 rest frame (per locale × breakpoint), rendered from this scene; the canvas cross-fades in (600 ms) once its first frame is drawn.
- **Accessibility:** canvas `aria-hidden`; every word, label and CTA is DOM; skip intro; foil focus frame; the pour moves focus to the new `<h1>`; keyboard reaches everything; nothing blocks scroll.
