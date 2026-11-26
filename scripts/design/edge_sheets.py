#!/usr/bin/env python3
"""P10a-fixes #2: A|B sheets and a pixel check for the header edge screenshots.

  python3 scripts/design/edge_sheets.py          → storage/screens/p10a-fixes/sheets/*.png + report

Pixel check: in a column clear of the bottle (x = 72 % of the width from the bottle's side, i.e.
under the title), from the top of the header to the listing, every pixel must be within a small
distance of the field token, the foil token or ivory-50 — no midtone between them.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'storage/screens/p10a-fixes'
OUT = SRC / 'sheets'
OUT.mkdir(parents=True, exist_ok=True)

TOKENS = {
    'navy-900': (0x16, 0x24, 0x43),
    'wine-900': (0x6e, 0x11, 0x3d),
    'ink-900': (0x1a, 0x1a, 0x1f),
    'ivory-50': None,
    'foil-500': (0xc8, 0xa5, 0x88),
}


def css_tokens():
    css = (ROOT / 'resources/css/tokens.css').read_text()
    import re
    for name in list(TOKENS):
        m = re.search(r'--' + re.escape(name) + r':\s*#([0-9a-fA-F]{6})', css)
        if m:
            h = m.group(1)
            TOKENS[name] = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def dist(a, b):
    return max(abs(a[i] - b[i]) for i in range(3))


def check(path: Path, field: str):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    x = int(w * 0.72)  # RTL: the bottle is on the left (end side); the title side is clear
    allowed = [TOKENS[field], TOKENS['ivory-50'], TOKENS['foil-500']]
    top = int(h * 0.14)  # below the fixed site header
    bottom = int(h * 0.72) if w > 800 else int(h * 0.36)
    bad = []
    for y in range(top, bottom):
        p = im.getpixel((x, y))
        if min(dist(p, a) for a in allowed) > 14:
            bad.append((y, p))
    return bad


def sheet(name: str):
    a, b = SRC / 'cut' / f'{name}.png', SRC / 'flap' / f'{name}.png'
    if not (a.exists() and b.exists()):
        return None
    ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    gap, label = 24, 56
    w = ia.width + ib.width + gap
    hgt = max(ia.height, ib.height) + label
    s = Image.new('RGB', (w, hgt), (0xf5, 0xf0, 0xea))
    s.paste(ia, (0, label))
    s.paste(ib, (ia.width + gap, label))
    d = ImageDraw.Draw(s)
    d.text((12, 18), f'A  straight cut  |  {name}', fill=(0x1a, 0x1a, 0x1f))
    d.text((ia.width + gap + 12, 18), f'B  folded flap  |  {name}', fill=(0x1a, 0x1a, 0x1f))
    out = OUT / f'AB-{name}.png'
    s.save(out, optimize=True)
    return out


if __name__ == '__main__':
    css_tokens()
    names = sorted({p.stem for p in (SRC / 'cut').glob('*.png')})
    for n in names:
        sheet(n)
    print('sheets →', OUT)
    fields = {'men': 'navy-900', 'women': 'wine-900', 'unisex': 'ink-900'}
    for edge in ('cut', 'flap', 'fade'):
        for n in names:
            g = n.split('-')[0]
            if g not in fields or 'scrolled' in n:
                continue
            p = SRC / edge / f'{n}.png'
            if p.exists():
                bad = check(p, fields[g])
                print(f'{edge:5} {n:22} midtone px in the clear column: {len(bad)}'
                      + (f'  e.g. y={bad[0][0]} rgb{bad[0][1]}' if bad else ''))
