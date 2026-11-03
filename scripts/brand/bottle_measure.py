#!/usr/bin/env python3
"""Measure the AMORIS house bottles from the client's hand-held photos (P01c).

Coarse anchors were read off a 50px grid of each photo; every edge is then
refined to the strongest luminance step within ±SEARCH px, averaged along the
middle of that edge. Hand-held perspective shots: treat ratios as ± a few %.

Outputs docs/brand/bottles/measurements.json and an overlay per photo
(docs/brand/bottles/measure-<gender>.png) showing every refined edge.

Usage: python3 -I scripts/brand/bottle_measure.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'docs/brand/bottles'
SEARCH = 10

# x0, x1, y0, y1 in photo pixels (grid reading); cavity = inner floor line + walls
ANCHORS = {
    'women': {
        'cap': (186, 441, 151, 282),
        'collar': (250, 372, 281, 336),
        'body': (166, 455, 338, 913),
        'cavity': (205, 408, None, 782),
        'tint_strip': (175, 200),  # column strip over an even background (palm), no print or tube
        'print': {'mono': (272, 358, 405, 494), 'wordmark': (234, 396, 514, 541),
                  'fragrance': (239, 385, 551, 568), 'edp': (258, 366, 790, 806),
                  'ml': (262, 361, 813, 829)},
    },
    'men': {
        'cap': (158, 446, 50, 250),
        'collar': (258, 385, 200, 250),
        'body': (145, 492, 249, 925),
        'cavity': (202, 440, None, 776),
        'tint_strip': (160, 190),
        'print': {'mono': (264, 361, 325, 418), 'wordmark': (220, 405, 443, 472),
                  'fragrance': (226, 397, 485, 500), 'edp': (244, 380, 760, 774),
                  'ml': (258, 377, 786, 800)},
    },
}


def lum(im: np.ndarray) -> np.ndarray:
    return im @ np.array([0.2126, 0.7152, 0.0722])


def refine_v(L: np.ndarray, x: int, y0: int, y1: int, search: int = SEARCH) -> int:
    """Refine a vertical edge at column x, using rows y0..y1 (middle 60%)."""
    a, b = int(y0 + 0.2 * (y1 - y0)), int(y0 + 0.8 * (y1 - y0))
    prof = L[a:b, x - search:x + search + 1].mean(0)
    grad = np.abs(np.diff(prof))
    return x - search + int(np.argmax(grad)) + 1


def refine_h(L: np.ndarray, y: int, x0: int, x1: int) -> int:
    a, b = int(x0 + 0.2 * (x1 - x0)), int(x0 + 0.8 * (x1 - x0))
    prof = L[y - SEARCH:y + SEARCH + 1, a:b].mean(1)
    grad = np.abs(np.diff(prof))
    return y - SEARCH + int(np.argmax(grad)) + 1


def hexc(c) -> str:
    return '#' + ''.join(f'{int(round(v)):02x}' for v in c)


def measure(gender: str) -> dict:
    src = Image.open(DIR / f'amoris-bottle-{gender}.jpg').convert('RGB')
    im = np.asarray(src.filter(ImageFilter.GaussianBlur(1))).astype(float)
    L = lum(im)
    A = ANCHORS[gender]
    boxes = {}
    for part in ('cap', 'collar', 'body'):
        x0, x1, y0, y1 = A[part]
        # body sides: the glass has inner reflections a few px in, so search narrowly
        sv = 4 if part == 'body' else SEARCH
        boxes[part] = (refine_v(L, x0, y0, y1, sv), refine_v(L, x1, y0, y1, sv),
                       refine_h(L, y0, x0, x1), refine_h(L, y1, x0, x1))
    bx0, bx1, by0, by1 = boxes['body']
    W, H = bx1 - bx0, by1 - by0
    cx0, cx1, _, cfloor = A['cavity']
    cfloor = refine_h(L, cfloor, cx0 + 20, cx1 - 20)

    # ombré: saturation of a print-free strip over an even background, row by row.
    # The tint plateau is ~fully saturated; the clear bottom shows the skin behind
    # (sat ≈ 0.2–0.45), which is treated as alpha 0, not as a colour.
    s0, s1 = A['tint_strip']
    raw = np.asarray(src).astype(float)
    rows = raw[by0 + 6:by1 - 6, s0:s1].mean(1)
    mx, mn = rows.max(1), rows.min(1)
    sat = (mx - mn) / np.maximum(mx, 1)
    k = 21
    sat_s = np.convolve(np.pad(sat, k // 2, mode='edge'), np.ones(k) / k, mode='valid')
    n = len(sat_s)
    plateau = np.median(sat_s[int(0.08 * n):int(0.45 * n)])
    clear = np.median(sat_s[int(0.92 * n):])
    t = (plateau - sat_s) / (plateau - clear)  # 0 = full tint, 1 = clear
    t[:int(0.45 * n)] = 0

    def first(level: float) -> float:
        idx = int(np.argmax(t >= level))
        return round((idx + 6) / H, 3)

    top_rgb = np.median(raw[by0 + int(0.05 * H):by0 + int(0.4 * H), s0:s1].reshape(-1, 3), axis=0)
    ombre = {
        'top_color_through_glass': hexc(top_rgb),
        'fade_start': first(0.1),   # tint begins to thin
        'fade_mid': first(0.5),
        'fade_end': first(0.9),     # effectively clear
        'saturation_plateau_clear': [round(float(plateau), 2), round(float(clear), 2)],
    }

    prints = {}
    for name, (x0, x1, y0, y1) in A['print'].items():
        prints[name] = {
            'cx': round(((x0 + x1) / 2 - bx0) / W, 3),
            'top': round((y0 - by0) / H, 3),
            'width': round((x1 - x0) / W, 3),
            'height': round((y1 - y0) / H, 3),
        }
    px = raw[A['print']['mono'][2]:A['print']['mono'][3], A['print']['mono'][0]:A['print']['mono'][1]].reshape(-1, 3)
    bright = px[lum(px) > np.percentile(lum(px), 92)]
    print_color = hexc(np.median(bright, axis=0))

    capx0, capx1, capy0, capy1 = boxes['cap']
    colx0, colx1, coly0, coly1 = boxes['collar']
    out = {
        'photo': f'docs/brand/bottles/amoris-bottle-{gender}.jpg',
        'body_px': [W, H],
        'body_h_over_w': round(H / W, 3),
        'corner_radius_over_w': 0.02,  # read from 4x corner crops: 4–7 px at W≈290–350 px, ±0.01
        'base_thickness_over_h': round((by1 - cfloor) / H, 3),
        'side_wall_over_w': round(((cx0 - bx0) + (bx1 - cx1)) / 2 / W, 3),
        'collar': {'w_over_body_w': round((colx1 - colx0) / W, 3), 'h_over_body_h': round((coly1 - coly0) / H, 3)},
        'cap': {'w_over_body_w': round((capx1 - capx0) / W, 3), 'h_over_body_h': round((capy1 - capy0) / H, 3)},
        'total_h_over_body_w': round((by1 - capy0) / W, 3),
        'ombre': ombre,
        'print': prints,
        'print_color_measured': print_color,
        'edges_px': {**{k: list(v) for k, v in boxes.items()}, 'cavity_floor_y': cfloor},
    }

    ov = src.copy()
    d = ImageDraw.Draw(ov)
    for part, colr in (('cap', (0, 255, 255)), ('collar', (255, 255, 0)), ('body', (0, 255, 0))):
        x0, x1, y0, y1 = boxes[part]
        d.rectangle([x0, y0, x1, y1], outline=colr, width=1)
    d.line([(cx0, cfloor), (cx1, cfloor)], fill=(255, 0, 255), width=1)
    for name, (x0, x1, y0, y1) in A['print'].items():
        d.rectangle([x0, y0, x1, y1], outline=(255, 128, 0), width=1)
    for lvl, key in ((0.1, 'fade_start'), (0.5, 'fade_mid'), (0.9, 'fade_end')):
        y = by0 + int(ombre[key] * H)
        d.line([(s0 - 6, y), (s1 + 6, y)], fill=(255, 255, 255), width=2)
    d.rectangle([s0, by0, s1, by1], outline=(255, 255, 255), width=1)
    ov.save(DIR / f'measure-{gender}.png')
    return out


if __name__ == '__main__':
    result = {g: measure(g) for g in ANCHORS}
    (DIR / 'measurements.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
