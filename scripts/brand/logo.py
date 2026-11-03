#!/usr/bin/env python3
"""AMORIS logo reconstruction (P01a).

RECONSTRUCTION — pending the client's original vector file.

The monogram and wordmark are rebuilt from geometry measured on
docs/packaging-reference.png (a screen mockup, ~5.75 px/mm), never auto-traced.
Every shape comes from the constants below; `fit` re-measures them against the
raster, `build` writes the SVGs and the TS path module, `overlay` renders the
SVG over the raster at 400% as evidence.

    python3 -I scripts/brand/logo.py fit       # print fitted constants
    python3 -I scripts/brand/logo.py build     # resources/brand/*.svg + logo-paths.ts
    python3 -I scripts/brand/logo.py overlay   # docs/design/logo-overlay.png
    python3 -I scripts/brand/logo.py icons     # public/ favicons, touch/PWA icons, OG fallback

Requires: numpy, Pillow, scipy (fit), rsvg-convert (overlay).
"""

from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RASTER = ROOT / 'docs/packaging-reference.png'

# ---------------------------------------------------------------------------
# Constants. Angles in degrees; lengths relative to the stated unit.
# ---------------------------------------------------------------------------
LEG_ANGLE = 64.0            # every diagonal of the monogram and the A/M, from horizontal
MONO_STROKE = 0.05          # monogram stroke / monogram height H
MONO_CROSS = 0.250           # inner crossing (centerline) height / H
MONO_FOOT_END = 0.204       # foot inner end, distance from centre / H
MONO_INNER_END = 0.065      # inner legs' centreline end height / H (when cut perpendicular)
MONO_INNER_CUT = 'perp'     # 'baseline': inner legs run to the base, cut flush with it; 'perp': square end above the base

FRAME_RATIO = 1.452         # frame outer height / width
FRAME_STROKE = 0.6          # frame line / monogram stroke
FRAME_W = 1.558             # frame outer width / monogram H (raster 155 px / 99.5 px)
FRAME_PAD_TOP = 0.282       # frame top edge to monogram apex tip / H
LOCK_CAP = 0.171            # lockup wordmark cap / H (raster 17 px)
LOCK_WORD_BASE = 1.674      # frame top to lockup wordmark baseline / H
TAG_GAP = 0.61              # wordmark baseline to tagline cap top / C
TAG_FONT = 'resources/fonts/josefin-sans/josefin-sans-latin-100-700.woff2'
TAG_WGHT = 400              # fitted against the raster tagline
# measured centres (raster px) of · F R A G R A N C E · on the large navy tagline; each glyph is
# placed by its bounding-box centre (critic round 1: uniform tracking drifted by up to a stem)
TAG_SPACING = 'tracked'     # 'tracked': uniform letter-spacing on font advances; 'equal-gaps': even visible gaps between glyph boxes, spanning the measured middots; 'centers': raw measured centres
TAG_CENTERS_PX = [706.0, 718.0, 736.5, 758.5, 779.5, 799.5, 823.0, 846.5, 866.5, 887.0, 902.5]

CAP_STROKE = 0.167          # wordmark stroke / cap height C
CAP_TRACK = 0.22            # space between letters / C
A_INNER_TOP = 0.413          # A inner stroke top (centreline) height / C
A_GAP = 0.080
A_ANGLE = 61.0              # A legs: the raster A box (1.11 C) implies ~61°, not the monogram's 64°                # A gap between left leg and inner stroke (horizontal) / C
M_CROSS = 0.352              # M diagonal meeting height / C
M_LOWER_END = 0.136          # M lower wedge end height / C
O_WIDTH = 1.200              # O outer width / C
R_WIDTH = 1.046              # R width / C
R_BOWL = 0.52               # R bowl bottom (centreline) height from top / C
S_WIDTH = 1.077              # S width / C
I_TOP_CUT = 0.0             # I top cut angle (0 = flat; raster ambiguous, see LOGO-QUESTIONS.md)

M_WIDTH = 1.108              # M width / C
M_STEM = 0.846               # M stem weight / stroke (raster stems read thinner)
LETTER_X = [0.0, 1.2613, 2.5533, 3.9069, 5.1681, 5.5065]             # fitted left edges of A M O R I S / C (None = from CAP_TRACK)

TAG_CAP = 0.43              # ·FRAGRANCE· cap height / C
TAG_STROKE = 0.12           # its stroke / its own cap height
TAG_SPAN = 0.94             # its total width (incl. middots) / AMORIS width


Pt = tuple[float, float]


class Hole(list):
    """A polygon that cuts a hole (frame inside, O counter). Everything else is filled."""


def _area(poly: list[Pt]) -> float:
    return sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))) / 2


