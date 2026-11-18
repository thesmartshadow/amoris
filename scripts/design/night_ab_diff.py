#!/usr/bin/env python3
"""P08: pixel comparison of two night_ab.mjs captures (before/after a change that must not alter
the picture). Prints, per shot, the mean absolute difference (0–255), the share of pixels that
differ by more than 8/255 in any channel, and the max; writes an amplified diff image."""
import sys, glob, os
import numpy as np
from PIL import Image

a_dir, b_dir = sys.argv[1], sys.argv[2]
out = os.path.join(os.path.dirname(b_dir.rstrip('/')), 'diff')
os.makedirs(out, exist_ok=True)
for a_path in sorted(glob.glob(os.path.join(a_dir, '*.png'))):
    name = os.path.basename(a_path)
    b_path = os.path.join(b_dir, name)
    if not os.path.exists(b_path):
        print(f'{name}: missing in {b_dir}'); continue
    a = np.asarray(Image.open(a_path).convert('RGB')).astype(np.int16)
    b = np.asarray(Image.open(b_path).convert('RGB')).astype(np.int16)
    if a.shape != b.shape:
        print(f'{name}: size {a.shape} vs {b.shape}'); continue
    d = np.abs(a - b)
    over = (d.max(axis=2) > 8).mean() * 100
    print(f'{name:28} mean {d.mean():5.2f}  >8/255: {over:5.2f} %  max {d.max():3d}')
    Image.fromarray(np.clip(d * 8, 0, 255).astype(np.uint8)).save(os.path.join(out, name))
