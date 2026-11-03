# Phase 8 — Motion system and 3D hero

Read CLAUDE.md, docs/DESIGN.md §6–7 (all rules are binding), docs/PLAN.md P8. Load the frontend-design skill if available.

Task: Phase P8 only. Plan first, wait for approval. Measure before you start: record current LCP, CLS, INP and JS bundle sizes for home and product pages (Lighthouse mobile + `vite build` report) in PROGRESS.md as the baseline.

Motion:
- One motion module: shared easings/durations/variants and a `useMotionSafe()` hook. Remove any ad-hoc animations from earlier phases into it.
- Implement exactly the 4 signature moments in DESIGN.md §6 and nothing more. Monogram line-draw runs once per session.
- Small interaction polish: hover/focus on cards and buttons, page transitions between Inertia visits (subtle), skeletons for deferred props.

3D hero:
- Build the monogram object from the logo SVG (SVGLoader → ExtrudeGeometry), gold + glass materials, soft environment lighting, slow idle rotation, gentle pointer/scroll response.
- Capability gate per DESIGN.md §7; otherwise the static image (render it from the same scene and save it as an optimized asset).
- Dynamic import after LCP, client-only, excluded from the SSR bundle, `frameloop="demand"` when idle, paused off-screen, DPR ≤ 1.5, disposes on unmount.

Verify and report against the baseline: LCP within +10%, CLS < 0.05, 3D chunk ≤ 250KB gz, no SSR import of three. Playwright: with `reducedMotion: 'reduce'` no animations run and the static hero shows; on a mobile viewport the canvas is never mounted. Record a short GIF/screenshots for my review. Update PROGRESS.md, commit.