def oriented(poly: list[Pt]) -> list[Pt]:
    """Filled shapes counter-clockwise (y up), holes clockwise, so SVG nonzero fill never cancels overlaps."""
    want_ccw = not isinstance(poly, Hole)
    pts = list(poly)
    return pts if (_area(pts) > 0) == want_ccw else pts[::-1]


def _isect(p: Pt, d: Pt, q: Pt, e: Pt) -> Pt:
    """Intersection of lines p + t*d and q + u*e."""
    den = d[0] * e[1] - d[1] * e[0]
    t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den
    return (p[0] + t * d[0], p[1] + t * d[1])


def thick_polyline(pts: list[Pt], w: float) -> list[Pt]:
    """Outline of an open polyline of width w: mitred joins, square (butt) ends."""
    h = w / 2
    dirs, norms = [], []
    for a, b in zip(pts, pts[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy)
        dirs.append((dx / n, dy / n))
        norms.append((-dy / n, dx / n))
    sides = []
    for sgn in (1, -1):
        side = [(pts[0][0] + sgn * h * norms[0][0], pts[0][1] + sgn * h * norms[0][1])]
        for i in range(1, len(pts) - 1):
            p1 = (pts[i][0] + sgn * h * norms[i - 1][0], pts[i][1] + sgn * h * norms[i - 1][1])
            p2 = (pts[i][0] + sgn * h * norms[i][0], pts[i][1] + sgn * h * norms[i][1])
            side.append(_isect(p1, dirs[i - 1], p2, dirs[i]))
        side.append((pts[-1][0] + sgn * h * norms[-1][0], pts[-1][1] + sgn * h * norms[-1][1]))
        sides.append(side)
    return sides[0] + sides[1][::-1]


def stroke_between_lines(p: Pt, d: Pt, w: float, start_line: tuple[Pt, Pt], end_line: tuple[Pt, Pt]) -> list[Pt]:
    """Straight stroke along p + t*d of width w, its two ends cut along the given lines."""
    n = (-d[1], d[0])
    h = w / 2
    left = (p[0] + h * n[0], p[1] + h * n[1])
    right = (p[0] - h * n[0], p[1] - h * n[1])
    return [_isect(left, d, *start_line), _isect(left, d, *end_line), _isect(right, d, *end_line), _isect(right, d, *start_line)]


def horiz(y: float) -> tuple[Pt, Pt]:
    return ((0.0, y), (1.0, 0.0))


# ---------------------------------------------------------------------------
# Glyphs. Coordinates: x right, y UP, origin at the baseline (bottom of the
# shape). Monogram unit = height H = 1; wordmark unit = cap height C = 1.
# ---------------------------------------------------------------------------
def monogram(p: dict | None = None) -> tuple[list[list[Pt]], float]:
    """Returns (polygons, width) for a monogram of height 1, centred on x = 0."""
    p = {**dict(cross=MONO_CROSS, foot_end=MONO_FOOT_END, inner_end=MONO_INNER_END), **(p or {})}
    w = MONO_STROKE
    t = math.radians(LEG_ANGLE)
    half_apex = math.radians(90 - LEG_ANGLE)
    apex_c = 1 - (w / 2) / math.sin(half_apex)          # centreline apex below the mitre tip
    corner = (apex_c - w / 2) / math.tan(t)             # centreline corner |x| at the foot line
    outer = thick_polyline([(-p['foot_end'], w / 2), (-corner, w / 2), (0.0, apex_c), (corner, w / 2), (p['foot_end'], w / 2)], w)
    polys = [outer]
    # inner Λ: apex on the axis at `cross`, legs parallel to the outer legs; each leg
    # continues up through the apex until it meets the opposite outer leg's outer edge.
    outer_tip = (0.0, 1.0)
    for sgn in (1, -1):                                  # +1: leg running down-left (parallel to the left outer leg)
        d = (-sgn * math.cos(t), -math.sin(t))
        opp_edge_dir = (sgn * math.cos(t), -math.sin(t))   # the opposite outer leg's outer edge, from the tip
        # square end: perpendicular cut through the centreline point at height inner_end
        y0 = p['inner_end']
        x0 = -sgn * (p['cross'] - y0) / math.tan(t)
        perp = (-d[1], d[0])
        end_cut = horiz(0.0) if p.get('inner_cut', MONO_INNER_CUT) == 'baseline' else ((x0, y0), perp)
        poly = stroke_between_lines((0.0, p['cross']), d, w, (outer_tip, opp_edge_dir), end_cut)
        polys.append(poly)
    width = 2 * (corner + (w / 2) / math.tan(math.radians(LEG_ANGLE / 2)))
    return polys, width


def monogram_lines() -> tuple[list[list[Pt]], float, float]:
    """Centrelines of the monogram (same constants as `monogram`) for the line-draw animation.
    Returns (polylines in H units centred on x = 0, stroke width, total width)."""
    w = MONO_STROKE
    t = math.radians(LEG_ANGLE)
    apex_c = 1 - (w / 2) / math.sin(math.radians(90 - LEG_ANGLE))
    corner = (apex_c - w / 2) / math.tan(t)
    outer = [(-MONO_FOOT_END, w / 2), (-corner, w / 2), (0.0, apex_c), (corner, w / 2), (MONO_FOOT_END, w / 2)]
    lines = [outer]
    for sgn in (1, -1):
        # from where the inner leg meets the opposite outer leg's centreline, down to its end
        top_y = (apex_c + MONO_CROSS) / 2                     # centreline intersection with the opposite leg
        top_x = sgn * (top_y - MONO_CROSS) / math.tan(t)
        end_y = MONO_INNER_END if MONO_INNER_CUT == 'perp' else 0.0
        end_x = -sgn * (MONO_CROSS - end_y) / math.tan(t)
        lines.append([(top_x, top_y), (end_x, end_y)])
    _, width = monogram()
    return lines, w, width


def frame() -> tuple[list[list[Pt]], float, float]:
    """Hairline rectangle (outer + Hole); returns (polygons, width, height) in monogram units."""
    fw = FRAME_W
    fh = fw * FRAME_RATIO
    s = MONO_STROKE * FRAME_STROKE
    outer = [(0, 0), (fw, 0), (fw, fh), (0, fh)]
    inner = Hole([(s, s), (fw - s, s), (fw - s, fh - s), (s, fh - s)])
    return [outer, inner], fw, fh


def glyph_A(p: dict) -> tuple[list[list[Pt]], float]:
    """Λ without crossbar (64° legs, mitred apex) + a left foot + an inner stroke parallel
    to the left leg (the monogram's inner-stroke device), ending on the foot."""
    w, t = p['stroke'], math.radians(A_ANGLE)
    apex_c = 1 - (w / 2) / math.sin(math.radians(90 - A_ANGLE))
    cx = 1 / math.tan(t)                                 # outer edges reach the baseline at 0 and 2*cx
    axis = ((cx, 0.0), (0.0, 1.0))
    down_left, down_right = (-math.cos(t), -math.sin(t)), (math.cos(t), -math.sin(t))
    left = stroke_between_lines((cx, apex_c), down_left, w, axis, horiz(0.0))
    right = stroke_between_lines((cx, apex_c), down_right, w, axis, horiz(0.0))
    # inner stroke: the left leg's centreline shifted right by a_gap + one stroke width
    shift = p['a_gap'] + w / math.sin(t)
    top = (cx - (apex_c - p['a_inner']) / math.tan(t) + shift, p['a_inner'])
    perp = (-down_left[1], down_left[0])
    inner = stroke_between_lines(top, down_left, w, (top, perp), horiz(w))
    foot_end = top[0] - (p['a_inner'] - w) / math.tan(t) + (w / 2) / math.sin(t)
    foot = [(0.0, 0.0), (foot_end, 0.0), (foot_end, w), (w / math.tan(t), w)]
    return [left, right, inner, foot], 2 * cx


def glyph_M(p: dict) -> tuple[list[list[Pt]], float]:
    w = p['stroke']
    width = p['m_width']
    sw = w * p['m_stem']
    stems = [
        [(0, 0), (sw, 0), (sw, 1), (0, 1)],
        [(width - sw, 0), (width, 0), (width, 1), (width - sw, 1)],
    ]
    mid = width / 2
    cross = p['m_cross']
    low = p['m_low']
    # diagonals from the stems' tops to the centre, continuing as a short lower wedge
    left = stroke_between_lines((w / 2, 1 - w / 2), _unit((mid - w / 2, cross - (1 - w / 2))), w, horiz(1.0), horiz(low))
    right = stroke_between_lines((width - w / 2, 1 - w / 2), _unit((mid - (width - w / 2), cross - (1 - w / 2))), w, horiz(1.0), horiz(low))
    return stems + [left, right], width


def _unit(v: Pt) -> Pt:
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n)


