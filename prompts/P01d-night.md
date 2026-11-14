<!--
MODEL: fable (or opus)   EFFORT: xhigh (ultrathink at the storyboard step)
MODE:   Autonomy mode (CLAUDE.md); stop at the ★ gate
SKILLS: amoris-ui, frontend-design, gsap-core, gsap-timeline, gsap-scrolltrigger, gsap-react, gsap-performance, motion · AGENTS: creative-director, design-critic · MCP: Chrome DevTools, Playwright
BRANCH: phase/01d-night (from phase/01c-signature; P01c stays unmerged)
-->

# P01d — "AMORIS Night": cinematic WebGL experience ★

New phase P01d — "AMORIS Night": cinematic WebGL experience. Autonomy mode applies. ultrathink for the storyboard step.

VERDICT ON P01c: technically clean, creatively ordinary. Causes (fix all): (1) DESIGN.md §6/§10 "restraint, max 4 moments, 200–700ms, no parallax" capped ambition; (2) design-critic only checks defects, not wow; (3) videos rendered with software WebGL (SwiftShader) + light glass tier, so glass looked flat; (4) no drei — we lost MeshTransmissionMaterial, Caustics, Lightformer studio lighting.

0. SETUP
 - git checkout phase/01c-signature && git checkout -b phase/01d-night (P01c stays unmerged; reuse its bottle measurements, logo, tokens, tiers, settings toggles).
 - Save this message as prompts/P01d-night.md; add P01d (★) to PLAN.md after P01c.
 - Rewrite DESIGN.md §6 and §10 as "Cinematic rules": rich choreography allowed and expected; keep every §3 anti-AI-look ban; keep performance via tiers, not via timidity. Log the change.
 - Install (pin exact versions, log): @react-three/drei, @react-three/postprocessing, postprocessing, lenis, detect-gpu, three-custom-shader-material (only if needed). GSAP skills + Motion skill already installed — load them, plus amoris-ui and frontend-design.
 - Shaders live in .glsl files (vite raw import). Colors enter shaders as uniforms read from tokens — never hex in TS (design-guard).
 - Create agent .claude/agents/creative-director.md (model: fable or opus, effort: high, read-only): scores 1–10 on choreography & timing, light & materials, camera, typography-in-motion, brand uniqueness (could only be AMORIS), Arabic-first craft, performance feel. Gate = every score ≥ 8 and must name the 3 weakest moments with concrete fixes. design-critic still runs for defects.

1. REFERENCE TEARDOWN (≤ 1 page, docs/design/REFERENCES.md): research 6–8 Awwwards-level luxury/fragrance/WebGL sites (SOTD/Developer award). For each: the technique worth learning, how it's built, what we must NOT copy. Extract principles, never copy layouts.

2. STORYBOARD before code (docs/design/STORYBOARD.md): shot list with timing (ms), easing, camera position/target per shot, lighting, what DOM text does, reduced-motion and mid/low tier versions. Scenes:
 S0 Preloader: foil light filaments (GPU particles sampled from our monogram SVG path, bloom) draw the monogram in a navy void; tied to real asset loading.
 S1 Unboxing: 3D AMORIS box (pinstripe normal/roughness texture, foil-stamped lid, real 13:3:13 proportions) — lid hinges on the spine, volumetric light spills out, both bottles rise, camera dollies in; Arabic headline reveals word-by-word with mask (never split Arabic letters; Latin may split chars); variable-font weight settles.
 S2 Two Worlds: one canvas, split by a liquid seam shader — left navy night, right wine dusk, each with its own Lightformer environment. Pointer pushes the seam; the nearer bottle turns to camera, liquid inside wobbles (tilt/velocity-driven wobble shader), colored caustics on a reflective floor. Click/Enter: seam sweeps full screen as an ombré "pour" → transition into that collection.
 S3 Scroll story: Lenis smooth scroll synced to GSAP ticker; ScrollTrigger scrubs a camera spline; the bottle travels with the reader. Notes section: glass goes clear, top/heart/base notes rise as labelled particle clouds (Arabic labels as DOM, anchored to 3D positions).
 S4 AMORIS Collection: bottles on reflective plinths, slow orbit, foil spotlight on hover.
 Cursor = light source moving the glass highlight. Page transitions = ombré pour shader.
 Run creative-director on the storyboard; revise until ≥ 8 everywhere BEFORE building.

3. BUILD in /design-lab/night (AR + EN, desktop + mobile)
 - Glass: drei MeshTransmissionMaterial (thickness, ior ~1.5, chromaticAberration, anisotropy, distortion, samples by tier), backside pass, inner liquid as a separate mesh with ombré gradient + wobble; dip tube; gold collar (metalness 1, low roughness, Lightformer reflections); caps (matte black / wood grain from a generated texture).
 - Lighting: custom Lightformer studio (no heavy HDR files), soft shadows/AccumulativeShadows or baked contact shadow.
 - Post: Bloom (selective), subtle DOF on S1/S4, film grain, vignette — all tier-gated.
 - Tiers via detect-gpu: HIGH full; MID (good phones/iGPU) no transmission (fake refraction via env map), half-res post, fewer particles; LOW = poster stills + CSS ombré + DOM motion. All respect prefers-reduced-motion and the experience settings (dev toggle panel stays).
 - LCP = SSR poster AVIF rendered from the same scene; canvas cross-fades in after load. 3D/post/particles code-split, never in SSR bundle.

4. BUDGETS: LCP no worse than P01c, CLS < 0.05, INP < 200ms; HIGH ≥ 60fps desktop; MID ≥ 45fps on a mid phone profile; no long task > 50ms during interaction; 3D+post chunk ≤ 450KB gz, loaded after LCP. Prove with Chrome DevTools traces on REAL GPU.

5. REAL-GPU EVIDENCE (critical): headed Chrome with hardware acceleration on the host (verify chrome://gpu shows hardware WebGL2 — report it). Record 60fps with ffmpeg screen capture of the headed window if available, else Playwright recordVideo at 1440×900. Never judge visuals from SwiftShader.
 - Let me watch live: tell me the lab URL at start; keep docs/design/progress/index.html updated after each milestone (S0…S4, mobile, tiers) with screenshots and one line per milestone. Don't wait for me.
 - Final videos → docs/design/videos/p01d/: desktop AR + EN full journey, mobile MID tier, LOW tier, reduced motion. Plus frame strips every 100ms for the 3 key moments (unboxing, seam interaction, pour transition) so reviewers can judge timing.

6. REVIEW LOOP: creative-director (frame strips + videos' key frames + storyboard timings) and design-critic, max 3 rounds, until all scores ≥ 8 and no defects.

7. STOP at ★ gate: video paths, scores per round, budget table per tier, chrome://gpu summary, decisions made alone, what you'd do with one more round. Don't merge.
