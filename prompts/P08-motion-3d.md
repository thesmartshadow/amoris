<!--
MODEL: fable (or opus)   EFFORT: xhigh
START:  /model fable   (or /model opus)   then   /effort xhigh
MODE:   Plan mode first
SKILLS: amoris-ui, frontend-design · AGENT: design-critic · MCP: Chrome DevTools, Playwright · OPTIONAL: Context7 for R3F/drei/Motion docs
BRANCH: phase/08-motion
-->

# P08 — Motion system and 3D monogram hero

Read `CLAUDE.md`, `docs/DESIGN.md` §6, §10, §11 (binding), `docs/DOMAIN.md` §9 (experience settings), `docs/PLAN.md` P08, the P04 performance baseline in `docs/PROGRESS.md`. Load `amoris-ui`. Check current APIs of Motion, React Three Fiber, drei and Three.js from their docs before coding.

## Step 1 — Measure and plan
Re-run the baseline (Chrome DevTools MCP trace, mobile throttling) for home and product: LCP, CLS, INP, JS per route. Then plan: motion module (tokens → easings/durations/variants, `useMotionSafe`), where each of the four signature moments lives, the 3D architecture (component boundaries, dynamic import point, capability gate, fallback image pipeline, disposal), and the budget check. Wait for approval.

## Step 2 — Motion
- One module: easings/durations from tokens, shared variants, `useMotionSafe()` (OS setting + `experience.motion_level`). Move every ad-hoc animation from earlier phases into it.
- Exactly four signature moments (DESIGN.md §10). Monogram line-draw once per session and only if `experience.enable_intro_animation`.
- Small polish only: card hover (foil sheen + image 1.03), focus, drawer/sheet, subtle Inertia page transitions, skeletons for deferred props. No new decorative effects.

## Step 3 — 3D hero
- Geometry from the monogram SVG (`SVGLoader` → shapes → `ExtrudeGeometry`, bevel subtle), foil metal material + thin glass frame, environment lighting tuned to the navy field, slow idle rotation, gentle pointer/scroll response with damping.
- Capability gate (DESIGN.md §11) + `experience.enable_3d_hero`; otherwise a static render of the same scene (export it once, optimize to AVIF/WebP, used as fallback and poster).
- Dynamic import after LCP (idle callback), client-only, never imported by SSR code; `frameloop="demand"` when idle; IntersectionObserver pause; DPR ≤ 1.5; dispose geometries/materials/textures on unmount; WebGL context-loss handling.

## Verify against the baseline
LCP within +10%, CLS < 0.05, INP < 200ms, 3D chunk ≤ 250KB gz, SSR bundle free of `three` (prove with a bundle grep). Playwright: `reducedMotion: 'reduce'` → no animation runs and static hero shows; 390px viewport → canvas never mounted; settings toggles off → no canvas/no intro. Screenshots + a short screen recording for my review. `design-critic` pass. PROGRESS.md, commit.
