#!/usr/bin/env python3
"""Crop and encode the AMORIS bottle stills (P01c).

Input:  storage/playwright/stills/bottle-<gender>-<angle>.png (2x renders with alpha,
        from tests/visual/p01c-stills.spec.ts — same scene as the 3D hero, alpha-glass tier)
Output: public/images/amoris/bottle-<gender>-<angle>-<width>.{avif,webp}

Every still uses the same crop, so a bottle sits at the same scale and base line in
every file (front and 3/4 swap without a jump).

Usage: python3 -I scripts/brand/bottle_stills.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'storage/playwright/stills'
OUT = ROOT / 'public/images/amoris'
CROP = (280, 120, 920, 1680)  # 640 x 1560 at 2x: the widest (3/4) render plus a margin
WIDTHS = (320, 640)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for png in sorted(SRC.glob('bottle-*.png')):
        im = Image.open(png).convert('RGBA').crop(CROP)
        for w in WIDTHS:
            h = round(im.height * w / im.width)
            sized = im.resize((w, h), Image.LANCZOS)
            sized.save(OUT / f'{png.stem}-{w}.avif', quality=62, speed=4)
            sized.save(OUT / f'{png.stem}-{w}.webp', quality=82, method=6)
        print(png.stem, 'ok')


if __name__ == '__main__':
    main()
