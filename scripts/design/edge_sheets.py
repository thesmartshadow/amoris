#!/usr/bin/env python3
"""P10a-fixes #2: OLD fade | C ombré side-by-side sheets from tests/visual/p10a-fixes-edge.spec.ts.

  EDGE=fade  docker compose run --rm -e EDGE playwright npx playwright test -c playwright.screens.config.ts p10a-fixes-edge
  EDGE=ombre docker compose run --rm -e EDGE playwright npx playwright test -c playwright.screens.config.ts p10a-fixes-edge
  python3 scripts/design/edge_sheets.py      → storage/screens/p10a-fixes/sheets/OLD-vs-C-*.png

The colour proof is the no-mud test (tests/e2e/ombre-no-mud.spec.ts); these are for the eye.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'storage/screens/p10a-fixes'
OUT = SRC / 'sheets'
OUT.mkdir(parents=True, exist_ok=True)


def sheet(name: str):
    a, b = SRC / 'fade' / f'{name}.png', SRC / 'ombre' / f'{name}.png'
    if not (a.exists() and b.exists()):
        return None
    ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    gap, label = 24, 56
    s = Image.new('RGB', (ia.width + ib.width + gap, max(ia.height, ib.height) + label), (0xf6, 0xf1, 0xea))
    s.paste(ia, (0, label))
    s.paste(ib, (ia.width + gap, label))
    d = ImageDraw.Draw(s)
    d.text((12, 18), f'OLD fade  |  {name}', fill=(0x1b, 0x1a, 0x1f))
    d.text((ia.width + gap + 12, 18), f'C ombre  |  {name}', fill=(0x1b, 0x1a, 0x1f))
    out = OUT / f'OLD-vs-C-{name}.png'
    s.save(out, optimize=True)
    return out


if __name__ == '__main__':
    names = sorted({p.stem for p in (SRC / 'ombre').glob('*.png')})
    made = [n for n in names if sheet(n)]
    print(f'{len(made)} sheets → {OUT}')