def _ellipse_ring(cx: float, cy: float, rx: float, ry: float, w: float, n: int = 96) -> list[list[Pt]]:
    outer = [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
    inner = Hole((cx + (rx - w) * math.cos(2 * math.pi * i / n), cy + (ry - w) * math.sin(2 * math.pi * i / n)) for i in range(n))
    return [outer, inner]


def glyph_O(p: dict) -> tuple[list[list[Pt]], float]:
    width = p['o_width']
    over = 0.03                                          # optical overshoot of round letters
    return _ellipse_ring(width / 2, 0.5, width / 2, 0.5 + over, p['stroke'] * 1.05), width


def glyph_R(p: dict) -> tuple[list[list[Pt]], float]:
    w, width = p['stroke'], p['r_width']
    bowl_y = 1 - R_BOWL                                  # centreline of the bowl's bottom bar
    stem = [(0, 0), (w, 0), (w, 1), (0, 1)]
    bowl = thick_polyline([(w / 2, 1 - w / 2), (width - w / 2, 1 - w / 2), (width - w / 2, bowl_y), (w / 2, bowl_y)], w)
    leg_top = (width * 0.5, bowl_y)
    leg = stroke_between_lines(leg_top, _unit((width - w / 2 - leg_top[0], -bowl_y)), w, horiz(bowl_y), horiz(0.0))
    return [stem, bowl, leg], width


def glyph_I(p: dict) -> tuple[list[list[Pt]], float]:
    w = p['stroke']
    return [[(0, 0), (w, 0), (w, 1), (0, 1)]], w


def glyph_S(p: dict) -> tuple[list[list[Pt]], float]:
    w, width = p['stroke'], p['s_width']
    top, bot, mid = 1 - w / 2, w / 2, 0.5
    path = [(width - w * 0.2, top), (w / 2, top), (w / 2, mid + w * 0.6), (width - w / 2, mid - w * 0.6), (width - w / 2, bot), (w * 0.2, bot)]
    return [thick_polyline(path, w)], width


def wordmark(p: dict | None = None) -> tuple[list[list[Pt]], float]:
    p = {**dict(stroke=CAP_STROKE, a_inner=A_INNER_TOP, a_gap=A_GAP, m_cross=M_CROSS, m_low=M_LOWER_END, track=CAP_TRACK,
               m_width=M_WIDTH, m_stem=M_STEM, o_width=O_WIDTH, r_width=R_WIDTH, s_width=S_WIDTH, xs=LETTER_X), **(p or {})}
    polys, x, right = [], 0.0, 0.0
    for i, g in enumerate((glyph_A, glyph_M, glyph_O, glyph_R, glyph_I, glyph_S)):
        shapes, width = g(p)
        if p['xs'] is not None:
            x = p['xs'][i]
        polys += [type(s)((px + x, py) for px, py in s) for s in shapes]
        right = x + width
        x += width + p['track']
    return polys, right


def tagline(width: float, cap: float, wght: float | None = None) -> list[list[Pt]]:
    """·FRAGRANCE· as outlines from TAG_FONT (instanced at wght), tracked to `width`, cap height `cap`.
    Middots are round, centred on the cap height, 0.25 cap across."""
    from fontTools.pens.basePen import BasePen
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    font = TTFont(ROOT / TAG_FONT)
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': wght or TAG_WGHT})
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    cap_units = font['OS/2'].sCapHeight or 700

    class Flatten(BasePen):
        def __init__(self, gs):
            super().__init__(gs); self.contours, self.cur = [], []
        def _moveTo(self, p): self.cur = [p]
        def _lineTo(self, p): self.cur.append(p)
        def _curveToOne(self, p1, p2, p3):
            p0 = self.cur[-1]
            for i in range(1, 9):
                t = i / 8; u = 1 - t
                self.cur.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
        def _closePath(self): self.contours.append(self.cur); self.cur = []
        _endPath = _closePath

    letters, x, advs = [], 0.0, []
    for ch in 'FRAGRANCE':
        g = gs[cmap[ord(ch)]]
        pen = Flatten(gs); g.draw(pen)
        letters.append((x, pen.contours)); advs.append(g.width)
        x += g.width
    k = cap / cap_units
    dot = 0.25 * cap
    polys = []
    centers = [(c - WORD_PLACE['x0']) / WORD_PLACE['C'] for c in TAG_CENTERS_PX] if TAG_CENTERS_PX else None
    if centers is None:                                  # uniform tracking across `width`
        gap = 0.25 * cap
        track = (width - 2 * (dot + gap) - x * k) / 8
        centers, cx = [dot / 2], dot + gap
        for a in advs:
            centers.append(cx + a * k / 2); cx += a * k + track
        centers.append(width - dot / 2)
    boxes = [(min(px for c in cs for px, _ in c) * k, max(px for c in cs for px, _ in c) * k) for _, cs in letters]
    if TAG_CENTERS_PX and TAG_SPACING == 'equal-gaps':
        left, right = centers[0] + dot / 2, centers[-1] - dot / 2      # inner edges of the middots
        inner = sum(b - a for a, b in boxes)
        g = (right - left - inner) / 10                                 # 10 gaps: dot|F R A G R A N C E|dot
        x = left + g
        for i, (a, b) in enumerate(boxes):
            centers[i + 1] = x + (b - a) / 2
            x += (b - a) + g
    if TAG_CENTERS_PX and TAG_SPACING == 'tracked':
        # uniform letter-spacing on the font's advances, first/last letter edges a fixed gap from the middots
        left, right = centers[0] + dot / 2, centers[-1] - dot / 2
        total_adv = sum(advs) * k
        lead, trail = boxes[0][0], advs[-1] * k - boxes[-1][1]                # sidebearings outside the ink
        t = (right - left - (total_adv - lead - trail)) / 10                     # tracking == middot gap
        x = left + t - lead
        for i, a in enumerate(advs):
            centers[i + 1] = x + (boxes[i][0] + boxes[i][1]) / 2
            x += a * k + t
    for i, (_, contours) in enumerate(letters):
        shift = centers[i + 1] - (boxes[i][0] + boxes[i][1]) / 2
        for c in contours:
            pts = [(px * k + shift, py * k) for px, py in c]   # pen coords are glyph-local
            # TrueType: outer contours clockwise (y up), counters counter-clockwise
            polys.append(Hole(pts) if _area(pts) > 0 else pts)
    for mx in (centers[0], centers[-1]):
        polys.append([(mx + dot / 2 * math.cos(2 * math.pi * j / 24), cap / 2 + dot / 2 * math.sin(2 * math.pi * j / 24)) for j in range(24)])
    return polys


# ---------------------------------------------------------------------------
# SVG output
# ---------------------------------------------------------------------------
def to_path(polys: list[list[Pt]], scale: float, ox: float, oy: float, height: float) -> str:
    """Polygons (y up) -> SVG path data (y down) with the given scale/offset."""
    out = []
    for poly in polys:
        pts = [((x + ox) * scale, (height - (y + oy)) * scale) for x, y in oriented(poly)]
        out.append('M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts) + ' Z')
    return ' '.join(out)


HEADER = '<!-- AMORIS — RECONSTRUCTION, pending the client\'s original vector. Generated by scripts/brand/logo.py; do not edit by hand. -->'


def svg(view_w: float, view_h: float, d: str, title: str) -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w:.2f} {view_h:.2f}" fill="currentColor" role="img" aria-label="{title}">\n'
            f'{HEADER}\n<path fill-rule="nonzero" d="{d}"/>\n</svg>\n')


