<!--
Run whenever real product photos arrive (≥ 12 photos from ≥ 4 brands). Can run between any phases after P01b.
MODEL: opus   EFFORT: high
SKILLS: amoris-ui · AGENT: design-critic
BRANCH: design/photo-gate
-->

# ◆ Photo gate — validate the design with real product photos

Read `docs/DESIGN.md` §8 and §12. Real photos are in `docs/brand/products/`.

1. Inventory the photos: dimensions, background (white / transparent / colored / lifestyle), angle, crop, quality. Report which ones fail the requirements in DESIGN.md §12 and what to ask the client for.
2. Replace placeholders in `/design-lab` (or the live grid if P05 is done) with the real photos across men/women/unisex cards and the product page header.
3. Screenshot 390/1440 × AR/EN. Judge consistency of the grid: backdrop tint, floor shadow, framing, image scale/padding per bottle shape.
4. Adjust only tokens/component parameters (backdrop tint %, shadow, image padding, object-fit/position rules, optional per-product "image scale" field in admin if bottle sizes vary wildly — propose before adding). No redesign.
5. `design-critic` pass. Update DESIGN.md §8/§12 and PROGRESS.md (gate closed).
