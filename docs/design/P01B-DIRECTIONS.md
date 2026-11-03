# P01b — Design directions (Step 1)

The shop's real job on the home page: let a customer in Babil choose رجالي / نسائي / للجنسين and reach a bottle in one or two taps, in Arabic first. Every direction below is judged on that, then on how directly it comes from the box (DESIGN.md §1).

Legend for wireframes (RTL: start = right): `▓` navy field · `▒` wine field · `│` foil hairline · `◇` monogram · `·x·` middot label · `[ ]` button.

---

## 1. The Two Boxes (الصندوقان)

**Idea.** The page *is* the two boxes laid side by side: a navy panel (رجالي) and a wine panel (نسائي) joined by the foil spine that carries the monogram and للجنسين. Choosing a panel is choosing a collection — the brand's packaging becomes the store's primary navigation.

**Desktop (≥1024, spine grid 13:3:13):**
```
┌──────────────────────── header band (navy) ───────────────────────┐
│ السلة  الحساب  EN  بحث        AMORIS        رجالي نسائي للجنسين   │
├──────────────────────────┬──────┬─────────────────────────────────┤
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒│  ◇   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│▒  ·نسائي·                 │  │   │▓  ·رجالي·                       │
│▒  عطور نسائية             │ ٠١   │▓  عطور رجالية                   │
│▒  [تصفّح النسائي]          │  │   │▓  [تصفّح الرجالي]                │
│▒      ⌂ ⌂ ⌂ (3 bottles)   │للجنسين│▓      ⌂ ⌂ ⌂                     │
└──────────────────────────┴──────┴─────────────────────────────────┘
```
(RTL: the men's panel sits at the start/right, as on the box's front face.) Each panel is one link; hover/focus lifts its featured bottles. The spine is drawn as the box's fold (two foil fold lines, the tuck-slot dieline rectangles) and carries «للجنسين» as a full button. At 390 the two boxes sit side by side with the spine as a band below, so products reach the first viewport.

**Mobile (390):** the two boxes sit side by side (رجالي at the start), compact (label, title, button; bottles hidden), with the spine as a band below carrying the monogram, «للجنسين» and the index — so the first products appear in the first viewport.
```
┌─ header ───────────────────────┐
│▓ ·رجالي·        │▒ ·نسائي·      │
│▓ عطور رجالية    │▒ عطور نسائية  │
│▓ [تصفّح الرجالي] │▒ [تصفّح النسائي]│
├◇──── [للجنسين] ──────── 01 ─────┤  ← spine band (fold lines in foil)
│ 02 ◇ ───────────── عرض الكل      │  ← paper: new arrivals
│ وصل حديثاً                        │
│ [featured card ……………………………… ] │
```
**Devices:** both fields + pinstripe, foil spine hairline, monogram, middot labels, section index `٠١` on the spine. **Foil budget (measured, critic round 1):** ≈1.2% at 1440; at 390 the CTAs are bordered (no fill) to stay well under 5%.
**Motion moment:** the monogram line-draw on the spine (once); hover/focus lifts the panel's bottles (transform only). **Reduced:** static monogram, no lift.
**Risks:** two heavy dark fields above the fold can feel closed → keep the paper (ivory) catalogue immediately below; featured bottles depend on real photos → placeholders sized on a fixed 4:5 frame so the swap is safe; Arabic heading on dark fields needs ivory text at ≥ 13:1 (ok).

## 2. Unfold (الانفتاح)

**Idea.** First visit opens on the closed box — navy, pinstripe, framed monogram — which unfolds along the spine to reveal the heading and the three collections. A one-time editorial moment that tells the customer this shop has its own identity.

**Desktop:**
```
 load:  ┌▓▓▓▓▓▓▓▓▓▓▓▓▓│ ◇ │▓▓▓▓▓▓▓▓▓▓▓▓▓┐   closed box, framed monogram on the spine
 open:  ┌▓▓▓▓▓▓│ ivory: عطور مختارة من دور عالمية │▓▓▓▓▓▓┐
        │      │ [رجالي] [نسائي] [للجنسين]           │      │
        └──────┴──────────────────────────────────────┴──────┘
```
**Mobile:** the box opens vertically (top/bottom flaps), then a stacked list of the three collections.
**Devices:** closed box, pinstripe, framed monogram, the fold line, dieline crop ticks on the opened panel. **Foil budget:** ≈ 2%.
**Motion moment:** clip-path unfold ≤ 900ms, once per session. **Reduced:** the opened state renders directly.
**Risks:** the opened state is the real page — if the unfold is the idea, the static page is weaker; must never delay LCP (heading is server-rendered, unfold is decoration only).

## 3. Monogram Object (المونوغرام)

**Idea.** A navy field with the monogram as a sculptural foil object on the spine axis, minimal type, the three collections as a quiet row below. The brand mark carries the page; P8 can make it 3D.

**Desktop:**
```
┌▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓┐
│▓  عطور من دور عالمية  │        ◇◇◇ (large)     ▓│
│▓  ·رجالي· ·نسائي· ·للجنسين·                   ▓│
└───────────────────────┴────────────────────────┘
```
**Mobile:** monogram on top (≈ 40vh), heading and collection row below.
**Devices:** monogram, frame, pinstripe, middots. **Foil budget:** the large monogram ≈ 4–5% — at the limit.
**Motion moment:** monogram line-draw (≤1.2s, once). **Reduced:** static monogram.
**Risks:** closest to the generic "logo on dark hero" pattern; men/women choice is secondary, which works against the shop's job; foil budget tight.

---

## Choice

**The Two Boxes**, with the monogram line-draw on its spine as the single load moment. It is the only direction where the identity *is* the navigation: the customer's first decision (رجالي / نسائي / للجنسين) is the box itself, which makes it both the most useful and the least likely to be mistaken for another store. Unfold is kept as option B (its first-visit unfold could later be layered onto Two Boxes); Monogram Object is the weakest for the shop's job.

Autonomy-mode decision: all three heroes are built in the design lab for comparison (Step 2 says "for the directions I approve"); shared components (header, cards, size selector, price block, product header, shadcn restyles, empty cart) are built once and shown under the recommended direction.
