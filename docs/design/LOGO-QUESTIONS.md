# Logo reconstruction — open questions for the client

**Status: reconstruction — pending the client's original vector file.** Built from `docs/packaging-reference.png` (a JPEG screen mockup, ≈5.75 px/mm; the monogram is ≈96 px tall, the wordmark caps ≈32 px). Geometry and every constant: `scripts/brand/logo.py`. Evidence: `docs/design/logo-overlay.png` (raster · raster + SVG edges · SVG), agreement on the raster grid: monogram IoU 0.673, wordmark 0.665, wordmark + tagline ≈0.58, framed lockup ≈0.49 (the ceiling is limited by blur on 1–5 px strokes).

Rule applied: where the raster is ambiguous, the simpler interpretation was built. Each item below is a question for the original file.

| # | Element | What the raster shows | Built as | Ask |
|---|---|---|---|---|
| 1 | Monogram inner strokes | measured 58–61° vs outer legs 64° (±4° at this resolution) | parallel to the outer legs, 64° | Are the inner strokes exactly parallel to the outer legs? |
| 2 | Monogram feet vs legs | feet read 3.5–4 px thick, legs 4.5–5.4 px | one stroke weight (0.05 H) everywhere | One weight, or thinner feet? |
| 3 | Marks under the feet | 1-px ticks under each foot bar | read as the inner legs' ends (design-critic round 1); inner legs now run to the base | Do the inner legs reach the base line? |
| 4 | Inner leg ends | legs reach the base | cut flush with the base line (IoU 0.677 vs 0.673 for a perpendicular end above it) | Flush with the base, or a perpendicular end? |
| 5 | Frame line | ≈ 0.6 × monogram stroke, ratio 1 : 1.452 | as measured | Exact line weight and ratio |
| 6 | Wordmark A angle | box 1.11 C ⇒ legs ≈ 61° | 61° (not the monogram's 64°) | Same angle as the monogram? |
| 7 | Wordmark A inner stroke | short stroke parallel to the left leg from ≈ 0.41 C, plus a left foot | stroke + foot bar (monogram device) | Confirm construction |
| 8 | Wordmark M | stems read thinner (≈ 0.85 stroke); diagonals meet at ≈ 0.35 C and continue as a short wedge to 0.14 C | as described | Exact centre construction |
| 9 | Wordmark O | ring 1.20 C wide, slight overshoot | ellipse ring | Circle or ellipse? |
| 10 | Wordmark R | rectangular bowl, straight leg from the bowl's middle | square bowl corners | Chamfered or square bowl corners? |
| 11 | Wordmark I | top may be cut diagonally / pointed | flat top | Flat or angled top? |
| 12 | Wordmark S | ends look cut diagonally; spine angle unclear | horizontal ends, diagonal spine | Exact S construction |
| 13 | ·FRAGRANCE· letterforms + spacing | light geometric caps; the A may have no crossbar; gaps look slightly uneven | Josefin Sans 400 outlines (400 fits better than 300), uniform tracking between the measured middots (IoU 0.304; raw measured centres 0.342 but uneven, kept as option B `TAG_SPACING='centers'`) | Which typeface (or drawing) is it, and its tracking? |
| 14 | ·FRAGRANCE· colour | looks paler/greyer than AMORIS on the mockup | same foil colour | Same foil, or a second ink? |
| 15 | Middots | round, ≈ 0.29 of the tagline cap, centred on cap height | round, 0.25 cap | Round or square dots? |

When the vector arrives: replace the generated SVGs and `resources/js/components/brand/logo-paths.ts` from it, keep the component API (`Monogram`, `MonogramFramed`, `Wordmark`, `WordmarkFragrance`, `Lockup`).

Not adopted from design-critic round 1: "outer feet 2–3 px too short" — the refit puts the foot end at 0.204 H, matching the pixel map (foot ends at x = 319 px).