def build_all() -> dict[str, tuple[float, float, str]]:
    """Returns name -> (viewBox w, viewBox h, path d). Unit: 1000 = monogram height / cap height."""
    U = 1000.0
    out = {}
    mpolys, mw = monogram()
    out['monogram'] = (mw * U, U, to_path(mpolys, U, mw / 2, 0, 1))
    fpolys, fw, fh = frame()
    mono_y = fh - FRAME_PAD_TOP - 1                      # monogram baseline inside the frame (y up)
    mono = [type(poly)((x + fw / 2, y + mono_y) for x, y in poly) for poly in mpolys]
    out['monogram-framed'] = (fw * U, fh * U, to_path(fpolys + mono, U, 0, 0, fh))
    wpolys, ww = wordmark()
    out['wordmark'] = (ww * U, U, to_path(wpolys, U, 0, 0, 1))
    tag = tagline(TAG_SPAN * ww, TAG_CAP)
    tag_y = -(TAG_GAP + TAG_CAP)                         # tagline baseline below the wordmark baseline (C units)
    tag_x = 0.0 if TAG_CENTERS_PX else (ww - TAG_SPAN * ww) / 2
    tagged = wpolys + [type(p)((x + tag_x, y + tag_y) for x, y in p) for p in tag]
    th = 1 - tag_y
    out['wordmark-fragrance'] = (ww * U, th * U, to_path(tagged, U, 0, -tag_y, th))
    # lockup = the box's front panel: frame + monogram + wordmark + tagline (raster proportions)
    c = LOCK_CAP
    wx = (fw - ww * c) / 2
    wy = fh - LOCK_WORD_BASE                             # wordmark baseline (y up from the frame bottom)
    words = [type(p)((wx + x * c, wy + y * c) for x, y in p) for p in tagged]
    out['lockup'] = (fw * U, fh * U, to_path(fpolys + mono + words, U, 0, 0, fh))
    return out


