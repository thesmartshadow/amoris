#!/usr/bin/env python3
"""P10a-fixes #2: OLD | C' | D side-by-side sheets from the real-GPU shots.

  node scripts/design/edge_gpu_shots.mjs            (headed Chrome, this PC's GPU)
  python3 scripts/design/edge_sheets.py             → storage/screens/p10a-fixes/sheets/OLD-C2-D-*.png
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'storage/screens/p10a-fixes/gpu'
OUT = ROOT / 'storage/screens/p10a-fixes/sheets'
OUT.mkdir(parents=True, exist_ok=True)
COLUMNS = [('fade', 'OLD fade'), ('ombre', "C' ombre onto ivory"), ('flat', 'D flat')]


def sheet(name: str):
    images = []
    for folder, label in COLUMNS:
        f = SRC / folder / f'{name}.png'
        if not f.exists():
            return None
        images.append((label, Image.open(f).convert('RGB')))
    gap, head = 24, 56
    width = sum(i.width for _, i in images) + gap * (len(images) - 1)
    height = max(i.height for _, i in images) + head
    s = Image.new('RGB', (width, height), (0xf6, 0xf1, 0xea))
    d = ImageDraw.Draw(s)
    x = 0
    for label, img in images:
        s.paste(img, (x, head))
        d.text((x + 12, 18), f'{label}  |  {name}', fill=(0x1b, 0x1a, 0x1f))
        x += img.width + gap
    out = OUT / f'OLD-C2-D-{name}.png'
    s.save(out, optimize=True)
    return out


if __name__ == '__main__':
    names = sorted({p.stem for p in (SRC / 'flat').glob('*.png')})
    made = [n for n in names if sheet(n)]
    print(f'{len(made)} sheets → {OUT}')
