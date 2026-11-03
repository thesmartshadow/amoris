# Phase 1 — Design gate (identity system before pages)

Read CLAUDE.md, docs/DESIGN.md (all), docs/SPEC.md §2–3 and look at docs/packaging-reference.png and every image in docs/brand/ (logo files and product photos I added).
If the frontend-design skill is available, load it and follow it.

Context: AMORIS is a premium perfume retailer in Babil, Iraq selling many brands. The identity already exists (navy + wine boxes, copper-gold foil, diagonal pinstripe texture, interlocking double-"A" monogram in a thin gold frame, geometric wordmark). The site must feel like opening that box: restrained, editorial, luxurious, Arabic-first. It must NOT look like a Shopify/shadcn template, and must NOT be busy with effects.

Task: Phase P1 only, per docs/PLAN.md and DESIGN.md §9.

Step 1 — Analysis (no code yet). Tell me:
- exact colors you sampled from the logo/packaging files and the contrast ratios of gold/ivory on navy/wine;
- 2 font pairings (Arabic display + body, Latin display + body) with reasons and file-size cost;
- 3 distinct home hero directions (one paragraph each + rough layout sketch in ASCII), all based on the packaging motifs (fold/unfold panels, pinstripe, monogram line-draw, gold frame). One must be calm/minimal, one editorial, one bolder.
Wait for my choices.

Step 2 — Build `/design-lab` (local env only, not routed in production) with: tokens, type specimen AR/EN with mixed AR text + Latin brand names and IQD prices, SVG logo + monogram components, monogram line-draw animation (reduced-motion safe), the chosen hero direction(s) mobile + desktop, product card in states men/women/unisex/discounted/out-of-stock using the real product photos, product page header, restyled shadcn button/input/select/sheet.

Step 3 — Write a Playwright script that captures 390×844 and 1440×900 screenshots in AR and EN into docs/design/screens/, and also one run with `reducedMotion: 'reduce'`. Show me the screenshots, critique them yourself honestly (hierarchy, spacing, RTL issues, anything template-looking), fix, and re-capture.

Stop when I approve. Then freeze final values into resources/css/tokens.css and update DESIGN.md §2–3 with the final tokens and fonts. Commit.
