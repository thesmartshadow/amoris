<!--
MODEL: fable (if available on your plan; otherwise opus)   EFFORT: xhigh
START:  /model fable   (or /model opus)   then   /effort xhigh
MODE:   Plan mode first
SKILLS: frontend-design, amoris-ui · AGENT: design-critic · OPTIONAL: Impeccable /critique
BRANCH: phase/01b-design
-->

# P01b — Design directions (hard gate ★)

Read `CLAUDE.md`, `docs/DESIGN.md` (all), `docs/SPEC.md` §2–§5, the P01a results in `docs/design/` and `docs/PROGRESS.md`. Load `frontend-design` and `amoris-ui`.

## Who you are in this phase
You are the lead designer-developer of a small, serious studio. The client sells many perfume brands from a shop in Babil and wants a website that feels like their own packaging — not like an AI-generated template, not like the generic black-and-gold "luxury" look. You are judged on whether a real designer would believe a human studio made this.

## Step 1 — Directions (no code)
ultrathink. For each of the three directions in DESIGN.md §9 (The Two Boxes, Unfold, Monogram Object):
- the idea in two sentences and how it serves the shop's real job (help a customer pick men/women/unisex and find a bottle fast);
- desktop and mobile layout as ASCII wireframes (Arabic RTL), including the spine;
- exactly which packaging devices it uses and where; foil budget estimate;
- the one motion moment it relies on, and its reduced-motion version;
- risks (performance, Arabic typography, photo inconsistency) and how you'd mitigate them.
Then say which you'd choose and why. Wait for me.

## Step 2 — Build `/design-lab` (local env only; route not registered in production)
For the directions I approve (1–3):
- hero (desktop + mobile), header (expanded + compact), announcement bar;
- product card: men / women / unisex / discounted / out of stock / long Arabic name / long Latin brand name — with placeholder bottles;
- size selector (dieline style) with an unavailable size; price block (old/new, both digit styles);
- product page header (gallery + info in spine grid);
- restyled shadcn: button (primary/secondary/text), input, select, checkbox, sheet (cart drawer), dialog, toast;
- empty state for an empty cart (copy in AR + EN following DESIGN.md §3 voice).
All strings translated, no hard-coded copy in components. Monogram line-draw on the hero (once, reduced-motion safe).

## Step 3 — Critique loop
1. Playwright: 390×844 and 1440×900 × AR/EN × normal/reduced motion → `docs/design/screens/p01b/<direction>/`. Also one grayscale capture per direction.
2. Look at every screenshot yourself; list what you'd change; change it.
3. Run the `design-critic` subagent on the screenshots. Apply its fixes. Repeat until it returns APPROVE (max 3 rounds; if not approved after 3, show me the disagreements).
4. Present to me: the screenshots per direction side by side, the critic's final report, and your recommendation.

## After my approval
- Freeze tokens and fonts; update DESIGN.md (chosen direction, final values, component specs that changed).
- Remove the rejected directions' code (keep their screenshots).
- Record the approval in PROGRESS.md (date, direction, notes). Add the ◆ photo gate as an open item.
