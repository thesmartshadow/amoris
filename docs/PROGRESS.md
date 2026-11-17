# AMORIS — Progress log (maintained by Claude Code)

## Pinned versions (fill in P00)
| Package | Version |
|---|---|
| PHP | 8.5.12 (Docker `php:8.5.12-fpm-trixie`; host CLI 8.4.24 is not used) |
| Laravel | laravel/framework 13.42.0 (React starter kit @ `98d9b821ba`); symfony/* 8.1.11 (P03 step 0) |
| inertiajs/inertia-laravel / @inertiajs/react / @inertiajs/vite | 3.7.0 / 3.11.0 / 3.11.0 |
| React / TypeScript | 19.3.1 (pinned ~19.3: R3F 9.8 needs <19.4) / 5.9.3 |
| Filament / Livewire | 5.11.1 / 4.4.8 |
| Tailwind / shadcn | 4.3.4 / new-york style (components.json) |
| Vite+ (vite-plus, vite alias) / laravel-vite-plugin / Wayfinder vite plugin | 1.4.0 / 3.2.0 / 0.1.11 |
| Playwright (@playwright/test + image) | 1.64.1 (`mcr.microsoft.com/playwright:v1.64.1-noble`) |
| PostgreSQL / Redis | 18.6 / 8.10.3 (Docker images) |
| MCP: shadcn / chrome-devtools-mcp | 4.23.0 (devDependency, runs in app container) / 1.12.0 (host, drives local Chrome) |
| Translatable plugin for Filament | outerweb/filament-translatable-fields 4.1.1 |
| Fortify / Wayfinder / Boost | 1.41.0 / 0.1.23 / 2.10.4 |
| Pest / PHPUnit / Larastan / Pint | 5.3.5 / 13.4.5 / 3.14.0 / 1.32.1 |
| spatie translatable / medialibrary / permission / settings / backup | 6.15.0 / 11.23.11 / 8.3.2 / 3.10.0 / 10.3.3 |
| nginx / Mailpit / Node (image) / Composer | 1.30.6 / 1.33.0 / 24.22.2 / 2.10.3 |
| Motion / GSAP / @gsap/react / three / @react-three/fiber / drei / @types/three | 14.9.0 / 3.15.0 / 2.1.2 / 0.187.0 / 9.8.2 / 10.7.9 / 0.187.0 (installed P01c, exact) |
| postprocessing / @react-three/postprocessing / lenis / detect-gpu | 6.39.6 / 3.2.2 / 1.3.27 / 5.0.70 (installed P01d, exact; drei 10.7.9 already present; three-custom-shader-material not installed — not needed so far) |
| Agent skills (P01c) | greensock/gsap-skills @ `aed9cfd` (8 skills, `skills-lock.json`); Motion AI Kit 14.2.0 content (skill `motion`, agent `motion-reviewer`, MCP `motion` https://mcp.motion.dev) |

## Phase status
| Phase | Status | Branch | Model/effort used | Notes |
|---|---|---|---|---|
| P00 Bootstrap & tooling | ✅ done (CI not run: no remote) | phase/00-bootstrap → main, tag p00-done | Opus 5.5 (session) | All gates green locally; SSR dev+prod; hooks proven (live block); MCP: Boost, shadcn, Chrome DevTools. |
| P01a Brand foundation | ✅ done | phase/01a-brand → main, tag p01a-done | Opus 5.5 | design-critic APPROVE (round 3). Logo = **reconstruction — pending client vector** (LOGO-QUESTIONS.md). Fonts: Alexandria / Readex Pro / Josefin Sans caps / Alexandria tnum prices. |
| P01b Design directions ★ | ✅ approved 2026-11-03 | phase/01b-design → main, tag p01b-done | Opus 5.5 | **The Two Boxes** approved by Ali; tokens + fonts frozen in DESIGN.md §2/§5; rejected directions' code removed (screenshots kept). |
| P01c Signature experience ★ | ✅ approved by the owner 2026-11-15 | phase/01c-signature → main (--no-ff), tag p01d-done | Opus 5.5 | design-critic APPROVE (round 3, after 2 blocker fixes); budgets: LCP regression and mobile long tasks fail (see below); gate doc docs/design/P01C-GATE.md |
| P01d AMORIS Night ★ | ✅ approved by the owner 2026-11-15 (tested on his Android phone over Wi-Fi: smooth). Design FINAL; closing fixes without review rounds (P01D-GATE §Close) | phase/01d-night → main (--no-ff), tag p01d-done | Opus 5.5 | see docs/design/P01D-GATE.md §R4 + §Close |
| P02 Domain & settings | ✅ done 2026-11-15 | phase/02-domain-settings → main (--no-ff), tag p02-done | Opus 5.5 | schema plan approved by Ali; Pest 353 ✓ (3 skipped, pre-existing), PHPStan/Pint/lint/types/build ✓, Playwright smoke 5 ✓; /code-review (high) + security-auditor findings fixed or moved to Later; composer audit needs Ali |
| P03 Admin | ✅ done 2026-11-15 | phase/03-admin → main (--no-ff), tag p03-done | Opus 5.5 | Pest 472 ✓ (3 skipped, pre-existing), PHPStan/Pint/lint/types/build ✓, Playwright smoke 5 ✓ + P03 screens; /code-review (high) 6/8 fixed; security-auditor: no Critical/High, F1–F4 fixed; composer audit clean |
| P04 Store shell | ✅ done 2026-11-16 | phase/04-storefront → main (--no-ff), tag p04-done | Opus 5.5 | Ali's scope: production = approved P01c/P01d night; Pest 501 ✓ (3 skipped, pre-existing), PHPStan/Pint/lint/types/build+SSR ✓, Playwright e2e 14 ✓ (prod build); rtl-a11y-auditor 6 major/14 minor → majors fixed, 12 minors fixed, 2 left to Ali; design-critic 1 major/6 minor → all fixed; /code-review (high) 8/8 fixed; Lighthouse perf 81/84 (needs Ali) |
| P04+ Live tiers | ✅ done 2026-11-16 | phase/04-live-tiers → main (--no-ff), tag p04-live-tiers | Opus 5.5 | owner: "3D first, measure live"; 3 phone runs; final L3 ×3 all scenes ≥ 56 fps, 0 long tasks — accepted; misses → Later (P09) |
| P05 Catalog | 🟡 in progress 2026-11-17 | phase/05-catalog | Opus 5.5 | |
| P06 Accounts | ⬜ | | | |
| P07 Checkout ★ | ⬜ | | | |
| P08 Motion & 3D | ⬜ | | | |
| P09 Hardening | ⬜ | | | |
| P10 Launch | ⬜ | | | |
| ◆ Photo gate | ⬜ open | | | waiting for real product photos (≥12 photos, ≥4 brands): re-run card/hero screenshots, check backdrop/floor shadow, featured-frame crop (object-contain) |

## Performance baseline (from P04)
| Page | LCP | CLS | INP | JS (gz) |
|---|---|---|---|---|
| P01c reference: `/ar/design-lab/direction/two-boxes` (P01b), prod build + SSR, 4× CPU, no network throttle, 2026-11-04 | mobile 390 (DPR 3): **175 ms** · desktop 1440: **191 ms** | 0.00 / 0.0001 | n/a (load trace) | 648 KB transferred uncompressed (nginx has no gzip); long tasks: mobile 80 + 98 ms, desktop 92 + 56 + 91 ms (hydration — pre-existing) |
| **P04 baseline (2026-11-16)** — `tests/visual/p04-perf.spec.ts`: prod build + SSR, same build for all pages (lab built in), median of 9 cold loads, 4× CPU, cache off, no network throttle; P01d night lab = reference | phone 390 DPR 3: P01d night **168–176** · store `/ar` **208–212** · `/en` **192** · desktop 1440: P01d **176** · `/ar` **224** · `/en` **272** (LCP = the SSR spine label / a hero word, never the canvas) | max 0.0000 (phone), 0.0018 (desktop) | phone median 120 / max 200 · desktop max 72 (tap: menu sheet / Tab) | store home initial JS **200 KB gz** (12 chunks, gzip now on); 3D after LCP **402 KB gz** (budget 450; P01d 397.6); SSR bundle has no three/GSAP/ScrollTrigger; long tasks/load median 3, longest 152–185 ms (hydration, as P01d 148–157) |
| P04 Lighthouse mobile 12.8.2 (simulated slow 4G + 4× CPU), `/ar` · `/en` | perf **81 · 84** (FCP 3.0 / 2.7 s simulated; observed FCP = LCP 143 ms) | 0.006 · 0.005 | TBT 30 ms | a11y **100**, best practices **100**, SEO **100** — perf below the PLAN's 90: see Deviations |

## Decisions log
<!-- date — decision — reason — who approved -->
- 2026-11-03 — PHP 8.5 in Docker/CI — 8.4 active support ends 2026-12-31; all extensions available — Ali (P0 plan)
- 2026-11-03 — nginx on host port 8080 — port 80 already in use on the dev host — Ali (P0 plan)
- 2026-11-03 — Translatable plugin: outerweb/filament-translatable-fields — native AR/EN tabs; lara-zeus has open bugs #42/#51/#63 on exactly this workflow; re-verify in P3 — Ali (P0 plan)
- 2026-11-03 — Starter kit auth features: registration + password confirmation (+ reset); 2FA, passkeys, email verification removed — spec: no OTP; D5 — Ali (P0 plan). Superseded: email verification restored, not enforced (correction 3b)
- 2026-11-03 — Boost guidelines in `.claude/laravel-boost.md`, not appended to CLAUDE.md; Boost/MCP commands run via `docker compose exec -T app` — Ali (P0 plan)
- 2026-11-03 — `tests/` not analysed by PHPStan — level 7 reports 41 errors on Pest closures; level not lowered — Claude (record for review)
- 2026-11-03 — Approved by Ali: PHP 8.5, Boost guidelines file + CLAUDE.md import, Oxlint via Vite+ with lint/types aliases, outerweb plugin, no remote/push — Ali
- 2026-11-03 — Tests run on PostgreSQL `amoris_test` (not sqlite); TestCase refuses to refresh any DB not ending in `_test` — Ali (correction 3a)
- 2026-11-03 — Email verification installed, not enforced globally; owner setting `accounts.require_verified_email`, enforced at checkout in P07 — Ali (correction 3b)
- 2026-11-03 — Vite dev server: no `server.origin` (laravel-vite-plugin turns it into the CORS allow-list and blocked hydration); vite.js run directly with SIGINT so public/hot is cleaned on stop — Claude
- 2026-11-03 — Kit v2 merged; compose service `node` renamed `vite` (PLAN P00) — Ali
- 2026-11-03 — Hooks on: format.sh adapted to Vite+ (Oxfmt/Oxlint) + Pint via the app container; design-guard unchanged and proven live — Ali
- 2026-11-03 — pnpm-workspace.yaml (kit leftover) removed: project uses npm; it made `shadcn mcp init` try pnpm — Claude
- 2026-11-03 — MCP versions pinned (shadcn 4.23.0, chrome-devtools-mcp 1.12.0), not @latest — Claude
- 2026-11-03 — Filament panel locale from `app.admin_locale` (default ar), independent of the storefront default — Claude (v2 P00)
- 2026-11-03 — Owner admin seeded from OWNER_* env vars; no default credentials — Claude (v2 P00)
- 2026-11-03 — Autonomy mode adopted (CLAUDE.md) — Ali
- 2026-11-03 — Fonts self-hosted from upstream google/fonts, re-subset keeping all OpenType features (Google CDN subsets drop tnum) — Claude
- 2026-11-03 — Logo reconstructed from geometry (scripts/brand/logo.py); wordmark A kept at measured 61° (monogram 64°); ambiguous details → simpler form, listed in docs/design/LOGO-QUESTIONS.md — Claude
- 2026-11-03 — Tokens: --foil-500 #c8a588 with shadow/highlight stops, stripe 27°/7px/3.5%, not mirrored in RTL; DESIGN §1 contrast corrected (gold on ivory 2.13) — Ali (approved measurements)
- 2026-11-03 — Fonts: Alexandria (AR display) + Readex Pro (text, AR + EN) + Josefin Sans caps (Latin labels) + Alexandria tabular digits for prices — design-critic hybrid; Readex has no tnum, Reem Kufi collapses word spaces. Option B (unbuilt): A1 as specimened (Lexend Zetta labels) — Claude, critic-reviewed
- 2026-11-03 — Kit's Bunny-hosted Instrument Sans and @fonts removed (third-party request; replaced by self-hosted fonts) — Claude
- 2026-11-03 — Logo: inner legs keep the square end above the base per the brief (critic round 2 pixel profile; flush-to-base variant = option B); tagline uniform tracking between measured middots (IoU 0.304; raw centres 0.342 but uneven = option B); critic's "feet 2–3px short" not adopted (refit 0.204 H matches the pixel map) — Claude, critic-reviewed
- 2026-11-03 — Gender tints raised to ≥1.2:1 vs ivory (men navy-600 12%, women wine-900 10%, unisex foil-500 29%); unisex line → foil-ink; field borders via --line-on-field (≥3:1) — Claude, critic-reviewed
- 2026-11-03 — Minimum wordmark width 112px (96px fills in at DPR 1) — Claude, critic-reviewed
- 2026-11-03 — Translations: lang/{ar,en}.json shared by Laravel and React (useT), parity test — Claude
- 2026-11-03 — P01b Step 1 decided in autonomy mode: all three directions built for comparison; recommendation The Two Boxes (identity = navigation); option B: Unfold (its cover could later layer onto Two Boxes) — Claude, to be confirmed at the ★ gate
- 2026-11-03 — Store UI primitives built on Radix in components/store/ui instead of editing the kit's components/ui (still used by kit pages until P06) — Claude
- 2026-11-03 — Two Boxes spine uses the unisex ink field + foil line, so «للجنسين» lives on the spine — Claude
- 2026-11-03 — ★ P01b approval: home direction **The Two Boxes**, as presented in docs/design/P01B-GATE.md, including the two deviations (whole-panel link with lifting bottles instead of a widening panel; side-by-side boxes at 390). DESIGN.md §2 tokens and §5 fonts frozen; §4/§8/§9/§10 updated. Unfold (option B) and Monogram Object removed from code — recoverable from commit 320e7a9 — Ali
- 2026-11-04 — P01c: Motion AI Kit installed by hand — `npx motion-ai` refuses to run without a TTY and always adds the paid `motion-plus` MCP; copied its skill + `motion-reviewer` agent and registered only the free `motion` MCP. Official run if wanted: `npx motion-ai` → Install scope: **Project** → Agents: **space** on Claude Code → **Enter** → Install now: **Yes** (then remove `motion-plus` from `.mcp.json`) — Claude
- 2026-11-04 — P01c: perf baseline = the P01b lab page (no P04 baseline exists yet), prod build + SSR, Chrome DevTools trace at 4× CPU; script `scripts/perf/trace_summary.py` — Claude
- 2026-11-04 — P01c: bottle spec measured by `scripts/brand/bottle_measure.py` (anchors from a 50px grid, refined to the strongest edge; ombré from a saturation profile over an even background; the clear bottom = alpha 0, not skin colour). Women photo wins where the two disagree (more frontal) — Claude
- 2026-11-04 — P01c: one shared ombré curve for UI (62 / 73 / 86%, the mean of women 69/78/90 and men 56/68/82) so the Two Boxes stay symmetric; per-gender values kept in measurements.json for the 3D glass — Claude
- 2026-11-04 — P01c: **reverses the approved P01b deviation "panel does not widen"** — the brief requires the boxes to widen to ≈62%. Built layout-stable (clip-path reveal of full-width layers + transformed spine) so hover never causes layout shift (hover is not an input that excludes CLS) — Claude (brief)
- 2026-11-04 — P01c: DESIGN.md §3 gradient carve-out (ombré only), §9 widening, §10 rewritten around the signature experience, §11 3D object = the real AMORIS bottle, chunk budget 250 → 300KB gz (PLAN P08 too); no idle rotation (perpetual-loop ban) — Claude (brief)
- 2026-11-04 — P01c: 3D without drei (installed, unused): three's RoundedBoxGeometry + in-scene PMREM lighting cover it and keep the 3D chunk at 253 KB gz; drei stays available for P08 if needed — Claude
- 2026-11-04 — P01c: glass tiers — `high` = transmission glass refracting an in-scene repaint of the panels' ombré (backdrop shader with the tokens.css stops); `low` = alpha glass with an emitted tint (also the stills). Auto: high if ≥ 8 cores and ≥ 8 GB, else low; `?tier=` forces; a 40-frame slow sample (> 22 ms avg) or a lost context drops to low. Host (Radeon 780M) picks high — Claude
- 2026-11-04 — P01c: widening built as clip-path on full-width layers + transformed spine (not Motion `layout`): compositor-friendly, zero layout shift (hover is not an input that excuses CLS), text never scales — Claude
- 2026-11-04 — P01c: reduced motion (OS, lab toggle or motion_level=reduced): no widening, no turning, no intro, no scroll story, no flight; the hero renders at rest — Claude
- 2026-11-04 — P01c: card → product = Inertia v3 `viewTransition` (native View Transitions), not Motion layoutId; only the clicked bottle gets the name (a product can appear twice on a page) — Claude
- 2026-11-04 — P01c: ombré panels carry no pinstripe (the ombré is the field; the stripe stays on navy/wine bands like the header) — Claude
- 2026-11-04 — P01c: women's glass uses the brand wine (magenta-leaning tokens); the photo reads redder because a warm hand is behind it — kept on tokens — Claude
- 2026-11-04 — P01c: shared header changed (cart target marker + CSS count tick, no Motion in the shared bundle); shared toast fixed — it called usePage() inside Sonner, outside the page tree, and crashed the page on the first add-to-cart — Claude
- 2026-11-04 — P01c: intro decided before first paint by an inline script in app.blade.php (lab page only), CSS failsafe at 3 s, timeline seeks to time-since-paint so a slow hydration shortens the intro instead of extending it; 3D mounts only after it — Claude
- 2026-11-04 — P01c: perf measured on a prod build + SSR; LCP by median of 9 interleaved cold loads (tests/visual/p01c-lcp.spec.ts, CDP 4× CPU) because single traces of the same page varied 175–221 ms — Claude
- 2026-11-04 — P01c mobile hero: **tap-to-expand** chosen (design-critic r1) — keeps the approved §4/§9 structure (boxes side by side, spine band with «للجنسين», header + cart on screen, products in the first viewport); both compact CTAs visible at rest. Option B (built, kept in the lab as `?mobile=snap`): stacked scroll-snap — needs a spine band between the boxes and scroll-padding-top for the header before it could ship — Claude, critic-reviewed
- 2026-11-04 — P01c critic r1: intro rebuilt as the box (front face lockup drawn, side face wordmark, spine tuck slots, wine box, boxes slide apart); ombré mid/end stops opaque over paper (alpha stops greyed out); receding side never dims (AA); brand grids use one imagery style (3D stills only for the house line); card backdrop = shoulder band, not a pastel tile — Claude, critic-reviewed
- 2026-11-04 — P01d: DESIGN.md §6 and §10 rewritten as "Cinematic rules" (rich authored choreography on brand surfaces, performance via HIGH/MID/LOW tiers); thesis "restraint" → "craft"; §3 bans all kept, with a paragraph on how they read for the cinematic layer (formed/labelled particles only, bloom only on 3D emissive light, no idle loops, Lenis = smoothing not scroll-jacking); §11 chunk budget 300 → 450 KB gz for 3D + post — Claude (brief)
- 2026-11-04 — P01d: the brief's S4 "slow orbit" is scroll-driven (+ damped pointer), never an idle loop — resolves it against the §3 idle-rotation ban — Claude
- 2026-11-04 — P01d: S0 preloader is a tiny raw-WebGL2 chunk (no three) so it can draw while the 3D chunk loads; its bloom is overlapping additive sprite halos, not a post pass — Claude
- 2026-11-04 — P01d: detect-gpu benchmarks self-hosted in public/detect-gpu (copied from the package; `benchmarksURL: '/detect-gpu'`), so tier detection makes no third-party request — Claude
- 2026-11-04 — P01d: agent `creative-director` (read-only, 7 axes 1–10, gate ≥ 8, names 3 weakest moments); design-critic keeps checking defects — Claude (brief)
- 2026-11-04 — P01d: the lab page is `/{locale}/design-lab/night` with `/night/collection/{men|women}` for the pour transition (same Inertia page component, so the canvas persists) — Claude
- 2026-11-04 — P01d: the ombré is a **coating** rigid in bottle space; the perfume is a separate, nearly clear mesh whose meniscus wobbles. Deviation from the brief's "inner liquid with ombré gradient" — a liquid cannot be dark on top and clear below, the photos show coated glass (creative-director r1) — Claude, director-reviewed
- 2026-11-04 — P01d: creative-director runs on Opus (Fable 5.1 needs usage credits on this plan; agent file `model: opus`). The agent file was created mid-session, so reviews ran as a general-purpose agent that loads `.claude/agents/creative-director.md` verbatim — Claude
- 2026-11-04 — P01d: tone mapping = Khronos Neutral (postprocessing ToneMapping) so the navy/wine field tokens stay exact below ~0.76 while glass highlights compress — Claude
- 2026-11-04 — P01d: the S2 backdrop light is a real seamless-sweep mesh lit by spotlights, not a screen-space pool (§3 blob — creative-director r2 blocker) — Claude, director-reviewed
- 2026-11-04 — P01d: one shared transmission buffer for both bottles, rendered by the scene at frame priority 0.75 (after all state updates, before post) and **cleared every frame** (the EffectComposer sets autoClear=false; without the clear the closed lid from t≈0 stayed in the buffer and the glass read as lacquer). No backside pass (storyboard deviation, cost) — Claude
- 2026-11-04 — P01d: LCP element is the headline text, painted unmasked on the first frame under the S0 cover (Chrome ignores the full-viewport poster image as background-like); the first-visit film masks the words only once the cover is opaque; repeat visits keep the text and replay only the 3D part from the hinge — Claude
- 2026-11-04 — P01d: the film's critical pre-paint CSS (cover, canvas fade) is inlined in app.blade.php for the night page only (a lazy CSS chunk applied too late: flash + LCP 412 ms) — Claude
- 2026-11-04 — P01d: notes/plinths/pour programs precompiled with compileAsync after the bottles are ready (removed a 122 ms first-appearance hitch mid-scroll on HIGH) — Claude
- 2026-11-04 — P01d: evidence videos are 60 fps-capable tab captures (getDisplayMedia + MediaRecorder in headed Chrome on the host GPU); Chrome launched with --disable-backgrounding-occluded-windows etc. (a new Wayland window otherwise rendered at ~37 fps); fps proof comes from in-page rAF timing and DevTools traces, not the videos — Claude
- 2026-11-04 — P01d r4: phone measurement over Wi-Fi only (no USB/adb — Ali's hard rule after a USB crash): `scripts/design/lan-serve.sh` serves the prod build + SSR on 0.0.0.0:8080; the ?debug=1 HUD posts to `POST /__dev/phone-perf` (registered only when APP_ENV=local, throttle 60/min, strict schema with unknown-key rejection, text/plain so sendBeacon works without CSRF → CSRF middleware excluded on that one route) → `storage/logs/phone-perf.jsonl` — Claude
- 2026-11-04 — P01d r4: firewall untouched — ufw/firewalld/nftables services inactive and Docker publishes 8080 on 0.0.0.0 itself; nothing to open — Claude
- 2026-11-04 — P01d r4: hiding a group that holds lights recompiled every lit program (light count is part of the program key): box/plinth groups now hide everything except their lights (`setVisibleKeepLights`). Removed a 200 ms frame at the pour and 370 ms mid-scroll (4× CPU profile) — Claude
- 2026-11-04 — P01d r4: shader warm-up compiles the whole scene with `compileAsync` while a 1×1 render target is bound (the composer/transmission/reflector draw into render targets = linear-output variant; compiling for the screen variant, as P01d did, compiled programs nobody used); R3F frameloop stays `never` until it resolves; mount staged over idle tasks; world env maps pre-filtered (PMREM) on their own idle tasks; notes mounted late — Claude
- 2026-11-04 — P01d r4: drei `PerformanceMonitor`/`AdaptiveDpr` **not used**: PerformanceMonitor computes fps from the first frame of each window, so with `frameloop="demand"` every idle gap (and every capped 30 fps stretch) reads as a slow window and it always declines. Own `AdaptiveDpr` measures only continuous frames (< 40 ms apart), p75 > 20 ms → −0.25 DPR, three steady windows < 17.5 ms → +0.25, locks after 6 flips; cap 1.5 on phones — Claude
- 2026-11-04 — P01d r4: frame cap = own scheduler (frameloop `never` + `advance()`), 60 fps for 2.5 s after any input, 30 fps otherwise, on phones and MID only (desktop HIGH uncapped) — Claude
- 2026-11-04 — P01d r4: `@react-three/offscreen` **not adopted**: last stable 0.0.8 (May 2023) targets R3F 8, only 1.0.0-rc.1 since (Jan 2025); the scene reads the DOM in 17 places (token colours via getComputedStyle, document.fonts for the print texture, DOM labels anchored to projected points every frame, GSAP timelines writing the shared store) — each would need per-frame postMessage; iOS Safari 17 cannot be verified without a device (USB/remote debugging excluded); and the host profile shows JS per frame p95 ≤ 5 ms at 4× CPU, so the main thread is not the limit — Claude
- 2026-11-04 — P01d r4: spec §3 store-readiness: the store header is fixed above the S0 cover, a paper bestsellers rail sits one swipe after the hero (the canvas continues behind it into S3), phone thumb bar after the hero; each scene's home_sections type documented in DOMAIN §1 (implemented P03/P08). Storyboard change (rail between S2 and S3) — Claude, reviewers informed
- 2026-11-04 — P01d r4: S4 colour restored by standing the S2 sweep card + spot just behind each plinth (the coating is navy/wine on a navy/wine field: without light behind it, it vanished; the director's "refill" theory was checked — the coating was already full at S4, uDrain 0) — Claude
- 2026-11-15 — P01d close: the phone thumb bar drops its cart (the fixed header's bag is the one cart; two bags read as two carts) — Claude
- 2026-11-15 — P01d close: phone hero camera lifted 0.6 (pos y 1.2 → 1.8, target 1.0 → 1.6) so the bottles' floor meets the headlines (no empty band); checked 390×844, 406×736 (owner's phone) — Claude
- 2026-11-15 — P01d close: anchored notes labels stand on the monogram frame's END side (left in AR, right in EN), away from the copy column; leader first in the row so it touches the anchor — Claude
- 2026-11-15 — P01d close: S4 cards use a field-only gradient (no ivory foot): stretched 1.5× behind the plinth bottles the ivory band read as a bar beside each bottle. Option B (unbuilt): narrow S4 card (scale 0.8) with the ivory foot — Claude
- 2026-11-15 — P01d close: thick base = an additive inner box (studio refracted × 0.16 + fresnel reflection × 0.35) on both tiers, so it reads as clear thick glass; a cavity-floor line was tried and dropped (it crossed the "50 ml" print) — Claude
- 2026-11-15 — P01d close: S0 hand-off — head creeps 0.12/s between real loading steps (≤ halfway to the end), no hold after the stamp (150 → 0 ms), navy lifts first (150 ms), the 3D film starts 120 ms later (stamp registered under the filaments), filaments fade 300 ms; 3D stamp framing uses the 2D box formula min(28vh, 40vw × vbH/vbW) — Claude
- 2026-11-15 — P01d close: phone tier policy **not changed**: the owner's Mali-G615 is missing from detect-gpu 5.0.70's benchmarks → FALLBACK tier 1 → LOW; he approved what he saw. Moved to P08 (Later) — Claude
- 2026-11-15 — P02 schema plan approved by Ali (docs/P02-SCHEMA-PLAN.md) with: 3 scene types (hero night = S0+S1 unboxing+S2 two worlds; night_story; night_collection); discount_total display-only + total CHECK; nobody deletes orders; private originals; notes as {ar:[],en:[]} lists — Ali
- 2026-11-15 — P02 additions by Ali: stock_movements ledger + single StockLedger service; payments.update and dashboard.finance split out (not staff defaults); products.price_from / in_stock denormalized; orders.customer_name/customer_email snapshot; daily cart prune; DB/app UTC, display + order year Asia/Baghdad — Ali
- 2026-11-15 — P02: price_from / in_stock maintained by a PostgreSQL trigger on product_variants (any write path, same transaction) rather than model observers — observers miss query-builder updates (the ledger writes stock with one) — Claude
- 2026-11-15 — P02: variants are created with stock 0; opening stock is a ledger movement (reason import / admin_adjust); Eloquent changes to `stock` throw — keeps Σ delta = stock without exceptions — Claude
- 2026-11-15 — P02: order-number sequence is global (never resets per year, gaps allowed); year label from placed_at in Asia/Baghdad; padding is a minimum width — Claude (plan)
- 2026-11-15 — P02: owner bypass (Gate::before) hard-denies order delete/forceDelete/restore and deleting one's own admin account; inactive admins denied everything; admin permission checks call checkPermissionTo directly (no Gate recursion) — Claude
- 2026-11-15 — P02: settings cache on by default (redis, memo) — spatie re-puts the entry on save; test proves it with a stale-row control. Spatie only casts enum settings when the property has no docblock without `@var`, so enum properties use `//` comments — Claude
- 2026-11-15 — P02: settings_audits written from SavingSettings (diff vs originals, or stored values when the event carries none), one row per changed key, admin from the `admin` guard — Claude
- 2026-11-15 — P02: media originals on the private `media` disk (storage/app/media, serve=false); AVIF + WebP conversions capped at 1440 px width (not height: bottles are portrait) with responsive widths 320/640/960/1440 ≤ source (FixedWidthCalculator); SVG refused — Claude
- 2026-11-15 — P02: Kurdish/Persian ی/ک and Extended Arabic-Indic digits added to the normalizer (Iraqi Kurdish keyboards) on top of DOMAIN §5 rules; whitespace collapsed — Claude
- 2026-11-15 — P02: empty user carts pruned after 1 day (not immediately) so an add-to-cart in flight never races the prune; cart items touch their cart — Claude
- 2026-11-15 — P02: sample catalog uses fictional houses + AMORIS (no real third-party products with invented notes); local/testing only — Claude
- 2026-11-15 — P02: Iraq seeded with 19 governorates (Halabja included), fees null (= by phone) until the owner sets them — Claude
- 2026-11-15 — P02 /code-review (high): fixed self-edit of admin accounts (policy + owner hard deny), settings memo off by default (queue workers must see owner changes), audit rows written only after a successful save, null section settings → {}, search_text rebuilt only when indexed attributes change. Kept: hand-written migrations/policies (artisan stubs would be fully replaced) and the standard Laravel folders app/Observers, app/Listeners, app/Policies, app/Settings — Claude
- 2026-11-15 — P02 security-auditor: owner bypass (Gate::before → true) replaced by `AdminGate`: Gate::before only denies inactive admins and answers raw permission names; the owner holds every permission *inside* the policies, so structural rules (no order deletion, append-only ledger/audit, valid cancel transitions, no self-edit, customer-only abilities) bind the owner too. spatie `register_permission_check_method` off (its hook ran before ours and ignored is_active) — Claude, auditor-reviewed
- 2026-11-15 — P02 security-auditor: Filament panel `strictAuthorization()`; every panel-reachable model (incl. spatie Role/Permission, Media, OrderItem, OrderStatusHistory) has a policy answering all 12 Filament abilities (arch test); Role/Permission owner-only; admins.manage cannot change roles, edit owners or grant permissions it does not hold; `admins.role` not fillable — Claude, auditor-reviewed
- 2026-11-15 — P02 security-auditor: Order fillable = customer-entered shipping fields only, OrderItem none; `Model::preventSilentlyDiscardingAttributes()` outside production; StockLedger locks parent products then variants (id order) with 3 attempts — the listing trigger locks the product row, so variant-only locking could deadlock; DB backstops: rules_snapshot v1 CHECK, history status CHECKs, unique (order_id, variant_id, reason) movement per order line; IraqiPhone pattern uses `\z` — Claude, auditor-reviewed
- 2026-11-03 — `ProfileController` uses `$request->user('web')` — two guards make `user()` Admin|User for Larastan — Claude

- 2026-11-15 — P03: composer update ran with --with-dependencies (transitive minors listed in Later); same majors. — Claude
- 2026-11-15 — P03: last-active-owner rule = ActiveOwnerGuard (locks active owners FOR UPDATE inside the change's transaction) + AFTER UPDATE/DELETE trigger backstop (cannot see concurrent uncommitted changes; the lock covers that race). — Claude
- 2026-11-15 — P03: owners are never deleted (AdminPolicy, P02) — demote first; owner can deactivate/demote another owner while one active owner remains. — Claude
- 2026-11-15 — P03: own account only on the Filament profile page (name/email/password, current password required for email/password; Filament rate-limits 5 saves/min). — Claude
- 2026-11-15 — P03: panel theme = Filament viteTheme + storefront font files (Readex Pro) + foil hairlines; primary = foil scale whose 300–600 stops are the tokens and 800 = --foil-ink; danger = wine; gray = Stone. Palette pinned to tokens by tests/Unit/AdminThemeTest. — Claude
- 2026-11-15 — P03: EN switch stored in the admin session (POST /admin/locale, Locale enum); Arabic default for every new session. Option B (unbuilt): per-admin `locale` column. — Claude
- 2026-11-15 — P03: staff permissions = shared `staff` role (owner-only page) + per-account extra direct permissions; an admins.manage holder grants/revokes only permissions they hold. — Claude
- 2026-11-15 — P03: Arabic validation messages added (lang/ar/validation.php) — the storefront benefits too. — Claude
- 2026-11-15 — P03: enums implement Filament HasLabel via `admin.enums.*` keys. — Claude
- 2026-11-15 — P03: no bulk delete for products/brands/categories/variants (per-record "never ordered/has children" checks); P02 test updated accordingly. — Claude
- 2026-11-15 — P03: product/variant with order lines cannot be deleted (policy + Action re-check under lock) — hide/deactivate instead. — Claude
- 2026-11-15 — P03: StockLedger::setTo now locks product then variant (same order as apply) with 3 attempts. — Claude
- 2026-11-15 — P03: panel stock reasons = import ("stock received") and admin_adjust ("correction/count/damaged", note required); order reasons reserved for order Actions. Opening stock = admin_adjust with note "opening stock"; needs stock.update as well as products.update. — Claude
- 2026-11-15 — P03: staff without products.update reach sizes/stock via a read-only View page (relation manager not read-only there; actions still policy-gated). — Claude
- 2026-11-15 — P03: media folders named by UUID (UuidPathGenerator) — conversions not enumerable; admin previews via a non-queued 480 px `thumb` webp conversion on the public disk (originals stay private). — Claude
- 2026-11-15 — P03: imports — no CSV import UI built (not in SPEC §8; the data sheet load is a seeding task). Bulk/table actions save through Eloquent (observer keeps search_text) — tested; query-builder paths must call ProductSearchIndexer (P10 note stands). Option B: Filament ImporterAction for the data sheet. — Claude
- 2026-11-15 — P03: product description is plain text (Textarea), not rich text — no HTML sanitising needed on the storefront. — Claude
- 2026-11-15 — P03: admin order transitions built now (not P07): one TransitionOrder Action (lock order row → OrderStatus::canTransitionTo → stock per rules_snapshot → history), SetDeliveryFee (open orders only; history row with from=to status + note), MarkOrderPaid (payments.update; never for cancelled; idempotent). P07 adds PlaceOrder + customer cancel on top. — Claude
- 2026-11-15 — P03: cancel needs a reason in the panel (stored as cancel_reason + history note); confirm note optional. — Claude
- 2026-11-15 — P03: delivery fee may be set/corrected while the order is open (new/confirmed/preparing), not after completed/cancelled; confirmation is not blocked by an unknown fee (staff decide). — Claude
- 2026-11-15 — P03: order date filter uses Baghdad calendar days (placed_at stored UTC). — Claude
- 2026-11-15 — P03: governorates are never deleted from the panel (addresses restrict) — deactivate instead. — Claude
- 2026-11-15 — P03: print view = plain HTML page under the panel (orders.view), current panel language. — Claude
- 2026-11-15 — P03: settings saved through SaveSettings (settings.manage gate, DB transaction, scoped SettingsActor → audit admin_id without relying on the auth guard); each page is a thin subclass of StoreSettingsPage (one per DOMAIN §9 group, 11 + audit log). — Claude
- 2026-11-15 — P03: empty orders.notification_emails → NewOrderRecipients falls back to every active owner (page shows who); emails lower-cased + de-duplicated. — Claude
- 2026-11-15 — P03: links (announcement, banner CTA) = site-relative path or https URL (SafeLink); socials and map = https only; fixed social networks (instagram, facebook, tiktok, whatsapp, telegram, snapchat), empty ones dropped. — Claude
- 2026-11-15 — P03: policies are plain text (paragraphs), not rich text — no HTML to sanitise on the storefront. Option B: RichEditor + server-side sanitiser. — Claude
- 2026-11-15 — P03: SEO share image = plain FileUpload to the public disk (seo/), path stored in seo.og_image_path. — Claude
- 2026-11-15 — P03: home sections saved via SaveHomeSection: type fixed after create, settings rebuilt per type (hero variant/intro, night_story chapters in story order + story product of matching gender), picks ordered (max 24), night_collection ≤ 2 house-brand products; scene uniqueness checked under lock (DB partial unique index stays the backstop). Empty picks on bestsellers/exclusive/new/offers = storefront falls back to the product flags (P04). — Claude
- 2026-11-15 — P03: section/banner drag-reorder = Filament reorderable('sort') gated by policy reorder (content.manage). — Claude
- 2026-11-15 — P03: new-order notifications hang off an `OrderPlaced` event (P07's PlaceOrder dispatches it after commit): database bell for every active admin holding orders.view (number + total only, no address/phone) and one queued, after-commit email (Arabic) to NewOrderRecipients; panel polls every 30 s. notifications.data is jsonb (Filament filters on data->>'format'). — Claude
- 2026-11-15 — P03: dashboard = OrdersOverview (orders.view, counts by open status + unknown fee), FinanceOverview (dashboard.finance: sales today/week/month excl. cancelled by placed_at, collected this month by paid_at, completed-but-unpaid), LatestOrders (totals column only with dashboard.finance), LowStockVariants (products.view or stock.update; active sizes of active products ≤ threshold). Periods are Baghdad calendar; week starts Saturday (Iraq). — Claude
- 2026-11-15 — P03 /code-review (high): a non-owner may only edit/delete admin accounts that hold nothing beyond their own permissions (a password reset is a takeover); admin edit + role change in one transaction; concurrent duplicate scene → form error; bell rendered in config(app.admin_locale); admin list eager-loads permissions. Skipped: house-only filter in the Collection picker (server rule + help text already), print-sheet colours (standalone print page) — Claude
- 2026-11-15 — P03 security-auditor F1: editing a size goes through UpdateVariant (locks product then variant, like StockLedger); CreateVariant locks the product first; bulk product edits lock all selected products in id order — the product_variants trigger writes the product row, so the inverse order deadlocked (replayed in SQL by the auditor) — Claude, auditor-reviewed
- 2026-11-15 — P03 security-auditor F2: a paid order cannot be cancelled (button hidden + TransitionOrder refuses); "collected" excludes cancelled orders. Option B (unbuilt): owner-only "unmark paid" with a history entry, then cancel — Claude
- 2026-11-15 — P03 security-auditor F3: SEO share image FileUpload uses preventFilePathTampering (a posted path to a private original is not stored) — Claude
- 2026-11-15 — P03 security-auditor F4: only the owner changes another account's email or password (policy changeCredentials; field hidden/disabled for admins.manage staff) — no impersonation of colleagues — Claude
- 2026-11-15 — P03 EN screenshots: sidebar groups are registered as closures keyed by enum case (enum labels were resolved once at boot → Arabic in the English panel); resources keep sentence-case labels ($hasTitleCaseModelLabel = false); size rows show Adjust stock inline + the rest in a menu; ml unit translated (مل) — Claude
- 2026-11-15 — **Owner (Ali) decisions at P04 start:** (a) paid orders can't be cancelled — APPROVED; owner-only "Unmark paid" built (UnmarkOrderPaid: policy `unmarkPaid` = active owner only, reason 1–500 chars mandatory, order row locked, history entry with the reason; afterwards normal rules, e.g. cancel). (b) only owners change other admins' email/password — APPROVED (in place since P03 F4). (c) product importer → P10 as an artisan command with `--dry-run`, no admin UI (PLAN P10). (d) demo data stays in dev: SampleCatalogSeeder and AdminDemoSeeder throw unless APP_ENV=local; DatabaseSeeder calls the demo catalog + test customer only in local (tests: DemoDataGuardTest); "delete demo data before real import" on the P10 checklist. MFA for owners → P09, REQUIRED before launch. — Ali
- 2026-11-16 — P04 scope (Ali): production = the approved P01c/P01d night experience (live hero), compared against the P01d close stills; PLAN/prompt P04 "static hero, 3D in P08, P01b references, plan approval" are overridden; P08 keeps hardening + real-phone MID. — Ali
- 2026-11-16 — P04: one component set, two consumers — the night lab promoted to `components/store/night/*` (stage, page logic, scenes) with typed server props; `pages/design-lab/night.tsx` maps fixtures to the same props and adds the dev panel/HUD/?tier/?t/?film. Lab tooling reaches the scene only through `configureNight()` (no URL flags, no window globals in store code); lab pages are left out of production builds unless `VITE_DESIGN_LAB=1`; lab routes renamed `design-lab.*` (out of the `store.*` Wayfinder module). Proof: `scripts/design/check_store_bundle.mjs` = 0 lab markers. — Claude
- 2026-11-16 — P04: shared props: `auth.user` narrowed to id/name/email/email_verified_at; `alternates` (path + query) for the switch + hreflang; `cartCount` from the DB cart (user cart, else the guest cart whose uuid is in the session under `cart_token`); `shell` (store/display/experience/announcement/description/policy keys) shared by SetLocale + the error handler once the locale is known, as an Inertia once-prop keyed by a hash of its content (re-sent only after an owner change). — Claude
- 2026-11-16 — P04: home payload (Domain\Storefront\HomePage): visible = active + published + active brand + an active size (+ catalog.show_out_of_stock); picks in pivot order, invisible picks dropped, Collection house-only even if a brand loses the flag; empty picks → flags (offers = an active size with compare_at above price); catalog.out_of_stock_last applies to flag lists, picks keep the owner's order; rails 4 cards (one row, director r4), "view all" → P05. — Claude
- 2026-11-16 — P04: S3/S4 run on the canvas only when the night hero is first and `night_story` is directly followed by `night_collection` (lab order); anywhere else they render their stills + DOM on navy. Option B (unbuilt): resume the canvas mid-page (DOMAIN §1 rule). — Claude
- 2026-11-16 — P04: hero copy = the approved film copy (translations; the words are part of the choreography); section title/subtitle drive the paper sections and the S4 heading; banners render after the hero (framed image + copy), only with an image. — Claude
- 2026-11-16 — P04: intro precedence (pre-paint script from the server's settings): no film when experience.enable_intro_animation is off, motion_level is reduced, the hero intro is `off` or the OS asks for reduced motion; `short` → the film from the hinge; returning visitors (local/sessionStorage) → short; LOW marks the visit seen too. — Claude
- 2026-11-16 — P04: no fake commerce — the card's hover bar reads «اختر الحجم» and opens the product page, the heart and the account link go to sign-in; quick add + flight come back with the cart (P07). — Claude
- 2026-11-16 — P04: named routes for pages of later phases (product, search, brands, brand, category, offers: P05; wishlist: P06; cart: P07) answer the brand 404 (`Store\NotYetAvailable`) so every link is a Wayfinder route now; route helpers always get the locale explicitly (Wayfinder's global URL defaults would be shared across concurrent SSR renders). — Claude
- 2026-11-16 — P04: brand error pages (403/404/419/429/500/503) for GET/HEAD only, real status codes, locale from the first path segment else display.default_locale; admin/livewire/JSON keep Laravel's responses; with APP_DEBUG a 5xx still shows the trace. — Claude
- 2026-11-16 — P04 Later fixes: card shoulder band 24 px solid / clear by 64 px below 640 px (tokens); «،» size separator in Arabic-Indic mode; men's glass = --bottle-glass-men; collar envMapIntensity 3.6 + faint gold self-light; lower print soft ink halo (print emits through its map); posters + LOW stills re-rendered (the phone poster predated the P01d close camera); phone language switch says «عربي»/EN. P01c-hero items (EN men cap under the CTA, women block offset, first-viewport band) do not apply — that hero is not in production. — Claude
- 2026-11-16 — P04 perf: content-visibility:auto on paper sections after the last night scene and on the footer (LCP 324 → 208 ms phone); night drivers' imports guarded for SSR; nginx gzip + immutable /build/ caching; kit pages set their own layouts so the root route module (350 KB) leaves the store bundle; JS modulepreload removal tried and reverted (no Lighthouse gain). Option B for P09: HomePage payload cache (version-bumped on writes), font subsetting (5 woff2 = 194 KB), story stills rendered client-side only on LOW. — Claude
- 2026-11-16 — **Owner (Ali): "3D first, measure live"** — the live scene is the experience for everyone who can run it. Built: start rung from device class (phones MID, desktops HIGH; detect-gpu only lowers the start, never LOW), `QualityGovernor` measures rendered frames against the scheduler's intended interval (continuity from the frame loop, not the gap length, so slow devices are measured) and steps the ladder down (quality.ts: DPR, glass HIGH→MID, bloom off, note particles), a severe miss (≥ 3×) skips a rung; LOW only at the floor still failing, context loss, no WebGL2, Save-Data, reduced motion, 3D off. Never steps up within a visit. `?tier=high|mid|low|auto` pins a rung in the lab and on store pages in the local env only (`nightDev`, test). Telemetry logs start rung, rung now and every step (RecordPhonePerf `quality`). The opening counts as seen when it starts (a visit that left mid-film gets the short version). Local check: real-GPU desktop starts L0 and stays; software GL (phone emulation) L4 → L6 (5.5 s, ratio 25) → L7 (7.6 s) → L8 (13.5 s). Phone proof (benchmark ×3) pending Ali's run. — Ali / Claude
- 2026-11-16 — Phone run 1 (Mali-G615, 60 Hz, start L4, 0 steps; telemetry 13:12–13:18 UTC): ×3 DID write 3 rows (13:13:49/14:28/15:07; the HUD later showed a single "once" run). Run 1 → run 3: intro 36.6 → 36.2 fps, story 60.1 → 60.0, pour 59.0 → 58.1, back 59.3 → 59.1 — no thermal drift. Findings and fixes: startup 588–764 ms = two long frames, the first canvas frame linking the post programs (~700 ms) and the React commit of the scene doing both studios' cube captures (~700 ms) → cube captures + pre-filters as separate idle jobs, scene programs compiled one per idle task, post passes compiled ahead in their real variants (position+uv triangle: three's vertexNormals bit; the last pass in the screen variant), postprocessing in its own lazy chunk, `checkShaderErrors` off outside dev; locally (4× CPU) no program links in the first frame any more (76 → 42–47 ms). Intro 36–38 fps = the capped scheduler's 30 fps floor → the film and the pour now ask for 60. Seam 0/0 = the benchmark looked for `[aria-label="AMORIS"]` (P04 renamed it) and skipped; cards 0/0 = it touched the bestsellers rail's card (DOM) instead of the S4 card → both fixed; S4 cards are canvas (plinth spotlight); scenes without canvas frames show "n/a". A screen-lock context loss sent the visit to LOW → a background loss now rebuilds the canvas on return. Phone start: L3 for detect-gpu tier ≥ 1 (was L4 for tier 1). New benchmark mode `rungs L2/L3 ×3` + per-scene longest task + timed startup steps in telemetry. Remaining locally at 4× CPU: hydration ~130 ms and the go-live React commit ~155 ms (DOM), the 3D chunk evaluation ~92 ms, the R3F root ~98 ms — phone numbers pending run 2. — Claude
- 2026-11-16 — Phone run 2 (14:22–14:24 UTC, start L3, 0 steps, ×3): intro 58.7–59.1 fps with 1 long task each, seam/story/cards 60–61 / 0, pour 56.3–56.7 / 0, back 56.2–58.5 with 1 long task in runs 1 and 3. Causes fixed: program links after warm-up (world-env capture re-ran on an `invalidate` dependency; the wake effect reset the ready state), React commit of the whole page on go-live (sections memoised, layout live from SSR, store-only context), Intl formatters rebuilt per card; telemetry schema rejected "forced L2" (fixed, tested). — Claude
- 2026-11-16 — **Final phone run (17:54–17:56 UTC) — Owner: performance accepted, ≥ 56 fps rule.** L3, 0 steps, ×3: intro 56.8–57.6, seam 59.8–60.1, story 59.7–60.0, cards 59.6–60.9, pour 56.1–56.9, back 58.3–58.8 fps, **0 long tasks in every scene and run**, no drift. No regression vs run 2 (long tasks 1 → 0 in intro/back; back up; pour same; intro −1.5 fps but ≥ 56 and now freeze-free). **Phone start stays L3**; L4 untested because L3 holds. Tier rules + table in DESIGN.md §11; remaining misses → Later (P09). — Ali / Claude
- 2026-11-17 — **Owner (Ali), P05 step 0:** (1) Arabic headings at DESIGN §5's 1.4 — one unlayered rule `:is(h1,h2,h3,[data-display-heading]):lang(ar)` in tokens.css (not in the Filament theme); (2) the hero's two worlds' lines are ONE sr-only `h2` (`#night-worlds-title`, focus target after the pour back), visible lines `aria-hidden`; (3) women's 3D/render glass = oxblood like the photo (`--bottle-glass-women` #721110 / `-deep` #400907: photo hue 28° at the wine tokens' L/C), UI keeps wine. Re-rendered: 4 SSR posters (same capture sizes as P04), S4 stills, women's house card stills; chapter stills a/b/c show the men's bottle only (unchanged) — Ali / Claude
- 2026-11-17 — GitHub: private repo `thesmartshadow/amoris`, origin added, main + 8 tags pushed (history scanned for secrets first: none). First CI run: all gates green except Playwright (no seeded data) → CI seeds `db:seed` + `AdminDemoSeeder` (APP_ENV=local from .env.example) — Ali (authorized) / Claude
- 2026-11-17 — P05 perf foundation: Laravel's `AddLinkHeadersForPreloadedAssets` sent every JS module as a `Link: rel=modulepreload` header, so all 230 KB gz of JS started before the first paint (why P04's modulepreload removal showed no gain). Removed; production pages keep CSS in the head and start the module preloads + entries from an inline loader on the first-contentful-paint entry (`App\Http\Vite\AfterPaintScripts`; no paint timing → `load`; not painted yet → 4 s after `load`). Dev/HMR untouched. Lighthouse mobile (12.8.2, simulated slow 4G): `/ar/collections/unisex` 85 → **96** (EN 96); with the host GPU `/ar` 75 → 84, `/ar/collections/men` 79 → 87 (left: TBT from the 3D mount commit, P09 item). Font instancing to 300–600 measured −10 % only: not done. Inline loader needs the CSP nonce in P09 — Claude

## P01c budget results (2026-11-04, prod build + SSR, Chrome 4× CPU, no network throttle)
| Budget | Result | Status |
|---|---|---|
| LCP never the canvas | LCP element = the bottle still `<img>` (SSR-rendered, eager) on both widths; canvas mounts after idle + intro | ✅ |
| LCP regression ≤ 10% (median of 9; baseline = P01b lab page) | mobile 390: 128 → 144 ms like-for-like (+12.5%), full lab page 152 (+19%); desktop 1440: 132 → 156 (+18%), full 160 (+21%). Re-run after fixes: mobile 136 → 160 (+18%), desktop 148 → 168 (+14%) | ❌ +14–21% (+16–28 ms) |
| CLS < 0.05 | 0.00 on load (both widths, first + repeat visit), 0.00 hovering both boxes + scrolling through the pour, 0.00 card → product | ✅ |
| INP < 200 ms (mobile 4×) | 57 ms (tap a box), 42 ms (card → product); quick add within the same trace | ✅ |
| 60 fps hero interaction (desktop, host Chrome, high tier) | 684 frames over two hovers: p50 5.6 ms, p95 5.6 ms, max 11.2 ms, 0 frames > 20 ms (180 Hz display) | ✅ |
| No long tasks > 50 ms on mobile | 5 tasks: first layout 85, font re-layout 64, hydration 141–165, scroll-story setup 2 × 54 (split from 123). Baseline already had 2 (80 + 98) | ❌ (baseline also fails) |
| 3D chunk ≤ 300 KB gz, absent from SSR | 253.4 KB gz fetched on mount (three/R3F 250.4 + scene 3.0); no three/WebGLRenderer/GSAP/ScrollTrigger in bootstrap/ssr JS | ✅ |
| Motion libs code-split | GSAP only via import(): DrawSVG chunk 28.5 KB gz (intro), ScrollTrigger chunk 17.9 KB gz (after idle); Motion only in the signature page chunk, not app.js | ✅ |
Why LCP/long tasks fail: first-paint layout of the bigger DOM (63 vs 41 ms layout before FCP), larger hydration (both hero variants + more cards in the tree). Option B for P08 (unbuilt): render only one hero variant per breakpoint, lighter card markup, defer the below-fold sections' hydration.

## P05 plan (autonomy mode — Ali: short plan, then proceed)
Commits, in order (each: targeted tests; full gates before commit):
0. Step 0 (done): owner decisions, GitHub remote + CI seeding.
1. Perf ceiling: Lighthouse mobile on a page without 3D first; if fonts cap it < 90, subset/preload (DESIGN §5) as an early commit.
2. Server catalog: `ListingQuery` (Domain/Storefront) shared by listing, count, facets, search, similar — whitelisted URL params (bad values dropped, never 422), sort enum, `out_of_stock_last` first key for every sort, `id` last; price filter/sort/display on one value; search_names column + sizes in search_text (indexer), word_similarity ranking exact > prefix > similarity, < 3 chars prefix fallback; EXPLAIN on a scaled set + partial index. Routes: `/products` (all), `collections/{gender}`, `brands`, `brands/{slug}`, `categories/{slug}`, `offers`, `search` (+ `search/suggest`, `products/count` JSON, throttled). `Inertia::scroll` + real `?page=n` links; canonical/noindex rules.
3. Product page: ShowProduct (visible product by slug), sizes with `maxQty = min(stock, max_qty_per_line)`, `<picture>` AVIF+WebP gallery, similar products, SEO (title/description fallback, canonical, hreflang, JSON-LD Product + offers + BreadcrumbList, `<` escaped).
4. AddToCart Action (variant + qty only, transaction, cart row locked, rejects inactive/invisible/sold-out/over-limit, throttled; one user cart = partial unique index); wishlist: guest → sign-in returning to a same-site path; signed-in toggle.
5. Frontend: listing + filter bottom sheet with live count, sort, load more; search overlay (`/`, ⌘/Ctrl+K, header) + results page; product page (swipe gallery, zoom, dieline sizes, qty, sticky thumb-zone bar, house distinction); card → product View Transition.
6. Tests: Pest (filters, sorts, Arabic variants, settings, cart rules, IDOR-free wishlist), Playwright AR/EN mobile size-switch → add → count.
7. Finish: gates, rtl-a11y-auditor + design-critic once, /code-review, screenshots 390/1440 × AR/EN → docs/design/screens/p05/, perf table (desktop + phone profile), LAN URL, merge --no-ff, tag p05-done, push.

## P04 plan (autonomy mode — Ali: short plan, then proceed; scope from Ali's P04 message)
Scope (Ali, overrides prompts/P04 + PLAN P04 where they differ — see Deviations): production storefront = the APPROVED P01c + P01d design (live night hero, not a static one), compared against the P01d close stills; the P08 integration work moves here (P08 keeps hardening + real-phone MID).
Commits, in order (each: targeted tests, full gates before commit):
1. Server: `HomePage` payload builder (Domain) + thin controllers; shared props minimal (locale/dir/alternates, auth {id,name}, cart count from the DB cart, display/experience/announcement/store/policy keys from settings); route names P05 extends (`store.collection`, `store.product`, `store.search`, `store.policy`). Pest: hidden/empty/inactive picks/fallback flags/order/offers rule.
2. Extraction: night lab → `components/store/night/*` production components with typed props; lab becomes a thin wrapper (fixtures → same props + DevPanel/HUD/?t/?tier/?film); perf flags + window hooks injected by the lab only. Lab screenshot vs P01d close stills.
3. Home on real data (store layout: header, announcement, mobile nav, thumb bar, footer); collection page (pour target); scene order from home_sections; two_boxes variant; banners.
4. Settings-driven: `useFormat()` (digits + currency label), motion level, 3D/intro toggles via the server (pre-paint script reads page props), announcement; Playwright admin → storefront test.
5. P04 Later items (card band at 390, collar brightness, men's glass chroma, lower print, EN men cap, women's hero offset, sold-out row) + stills/posters re-rendered.
6. Footer/policies/404/500, hreflang, language switch keeping path + query.
7. Verify: SSR no-JS + hydration (prod), screenshots 390/1440 × AR/EN vs P01d stills, perf vs P01d baseline (desktop + phone profile), LAN phone URL, rtl-a11y-auditor + design-critic once, gates, /code-review, merge --no-ff, tag p04-done.
No fake commerce: quick-add → product page, heart → sign-in until P06/P07.

## P03 plan (autonomy mode — Ali: no plan approval stop)
Commits, in order (each: targeted tests, full gates before commit):
0. deps (done) · owner powers: Filament profile page (own name/email/password, current password required), `ActiveOwnerGuard` (locks active owners FOR UPDATE; refuses deactivate/demote/delete that would leave none) used by every admin-account Action + DB trigger backstop.
1. Access: panel branding (logo, foil primary from tokens, Arabic RTL default + EN switch stored in session), login throttling (Filament 5/min) test, Admins resource (create/update/deactivate/role/extra permissions via Actions), Staff-role permissions page (owner-only), lang/{ar,en}/admin.php.
2. Catalog: Brands, Categories, Products (AR/EN, gallery reorder, flags, SEO, notes TagsInput per locale), Variants relation manager (stock read-only, opening stock + "Adjust stock" → StockLedger::adjust via Actions), per-variant movements view; image upload max dims; search_text kept by Eloquent saves on bulk actions (test); no hard delete with orders.
3. Governorates (fees) resource.
4. Orders: filters, view from snapshots, transition Actions (Confirm/Prepare/Complete/Cancel, SetDeliveryFee, MarkPaid — lock order row, stock via StockLedger from rules_snapshot), history timeline, print view, rules_snapshot shown.
5. Customers read-only (orders, addresses).
6. Home content: Banners, Home sections (all types incl. hero intro full/short/off, night_story, night_collection house-only), reorder policies under content.manage; announcement on the content settings page.
7. Settings: 11 pages through a SaveSettings Action (transaction, explicit actor), Arabic help text, `settings.manage`, audit list (owner), notification_emails fallback to active owners.
8. Dashboard widgets (orders.view / dashboard.finance), new-order database notification + queued mail.
9. security-auditor, /code-review, fixes, Playwright AR screenshots → docs/design/screens/p03/, merge --no-ff, tag p03-done.
Permission matrix = "Admin permissions" table below; settings pages ↔ DOMAIN §9 groups 1:1.

## Admin permissions (P02, guard `admin`)
Source of truth: `App\Domain\Auth\AdminPermission`; seeded by `PermissionSeeder`.

| Permission | Allows | Staff default |
|---|---|---|
| orders.view | order list + detail | ✅ |
| orders.update | status changes, delivery fee, cancel | ✅ |
| products.view | catalog read, stock ledger read | ✅ |
| stock.update | stock adjustments (through StockLedger) | ✅ |
| products.create / products.update / products.delete | catalog edits | — |
| catalog.manage | brands, categories | — |
| payments.update | mark an order paid (cash collected) | — |
| dashboard.finance | revenue / collected widgets | — |
| customers.view | customers, their addresses and wishlists | — |
| governorates.manage | governorates + delivery fees | — |
| content.manage | home sections, banners | — |
| settings.manage | store settings + settings audit | — |
| admins.manage | admin accounts and their permissions | — |

Owner (`admins.role = owner`) holds every permission, inside the policies: structural rules still apply (nobody deletes orders or edits the ledger/settings audit, cancel only from open statuses, no editing/deleting one's own admin account). Only the owner edits roles (incl. the `staff` role), changes an admin's role or edits an owner; a permission can only be granted by someone who holds it. Inactive admins are denied everything (including raw `can('permission')` checks).

## Open items with the client
- Original vector logo (today: raster mockup only → logo is a reconstruction pending approval).
- Product photos (≥ 1600px, white/transparent background, consistent angle).
- Product data sheet (names AR/EN, brand, sizes, prices, stock, notes).
- Policies text (exchange, returns, cancellation, privacy) AR/EN.
- Initial values for the settings in DOMAIN.md §9 (all have safe defaults; the owner can change them anytime).
- Extra categories beyond men/women/unisex?
- **AMORIS house line (P01c, new):** the store sells the AMORIS line plus other brands → proposed `brands.is_house` flag + an "AMORIS Collection" home section (implement in P02/P04). Confirm: is the house line one brand among others in filters, or always shown first? Which products/sizes exist (photos show 50 ml EDP)?
- ~~House bottle glass hue~~ — owner (P05): glass = photo oxblood, UI = wine. Was: the women's photo reads oxblood red (≈0°), our tokens are the packaging wine (magenta, ≈330°); men's photo navy is more saturated than --navy-900. Keep the packaging colours for the bottle, or give the glass its own tint tokens?
- House bottle details: men's print colour (white/silver vs gold), exact dimensions (LOGO-QUESTIONS #17–18).

- **AMORIS notes per scent (P01d, new):** the night lab shows top / heart / base notes for the two house bottles — the values are **lab placeholders** (no data sheet). Which notes does each AMORIS scent have?

## P04 — gate summary
Screens (prod build + SSR, real GPU, real DB data): docs/design/screens/p04/ (home AR/EN 1440 + 390 at hero/rail/story/S4/footer, collections, 404, reduced). Tests: tests/Feature/Store/{HomePageTest,StoreShellTest}.php, tests/Feature/Seeders/DemoDataGuardTest.php, tests/e2e/{storefront,settings-storefront,smoke}.spec.ts, tests/visual/p04-perf.spec.ts. Tools: scripts/design/check_store_bundle.mjs (0 lab markers), store_stills.mjs, night_capture.mjs stillsAt/poster --tier, lan-serve.sh (storefront; --lab). Phone (Wi-Fi only): `scripts/design/lan-serve.sh` → http://<LAN-IP>:8080/ar.
~~Left to Ali from the audits~~ (resolved by the owner at P05 step 0: 1.4 + one heading): Arabic hero/chapter headings use leading 1.25–1.3 (DESIGN §5 says ≈ 1.4; the approved stills use 1.3); the Arabic hero headline is one sentence split across the two worlds («عطور رجالية بلون الليل،» / «ونسائية بلون العنّاب») — read alone in heading navigation the second h2 starts with «و».

## P03 — gate summary
Screens: docs/design/screens/p03/ (AR 1440 + 390, EN switch 1440 + 390; spec tests/visual/p03-admin.spec.ts, needs `php artisan db:seed --class=AdminDemoSeeder` locally). Tests: tests/Feature/Admin/* (owner powers, accounts, catalog, orders, settings, home content, dashboard/notifications), tests/Unit/AdminThemeTest.

## P01d — gate summary
See docs/design/P01D-GATE.md: videos, strips, chrome://gpu, budgets per tier, scores per round, decisions, one-more-round list.

## Later (noticed, belongs to a future phase)
- Ali: install the TOOLING.md §2 plugins from inside Claude Code (`/plugin install ...`); run `claude-code-setup` once after P00 for suggestions.
- Ali: approve the project MCP servers (laravel-boost, shadcn, chrome-devtools) the first time `claude` starts in this folder.
- ~~CI: add a GitHub remote~~ — private repo + first CI runs (P05 step 0).
- ~~P03: re-verify outerweb/filament-translatable-fields~~ — works for resources, relation-manager forms and settings pages via `App\Filament\Support\Translatable` (P03).
- ~~P02: `/` redirect should read `display.default_locale`~~ — done in P02 (x-default still to wire in P05 SEO).
- P6: kit auth/settings pages (/login, /register, /settings/*) are English-only and unprefixed; with APP_LOCALE=ar they render dir="rtl" with English text. Localize and move under /{locale}.
- ~~P4: welcome.tsx~~ — removed (P04).
- P6: users table still has two_factor_* columns from the kit migration (2FA disabled); drop in P6 if unused.
- ~~P04: language switch keeps the path~~ — path + query (server alternates), header links are named routes (P04).
- ~~P04/P08: intro once + settings~~ — pre-paint script from the server's settings; returning visitors get the short film (P04).
- P06: the kit's own components/ui (dashboard/settings) keep the shadcn look until the account pages are rebuilt on components/store/ui.
- ◆ Photo gate: the featured home card frame is ≈0.67 (not 4:5) at 1440 — real 4:5 photos need `object-contain` on the tint backdrop; re-check with real photos (critic round 3, W2).
- ~~P05: Arabic-Indic size separator~~ — «،» in that mode (StoreCard, P04).
- P02/P07: owner setting `accounts.require_verified_email` (DOMAIN §9, default off) defined in P02, enforced at checkout in P07.
- P09: the inline pre-paint scripts in app.blade.php (store home film + lab) and the after-paint JS loader (P05) need the CSP nonce (Vite::useCspNonce) when the CSP lands.
- P08: rtl-a11y-auditor on the signature lab: confirm `content-visibility:auto` sections stay in the accessibility tree (the DevTools snapshot omits them until rendered) and the intro cover's skip affordance.
- ~~P04 (critic r3 §3.3): card band at 390~~ — 24 px solid / clear by 64 px below 640 px (P04); re-check at the photo gate.
- ~~P08 (critic r3 §3.4): collar, men's chroma, lower print~~ — fixed in P04; women's hue = still an owner question.
- ~~P04/P08 (critic r3 §3.5)~~ — CTA labels centred; sold-out row + whole-card link in tests/e2e/storefront.spec.ts; the cap/first-viewport items belong to the P01c hero, not in production.
- ~~P04 (critic r3 note): EN women's block offset~~ — P01c hero only; the night hero's worlds mirror (w-max).
- P08: THREE.Clock deprecation warning comes from @react-three/fiber 9.8.2 (upstream); re-check on the next R3F release.
- ~~P03 (from P02): notes as {ar:[],en:[]}~~ — TagsInput per locale through the translatable wrapper; form test proves fill + save (P03).
- ~~P03 (from P02): night_collection house-only~~ — enforced in SaveHomeSection (P03).
- ~~P03 (from P02): admin stock edits~~ — AdjustStock (delta + reason + note → StockLedger::adjust) and CreateVariant (opening stock) (P03).
- ~~P03 (from P02): link validation~~ — SafeLink rule (P03).
- P06 (from P02): phone form rule via `App\Domain\Phone\IraqiPhone` (models already normalize; DB CHECK rejects the rest).
- P07 (from P02): PlaceOrder/ConfirmOrder/CancelOrder use `StockLedger::apply()` with the order (locks in id order); order number via `OrderNumberGenerator::next()` inside the placement transaction; snapshot customer_name/email.
- P10 (from P02): deploy runs `php artisan settings:clear-cache` after settings migrations (settings cache is on); scheduler must run for the daily cart prune.
- ~~P03 (from P02 review): empty notification_emails~~ — falls back to active owners; the page shows who (P03).
- ~~P03 (from P02 review): profile page~~ — done (P03).
- P10 (from P02 review): bulk imports/updates through the query builder must call `ProductSearchIndexer::reindex()` (search_text is observer-maintained; price_from/in_stock are trigger-maintained).
- ~~P03 (from P02 audit): upload limits + UUID paths~~ — ImageUpload helper (6000 px, 10 MB) and UuidPathGenerator (P03).
- ~~P03 (from P02 audit): SaveSettings~~ — done with a scoped SettingsActor (P03).
- ~~P03 (from P02 audit): resource tests per action; role via changeRole~~ — done (tests/Feature/Admin/*) (P03).
- P07 (from P02 audit): replay of an idempotency_key filters by user_id; CancelOrder locks the order row before checking stock_restored_at / canTransitionTo; never use the sequential order number alone as a customer lookup key; parallel-worker deadlock test for StockLedger::apply across products; Σ line_total = subtotal asserted in PlaceOrder (no DB trigger).
- P09 (from P02 audit): DOMAIN §6.8 headers (CSP, HSTS, frame-ancestors) are not set anywhere yet; SESSION_SECURE_COOKIE=true in prod.
- ~~Needs Ali (from P02 audit): `composer audit` 14 advisories~~ — fixed in P03 step 0 (approved by Ali): `composer update laravel/framework "symfony/*" --with-dependencies` → framework 13.42.0, symfony 8.1.11 (+ transitive minors: guzzle 8.5.0, psr7 3.4.0, league/uri 7.10.0, ramsey/uuid 4.10.0, serializable-closure 2.2.0, prompts 0.3.27, termwind 2.4.1, doctrine/deprecations 1.2.0); `composer audit` → **no advisories** (2026-11-15). `npm audit`: 6 (2 low, 4 moderate), all via the shadcn devDependency (build-time) — logged, unchanged per Ali.
- P10: composer `setup`/`dev` scripts from the kit assume sqlite/host PHP; replace with Docker-based commands.

- ~~P08 (from P01d): lab hooks~~ — lab-only via configureNight (P04).
- ~~P08 (from P01d): split the 647 ms first scene/shader compile at startup~~ — done in P01d r4 (warm-up + staged mount); remaining: post-processing programs link on the first frame (~120–150 ms on the 4× profile).
- P08 (from P01d): verify MID on a real mid phone GPU (only a host-GPU phone profile so far); trace the full pour (no frame > 33 ms).
- ~~P08 (from P01d): evidence capture crops the bottom ~9 %~~ — fixed in r4 (CDP screencast of the exact viewport).
- P08 (from P01d): caustics, DOF, backside pass and the LOW "world open" stills are specified (DESIGN §10, storyboard) but not built.

- P08 (from P01d r4): Option B — pre-rendered AVIF frame sequence for the S1 unboxing on MID/LOW, only if the real-phone intro misses 30 fps (plan in P01D-GATE §R4.3).
- ~~P08 (from P01d r4): ?debug / ?perf~~ — lab page only; lab pages not in production builds (P04).
- ~~P03 (from P01d r4): `home_sections` scene types~~ — in the schema since P02; P03 builds their admin UI.
- ~~P04 (from P01d r4): the night lab's thumb bar links `/{locale}/cart`~~ — the thumb-bar cart was removed at P01d close (header cart only).
- ~~P08 (from P01d phone run): the owner's phone auto-detects LOW~~ — superseded by "3D first" (P04): phones start live at L3 (MID, DPR 1.5); proven on the owner's phone (final run, DESIGN §11).
- P08 (from P01d phone run): forced HIGH on that phone ran 27–40 fps, p95 60–95 ms, adaptive DPR 1.5 → 1, worst task 996 ms (LoAF 1 056 ms in night-scene at mount), ready 2.75 s — HIGH stays desktop-only; consider capping coarse-pointer devices at MID even when forced/auto-detected.
- P08 (from P01d close, not done): old page's words lift + fade instead of the storyboard mask; phone back-scroll position; small notes N-a (middot label wrap), N-c, N-e; the 3D stamp dims as the camera pulls back after the S0 hand-off (film lighting). (The «ع» switch now reads «عربي», P04.)

- P07 (from P03): PlaceOrder dispatches `App\Events\OrderPlaced` after its transaction commits (bell + queued email are wired to it); customer cancel reuses TransitionOrder's stock-restore logic (or a shared service) so deduct/restore stays in one place.
- ~~P04 (from P03): empty picks → flags; Collection house-only~~ — HomePage (P04).
- ~~P04 (from P03): policies plain text~~ — policy page renders paragraphs (P04); links stay SafeLink-validated.
- ~~P03 → Ali: product importer~~ — Ali (P04 start): P10, artisan command with `--dry-run`, no admin UI (PLAN P10).
- P03 local data: `AdminDemoSeeder` (local only) created `demo-owner@amoris.test` (owner, random password in storage/playwright/admin-demo.json) and 4 demo orders/customers `*@demo.amoris.test` in the dev DB for the screenshots — delete before any real data import (P10 checklist).
- P03: the bell notification is stored rendered in the panel default language (Arabic); an admin on the English switch still sees it in Arabic.
- P09 (from P03): Filament `getNavigationBadge()` on Orders runs one count query per panel render; fine at this scale, revisit if the panel feels slow.
- P09 (P03 audit I2): Filament multi-factor authentication for owner accounts — Ali: "not now" (2026-11-15) → P09; **REQUIRED for owners before launch**.
- P09 (P03 audit I1): audit trail for admin account changes (create/update/role/permissions/staff role) like settings_audits.
- P09 (P03 audit H2): SafeLink accepts percent-encoded paths such as `/%2F%2Fevil.com` (harmless as a same-site link); any future server-side redirect must not decode-and-follow a stored link.
- P07 (P03 audit F2): customer cancel must apply the same "never cancel a paid order" rule.

- P03 (EN panel): Arabic text fields keep the page direction (LTR in the English panel) — consider dir="auto" on the Arabic locale tabs; history notes (delivery fee entries) are stored in the language of the admin who wrote them.
- P05 (from P04): replace the `Store\NotYetAvailable` routes (product, search, brands, brand, category, offers) with their pages; rails get "view all" → the listing; the collection page (`store.collection`) gains filters, sort and pagination; the search trigger opens the overlay.
- P06 (from P04): account link and the card heart go to the kit /login (English, unprefixed) until the account pages exist; the heart becomes the wishlist toggle.
- P07 (from P04): restore the card's quick add + flight (P01c) on the real cart; the guest cart's uuid lives in the session under `cart_token` (`CurrentCart::SESSION_KEY`) — keep or migrate it.
- P08 (from P04): S3/S4 canvas resume mid-page when they are not consecutive (Option B, DOMAIN §1 rule); dev-only: the preloader worker is cross-origin under the Vite dev server (main-thread fallback now kicks in).
- P09 (from P04): Lighthouse mobile perf 81 (AR) / 84 (EN) — simulated FCP counts the five woff2 fonts (194 KB) and the SSR'd LOW stills; options: font subsetting, client-only stills on LOW, HomePage payload cache (TTFB +33 ms vs the lab). Phone INP max 200 ms on the menu sheet tap (median 120).
- P09 (from P04 live tiers, owner's phone at L3, accepted as is): **pour 56.1–56.9 fps** and **intro 56.8–57.6** — GPU-bound full-screen post passes at DPR 1.5 during the 60 fps film/pour (options: DPR 1.25 only while the pour/film runs, or bloom at half resolution). **Start-up tasks > 150 ms** behind the poster/cover: React commit of the canvas mount (LoAF MessagePort 351–594 ms), one object's texture/buffer upload render (“upload Mesh” 161–181 ms), the stage idle callback in night-sections (174–182 ms), unattributed ~90–115 ms; env prefilter 53–78 ms, first frame 51–57 ms (was 266–322). Ready 3.4–3.9 s (was 2.4–2.8 s before the idle split). Options: split uploads per texture, create the canvas/R3F root outside the React commit, cheaper men's environment prefilter.
- P10 (from P04): production nginx keeps the gzip + immutable /build/ caching from docker/nginx/default.conf.

## Deviations from spec (must be approved)
- **P04 — needs Ali:** PLAN P04 DoD "Lighthouse mobile ≥ 90 performance" not met: **81 (AR) / 84 (EN)** with a11y/best practices/SEO 100. Measured LCP is 208 ms (phone 4×), within ~+20 % of the P01d night lab; the simulated score is held down by the frozen type system (5 woff2, 194 KB) and the LOW stills in the SSR HTML. Proposed: accept for P04, close in P09 (Options in Later).
- **P04 — needs Ali:** the approved P01d budget "LCP no worse than P01c" (176 ms phone / 184 ms desktop, P01D-GATE §R4.4) is **missed by the store home**: phone AR 208 ms (+18 %), desktop AR 224 ms (+22 %), desktop EN 272 ms (+48 %; its runs split into two groups ≈ 196 vs ≈ 272–296 ms — not diagnosed; a late swap of the Latin display font re-recording LCP would fit). Cause measured so far: TTFB +33 ms (real DB data + bigger SSR) and the larger first-paint DOM (already cut from 324 ms with content-visibility). Phone INP max 200 ms = at the < 200 limit (median 120). CLS and the 3D chunk (402 KB ≤ 450) pass.
- P04 (Ali's instruction): screenshots compared to the P01d close stills, not P01b; the hero is the live night scene, not a static P01b hero.
- P01b / Two Boxes — **approved by Ali 2026-11-03** (recorded in DESIGN.md §4/§9):
  - DESIGN §9 says a panel *widens* on hover/focus → built as a whole-panel link whose bottles lift (layout-stable, transform-only motion).
  - DESIGN §4 says mobile panels *stack* with the spine band between → built side by side with the spine band below, so products reach the first viewport at 390 (critic round 1).
- P01c (accepted with the owner's P01c/P01d approval 2026-11-15; P01d r4 night page beats the P01c LCP): LCP regression +14–21% (budget ≤ 10%) and mobile long tasks (budget none > 50 ms; baseline already had 2) — see "P01c budget results".
- P01c: Motion AI Kit installed by hand instead of the interactive `npx motion-ai` (TTY required; free `motion` MCP only).
- Linting: Vite+ (`vp check` = Oxlint + Oxfmt, type-aware) instead of ESLint; `npm run lint` → `vp check`, `npm run types` → `tsc --noEmit`. Approved by Ali 2026-11-03. Formatter ignores *.md, docs/, prompts/, .claude/, .ai/, boost.json.
