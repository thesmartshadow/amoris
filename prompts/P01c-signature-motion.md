<!--
MODEL: fable (or opus)   EFFORT: xhigh
MODE:   Autonomy mode (CLAUDE.md); stop at the ★ gate
SKILLS: amoris-ui, frontend-design, gsap-react, gsap-scrolltrigger, gsap-performance, motion · AGENT: design-critic · MCP: Chrome DevTools, Playwright
BRANCH: phase/01c-signature
-->

# P01c — Signature experience (motion + 3D) ★

New phase P01c — Signature experience (motion + 3D). Autonomy mode applies (CLAUDE.md).

WHY: P01b is static and reads ordinary. Also NEW REFERENCE: AMORIS has its own product line. Photos of the real bottles are in ~/Downloads (amoris-bottle-women.jpg, amoris-bottle-men.jpg) — copy them to docs/brand/bottles/. They change the design:
 - Rectangular glass flacon, softly rounded edges, thick clear base, visible dip tube, gold cylindrical collar, square cap (women: matte black; men: charcoal with wood grain). Print: monogram + AMORIS + ·FRAGRANCE· + "EAU DE PARFUM 50 ml 1.7 FL.OZ.". Women print = gold; men print looks white/silver (confirm → add to LOGO-QUESTIONS.md, match photos for now).
 - SIGNATURE: ombré glass — saturated color at the top fading to clear at the bottom (wine for women, navy for men). This becomes the core visual motif of the UI, stronger than the pinstripe.
 - Spec impact (record only, implement in P02): the store sells AMORIS house line + other brands → brands.is_house flag + "AMORIS Collection" home section. Add as an open client question in PROGRESS.md.

0. SETUP (do it yourself; if an installer is interactive, tell me exactly what to type):
 - git checkout main && git checkout -b phase/01c-signature
 - Install official skills: GSAP (npx skills add https://github.com/greensock/gsap-skills; read each SKILL.md before enabling) and Motion AI Kit free tier (npx motion-ai, project scope, Claude Code, no --plus). R3F/drei/three: official docs (Context7 if available). Log versions.
 - Save this message as prompts/P01c-signature-motion.md; add P01c (★ gate) to PLAN.md between P01b and P02; change P08 to "integrate + harden P01c". Update DESIGN.md: add the ombré motif + bottle spec; the 3D object is now the real AMORIS bottle (replaces abstract monogram object).
 - Load skills: amoris-ui, frontend-design, gsap-react, gsap-scrolltrigger, gsap-performance, motion.

1. MEASURE the bottles from the photos with a script (body W:H, corner radius, base thickness, collar and cap proportions, ombré start/end positions and colors per gender, print size/position relative to body). Write the numbers into DESIGN.md. Reverse the P01b "no widening" deviation (the boxes MUST widen); log it.

2. BUILD in /design-lab (AR + EN, desktop + mobile), tokens + useMotionSafe everywhere:
 a) 3D bottles (R3F, procedural, no GLB): RoundedBox body with transmission glass + vertical color attenuation for the ombré, thick base, dip tube, gold metal collar, cap (matte black / wood-grain charcoal), label as decal/texture from our logo SVGs, environment lighting tuned to navy/wine. Quality tiers; desktop only. Render static AVIF stills from the same scene (front, 3/4) for mobile, fallback, and future product cards.
 b) Intro — "the unboxing" (first visit, ≤1.8s, skippable on any input, once per session): navy field → monogram draws in foil (GSAP DrawSVG) → the box opens along the spine → the panels part into the Two Boxes → each bottle rises out of its box.
 c) Two Boxes hero: each panel is an ombré field (deep color top → near-clear bottom). Hover/focus a box → it grows to ~62% (layout animation), its bottle turns to face the viewer and steps forward, a light sweep crosses its glass, the other box and bottle recede. Mobile: build tap-to-expand AND stacked scroll-snap variants with the static stills; pick one with the critic; log why.
 d) Scroll story (ScrollTrigger, no scroll-jacking, no pin > 1 viewport): spine line grows with page progress; section openers draw dieline marks + index; product rows stagger in; one ombré "pour" reveal (color fills a section from top like liquid).
 e) Product card: ombré backdrop by gender, foil sheen at 27°, image lift 1.03, quick-add reveal; add-to-cart flight + cart tick; card → product shared-element transition (View Transitions if Inertia v3 supports it cleanly, else Motion layoutId) — decide, log.
 f) Dev toggle panel: reduced motion, enable_3d_hero, enable_intro_animation, motion_level — all must work live.

3. LET ME WATCH WHILE YOU WORK:
 - Keep the dev stack running; tell me the URL of the lab page once at the start.
 - Create docs/design/progress/index.html (gallery: newest first, timestamp, one-line caption, image). After every milestone (bottle model, intro, hero interaction, scroll story, cards, mobile) save a Playwright screenshot (1440 + 390) into it and print ONE line: "Milestone N ready — refresh progress/index.html". Don't stop or wait for me.

4. BUDGETS (Chrome DevTools traces, mobile 4x CPU throttle): LCP never the canvas, LCP regression ≤10%, CLS < 0.05, INP < 200ms, 60fps hero interaction on desktop, no long tasks > 50ms on mobile, 3D chunk ≤ 300KB gz and absent from the SSR bundle, motion libs code-split. If transmission glass breaks the budget, drop to a cheaper glass material on lower tiers — log it.

5. EVIDENCE + CRITIQUE: Playwright videos (recordVideo) → docs/design/videos/: desktop 1440 AR + EN (intro → hover each box → scroll → card → add to cart → card→product), mobile 390 AR (both variants), reduced-motion run. Key-frame PNGs. design-critic reviews frames + side-by-side with the bottle photos (does the 3D bottle look like the real one? does it feel like unboxing AMORIS? anything generic?). Loop until APPROVE (max 3 rounds).

6. STOP at the ★ gate: video paths, critic report, budget table, measurements, decisions made alone, open client questions. Do not merge before my approval.