def write_outputs() -> None:
    shapes = build_all()
    brand = ROOT / 'resources/brand'
    brand.mkdir(parents=True, exist_ok=True)
    titles = {'monogram': 'AMORIS', 'monogram-framed': 'AMORIS', 'wordmark': 'AMORIS', 'wordmark-fragrance': 'AMORIS Fragrance', 'lockup': 'AMORIS Fragrance'}
    ts = ['// Generated by scripts/brand/logo.py — do not edit by hand.',
          '// AMORIS logo RECONSTRUCTION — pending the client\'s original vector file.', '',
          'export type LogoShape = { viewBox: string; d: string };', '']
    for name, (vw, vh, d) in shapes.items():
        (brand / f'{name}.svg').write_text(svg(vw, vh, d, titles[name]))
        const = ''.join(part.capitalize() for part in name.split('-'))
        ts.append(f"export const {const[0].lower() + const[1:]}: LogoShape = {{\n    viewBox: '0 0 {vw:.2f} {vh:.2f}',\n    d: '{d}',\n}};\n")
    lines, sw, mw = monogram_lines()
    U = 1000.0
    ds = ["M" + " L".join(f"{(x + mw / 2) * U:.2f} {(1 - y) * U:.2f}" for x, y in pl) for pl in lines]
    ts.append("// Centrelines for the monogram line-draw (stroke, square caps, mitred joins).")
    ts.append(f"export const monogramLines = {{\n    viewBox: '0 0 {mw * U:.2f} {U:.2f}',\n    strokeWidth: {sw * U:.2f},\n    paths: [\n" + ''.join(f"        '{d}',\n" for d in ds) + "    ],\n};\n")
    target = ROOT / 'resources/js/components/brand/logo-paths.ts'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text('\n'.join(ts))
    print('wrote', ', '.join(f'resources/brand/{n}.svg' for n in shapes), 'and', target.relative_to(ROOT))


