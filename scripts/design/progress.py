#!/usr/bin/env python3
"""Design progress gallery (P01c, P01d): docs/design/progress/index.html (newest first).

Usage: python3 -I scripts/design/progress.py "<caption>" <image> [<image> ...]
Images are copied into docs/design/progress/ with a timestamp prefix; entries live in
docs/design/progress/entries.json and the page is regenerated from it.
"""
import html
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'docs/design/progress'
DB = DIR / 'entries.json'

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AMORIS design progress</title>
<style>
  body {{ margin: 0; background: #f6f1ea; color: #1b1a1f; font: 15px/1.5 system-ui, sans-serif; }}
  header {{ background: #162443; color: #f6f1ea; padding: 20px 24px; border-bottom: 1px solid #c8a588; }}
  h1 {{ margin: 0; font-size: 18px; font-weight: 500; }}
  main {{ max-width: 1440px; margin: 0 auto; padding: 24px; display: grid; gap: 40px; }}
  article {{ display: grid; gap: 10px; border-top: 1px solid #c8a588; padding-top: 14px; }}
  time {{ color: #4a4650; font-size: 13px; }}
  .imgs {{ display: flex; gap: 12px; align-items: flex-start; flex-wrap: wrap; }}
  .imgs a {{ display: block; }}
  .imgs img {{ max-height: 520px; max-width: 100%; border: 1px solid #d9cfc2; background: #fff; }}
</style></head>
<body><header><h1>AMORIS — design progress (P01d AMORIS Night, then P01c) · newest first</h1></header>
<main>{entries}</main></body></html>
"""


def main() -> None:
    caption, images = sys.argv[1], sys.argv[2:]
    DIR.mkdir(parents=True, exist_ok=True)
    entries = json.loads(DB.read_text()) if DB.exists() else []
    stamp = datetime.now().strftime('%Y-%m-%d %H:%M')
    prefix = datetime.now().strftime('%Y%m%d-%H%M%S')
    names = []
    for i, src in enumerate(images):
        p = Path(src)
        name = f'{prefix}-{i}-{p.name}'
        shutil.copy(p, DIR / name)
        names.append(name)
    entries.insert(0, {'time': stamp, 'caption': caption, 'images': names})
    DB.write_text(json.dumps(entries, indent=2, ensure_ascii=False) + '\n')
    body = ''.join(
        f'<article><time>{html.escape(e["time"])}</time><p>{html.escape(e["caption"])}</p><div class="imgs">'
        + ''.join(f'<a href="{html.escape(n)}"><img src="{html.escape(n)}" alt="{html.escape(e["caption"])}" loading="lazy"></a>' for n in e['images'])
        + '</div></article>'
        for e in entries
    )
    (DIR / 'index.html').write_text(PAGE.format(entries=body))


if __name__ == '__main__':
    main()
