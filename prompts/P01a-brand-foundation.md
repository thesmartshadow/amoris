<!--
MODEL: opus   EFFORT: xhigh
START:  /model opus   then   /effort xhigh
MODE:   Plan mode first
SKILLS: frontend-design (plugin), amoris-ui (project)
BRANCH: phase/01a-brand
-->

# P01a — Brand foundation (logo, tokens, type) — precision before creativity

Read `CLAUDE.md`, `docs/DESIGN.md` (all, carefully), `docs/SPEC.md` §2, and open `docs/packaging-reference.png` and anything in `docs/brand/`. Load the `frontend-design` and `amoris-ui` skills.

Context: the client has an existing identity but today we only have a **raster mockup of the packaging** (no vector logo, no product photos). This phase turns that mockup into precise digital brand assets. No pages, no layout exploration yet.

## Step 1 — Analysis (report, no code)
ultrathink about the identity before answering:
- Describe the monogram and wordmark geometry precisely: stroke widths relative to height, angles of each triangle leg, how the two "A" shapes interlock, the feet, the frame proportions, letter-by-letter notes on the wordmark (A without crossbar, M with inner V, R, I, S), the "·FRAGRANCE·" tracking and middots.
- Re-measure colors and the pinstripe (angle, period, contrast) with a script (Python/Pillow or sharp) on clean patches; compare with DESIGN.md §1 and explain any differences. Note that the source is a screen mockup.
- Propose 3 font pairings (Arabic display + Arabic text + Latin display + Latin text) from DESIGN.md §5 candidates or better free alternatives, with reasons tied to the monogram's geometry, file-size cost, and Arabic quality (joining, kashida behavior, digit design, weight range).
Wait for my answer.

## Step 2 — Build
1. **Logo SVGs** reconstructed from geometry (not auto-trace): `Monogram`, `MonogramFramed`, `Wordmark`, `Lockup` (framed monogram + wordmark + ·FRAGRANCE·). Clean paths, `currentColor`, viewBox tight, React components + raw SVGs in `resources/brand/`. Generate an overlay diff (SVG rendered over the raster at 400%) and save to `docs/design/logo-overlay.png`; iterate until edges align. Favicon set and OG fallback from the monogram.
2. **Tokens**: finalize `resources/css/tokens.css` from DESIGN.md §2 with the measured values, map into Tailwind v4 `@theme` (colors, radius, durations, easings, fonts). Write a contrast table (every text/background pair we will use) into DESIGN.md §1.
3. **Pinstripe** utility (`.field-navy`, `.field-wine` with the stripe at measured angle/period, opacity token) and the **foil** material utility (gradient + optional sheen keyframe that only runs on hover/focus).
4. **Type specimens** for each shortlisted pairing in a dev-only page: headings, body paragraph, product card text, price list with IQD in both digit styles, mixed Arabic sentence with Latin brand names (e.g. «عطر Sauvage من Dior بحجم 100 مل»), middot labels, small text at 12–14px. Self-host shortlisted fonts (subset Arabic + Latin).
5. **Placeholder bottles**: 3–4 original SVG silhouettes (different bottle shapes), clearly placeholders, usable on gender-tinted backdrops.

## Verify
- Playwright screenshots of the specimen page and logo page (390 and 1440, AR/EN) into `docs/design/screens/p01a/`. Look at them yourself and fix issues first.
- Design guard clean. Update DESIGN.md §1–§2, §5 shortlist, §13 status; PROGRESS.md: logo marked "reconstruction — pending client approval".
- Present: overlay image, contrast table, specimens. Wait for my choice of font pairing.