# ---------------------------------------------------------------------------
# Raster fitting and overlay
# ---------------------------------------------------------------------------
NAVY_MONO = dict(x0=283, y0=390, x1=398, y1=500)        # region around the large navy monogram
NAVY_WORD = dict(x0=694, y0=288, x1=915, y1=330)        # region around the large navy wordmark
NAVY_LOCK = dict(x0=255, y0=358, x1=426, y1=599)        # framed lockup on the navy panel
NAVY_WORDTAG = dict(x0=690, y0=286, x1=919, y1=372)     # wordmark + ·FRAGRANCE· on the navy panel
NAVY_TAG = dict(x0=690, y0=338, x1=919, y1=372)         # tagline band only


def coverage(region: dict):
    import numpy as np
    from PIL import Image
    im = np.asarray(Image.open(RASTER).convert('RGB')).astype(float)
    r = im[region['y0']:region['y1'], region['x0']:region['x1']]
    field = np.array([0x17, 0x27, 0x46], float)
    foil = np.array([0xca, 0xa7, 0x8a], float)
    v = foil - field
    return np.clip(((r - field) @ v) / (v @ v), 0, 1)


def raster_polys(polys: list[list[Pt]], shape: tuple[int, int], to_px, ss: int = 8):
    """Rasterise polygons (even-odd per polygon list) to a coverage map at ss× supersampling."""
    import numpy as np
    from PIL import Image, ImageDraw
    h, w = shape
    img = Image.new('L', (w * ss, h * ss), 0)
    dr = ImageDraw.Draw(img)
    for poly in polys:
        pts = [to_px(x, y) for x, y in poly]
        dr.polygon([(x * ss, y * ss) for x, y in pts], fill=0 if isinstance(poly, Hole) else 255)
    a = np.asarray(img, float) / 255
    return a.reshape(h, ss, w, ss).mean((1, 3))


INNER_CUT_FIT = MONO_INNER_CUT


def fit() -> None:
    import numpy as np
    from scipy.optimize import minimize
    cov = coverage(NAVY_MONO)

    def model(v):
        cx, yb, H, cross, foot_end, inner_end = v
        polys, _ = monogram(dict(cross=cross, foot_end=foot_end, inner_end=inner_end, inner_cut=INNER_CUT_FIT))
        to_px = lambda x, y: (cx - NAVY_MONO['x0'] + x * H, yb - NAVY_MONO['y0'] - y * H)
        return raster_polys(polys, cov.shape, to_px)

    loss = lambda v: float(((model(v) - cov) ** 2).sum())
    v0 = [341.0, 492.8, 95.0, MONO_CROSS, MONO_FOOT_END, MONO_INNER_END]
    res = minimize(loss, v0, method='Nelder-Mead', options=dict(maxiter=1200, xatol=1e-3, fatol=1e-3))
    m = model(res.x)
    iou = float(np.minimum(m, cov).sum() / np.maximum(m, cov).sum())
    print('monogram fit:', dict(zip(['cx', 'base_y', 'H', 'cross', 'foot_end', 'inner_end'], [round(float(x), 4) for x in res.x])),
          f'loss={res.fun:.2f} IoU={iou:.3f}')

    covw = coverage(NAVY_WORD)
    # Letter boxes are measured, not fitted (columns with foil in the cap band; 32 px caps are too
    # coarse for a free fit of positions). Only glyph-internal parameters are fitted, within bounds.
    cols = (covw[6:36] > 0.35).any(0)
    runs, start = [], None
    for i, v in enumerate(list(cols) + [False]):
        if v and start is None: start = i
        if not v and start is not None: runs.append((start + NAVY_WORD['x0'], i - 1 + NAVY_WORD['x0'])); start = None
    print('letter boxes (px):', runs)
    x0 = runs[0][0]
    keys = ['base_y', 'C', 'stroke', 'a_inner', 'a_gap', 'm_cross', 'm_low', 'm_stem']

    def wmodel(v):
        q = dict(zip(keys, v))
        C = q['C']
        xs = [(r[0] - x0) / C for r in runs]
        widths = [(r[1] - r[0] + 1) / C for r in runs]
        polys, _ = wordmark(dict(stroke=q['stroke'], a_inner=q['a_inner'], a_gap=q['a_gap'], m_cross=q['m_cross'], m_low=q['m_low'],
                                 m_width=widths[1], m_stem=q['m_stem'], o_width=widths[2], r_width=widths[3], s_width=widths[5], xs=xs))
        to_px = lambda x, y: (x0 - NAVY_WORD['x0'] + x * C, q['base_y'] - NAVY_WORD['y0'] - y * C)
        return raster_polys(polys, covw.shape, to_px, ss=4)

    lw = lambda v: float(((wmodel(v) - covw) ** 2).sum())
    w0 = [325.7, 31.5, CAP_STROKE, A_INNER_TOP, A_GAP, M_CROSS, M_LOWER_END, M_STEM]
    bounds = [(324.5, 327), (29.5, 33), (0.14, 0.22), (0.30, 0.60), (0.05, 0.20), (0.30, 0.60), (0.05, 0.30), (0.6, 1.0)]
    rw = minimize(lw, w0, method='Powell', bounds=bounds, options=dict(maxiter=20000, xtol=1e-3, ftol=1e-5))
    mw = wmodel(rw.x)
    iouw = float(np.minimum(mw, covw).sum() / np.maximum(mw, covw).sum())
    q = dict(zip(keys, rw.x))
    print('wordmark fit:', {k: round(float(x), 4) for k, x in q.items()}, f'loss={rw.fun:.2f} IoU={iouw:.3f}')
    print('LETTER_X =', [round((r[0] - x0) / q['C'], 4) for r in runs])
    print('widths /C =', [round((r[1] - r[0] + 1) / q['C'], 4) for r in runs], 'x0 =', x0)


def overlay() -> None:
    """Render the SVGs (rsvg-convert) at raster scale ×4 and draw their edges over the raster."""
    import numpy as np
    from PIL import Image, ImageChops, ImageFilter
    out = ROOT / 'docs/design/logo-overlay.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    src = Image.open(RASTER).convert('RGB')
    tiles = []
    shapes = build_all()
    jobs = [  # (shape, region, placement in raster px: x of viewBox origin, y of top, px per viewBox unit)
        ('monogram', NAVY_MONO, *_mono_place(shapes['monogram'])),
        ('wordmark', NAVY_WORD, *_word_place(shapes['wordmark'])),
        ('wordmark-fragrance', NAVY_WORDTAG, *_word_place(shapes['wordmark-fragrance'])),
        ('lockup', NAVY_LOCK, *_lock_place(shapes['lockup'])),
    ]
    for name, region, ox, oy, ppu in jobs:
        vw, vh, d = shapes[name]
        z = 4
        crop = src.crop((region['x0'], region['y0'], region['x1'], region['y1'])).resize(
            ((region['x1'] - region['x0']) * z, (region['y1'] - region['y0']) * z), Image.NEAREST)
        tmp_svg = out.parent / f'.{name}-overlay.svg'
        W, H = crop.size
        tx, ty = (ox - region['x0']) * z, (oy - region['y0']) * z
        tmp_svg.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}">'
                           f'<path transform="translate({tx:.3f} {ty:.3f}) scale({ppu * z:.6f})" fill="#000" d="{d}"/></svg>')
        png = subprocess.run(['rsvg-convert', str(tmp_svg)], check=True, capture_output=True).stdout
        tmp_svg.unlink()
        from io import BytesIO
        mask = Image.open(BytesIO(png)).split()[-1]                      # alpha = rendered shape
        edge = ImageChops.subtract(mask.filter(ImageFilter.MaxFilter(3)), mask.filter(ImageFilter.MinFilter(3)))
        tinted = crop.copy()
        cyan = Image.new('RGB', crop.size, (0, 230, 255))
        tinted = Image.composite(cyan, tinted, edge)
        # side-by-side: raster | raster + SVG edges | SVG fill (for shape comparison)
        fill = Image.new('RGB', crop.size, (23, 39, 70))
        fill.paste((202, 167, 138), mask=mask)
        row = Image.new('RGB', (W * 3 + 16, H), (255, 255, 255))
        for i, im in enumerate((crop, tinted, fill)):
            row.paste(im, (i * (W + 8), 0))
        tiles.append(row)
        # numeric agreement on the raster grid
        cov = coverage(region)
        m = np.asarray(mask.resize((cov.shape[1], cov.shape[0]), Image.BOX), float) / 255
        print(f'{name}: IoU on raster grid = {np.minimum(m, cov).sum() / np.maximum(m, cov).sum():.3f}')
    sheet = Image.new('RGB', (max(t.width for t in tiles), sum(t.height for t in tiles) + 16 * len(tiles)), (255, 255, 255))
    y = 0
    for t in tiles:
        sheet.paste(t, (0, y))
        y += t.height + 16
    sheet.save(out)
    print('wrote', out.relative_to(ROOT))


# Placement of the reconstructed shapes on the raster (from `fit`).
MONO_PLACE = dict(cx=339.97, base_y=493.48, H=99.43)
WORD_PLACE = dict(x0=699.0, base_y=326.09, C=32.51)


def _mono_place(shape):
    vw, vh, _ = shape
    ppu = MONO_PLACE['H'] / vh
    return MONO_PLACE['cx'] - vw / 2 * ppu, MONO_PLACE['base_y'] - vh * ppu, ppu


def _word_place(shape):
    ppu = WORD_PLACE['C'] / 1000.0                       # viewBox unit: cap height = 1000
    return WORD_PLACE['x0'], WORD_PLACE['base_y'] - WORD_PLACE['C'], ppu


LOCK_PLACE = dict(x=263.0, y=366.0, w=155.0)             # frame outer top-left and width on the raster


def _lock_place(shape):
    vw, _, _ = shape
    return LOCK_PLACE['x'], LOCK_PLACE['y'], LOCK_PLACE['w'] / vw


def tagfit() -> None:
    """IoU of the tagline band for a few font weights (cap height/gap/span fixed by measurement)."""
    import numpy as np
    cov = coverage(NAVY_TAG)
    lum = cov > -1
    _, ww = wordmark()
    for wg in (300, 400):
        tag = tagline(TAG_SPAN * ww, TAG_CAP, wg)
        tag_x, tag_y = (0.0 if TAG_CENTERS_PX else (ww - TAG_SPAN * ww) / 2), -(TAG_GAP + TAG_CAP)
        C = WORD_PLACE['C']
        to_px = lambda x, y: (WORD_PLACE['x0'] - NAVY_TAG['x0'] + (x + tag_x) * C, WORD_PLACE['base_y'] - NAVY_TAG['y0'] - (y + tag_y) * C)
        m = raster_polys(tag, cov.shape, to_px, ss=4)
        print(f'wght {wg}: IoU {np.minimum(m, cov).sum() / np.maximum(m, cov).sum():.3f}')


NAVY, FOIL, IVORY = '#162443', '#c8a588', '#f6f1ea'      # tokens.css --navy-900 / --foil-500 / --ivory-50


def _png(svg_text: str, w: int, h: int) -> bytes:
    return subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h)], input=svg_text.encode(), check=True, capture_output=True).stdout


def icons() -> None:
    """Favicons, touch/PWA icons and the OG fallback, all from the reconstructed geometry."""
    from io import BytesIO
    from PIL import Image
    shapes = build_all()
    mw, mh, md = shapes['monogram']
    pad = 0.18
    side = mh * (1 + 2 * pad)
    ox, oy = (side - mw) / 2, (side - mh) / 2
    icon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side:.2f} {side:.2f}">\n{HEADER}\n'
            f'<rect width="{side:.2f}" height="{side:.2f}" fill="{NAVY}"/>'
            f'<path transform="translate({ox:.2f} {oy:.2f})" fill="{FOIL}" d="{md}"/></svg>\n')
    pub = ROOT / 'public'
    (pub / 'favicon.svg').write_text(icon)
    for name, size in (('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)):
        (pub / name).write_bytes(_png(icon, size, size))
    frames = [Image.open(BytesIO(_png(icon, n, n))).convert('RGBA') for n in (16, 32, 48)]
    frames[0].save(pub / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=frames[1:])
    # OG fallback 1200x630: pinstriped navy field (27°, rising to the right) + foil lockup
    lw, lh, ld = shapes['lockup']
    W, H = 1200, 630
    scale = 0.78 * H / lh
    tx, ty = (W - lw * scale) / 2, (H - lh * scale) / 2
    og = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">\n{HEADER}\n'
          f'<defs><pattern id="s" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)">'
          f'<rect width="7" height="1" fill="{IVORY}" fill-opacity="0.035"/></pattern></defs>'
          f'<rect width="{W}" height="{H}" fill="{NAVY}"/><rect width="{W}" height="{H}" fill="url(#s)"/>'
          f'<path transform="translate({tx:.2f} {ty:.2f}) scale({scale:.6f})" fill="{FOIL}" d="{ld}"/></svg>\n')
    (pub / 'og-default.png').write_bytes(_png(og, W, H))
    print('wrote public/favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png, og-default.png')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    {'fit': fit, 'build': write_outputs, 'overlay': overlay, 'tagfit': tagfit, 'icons': icons}[cmd]()
