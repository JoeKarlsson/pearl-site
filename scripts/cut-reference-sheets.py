"""Cut each object off one of Pearl's white reference sheets into its own transparent PNG.
These made preview/public/kit/ref (2026-12-10), renamed by hand and saved as WebP:
  pip install pillow numpy scipy
  cut-reference-sheets.py 1.png  out/stickers s --thresh 247 --merge 8   (scissors alone: add --punch)
  cut-reference-sheets.py 10.png out/blobs     b --thresh 240 --merge 3 --min 800
  cut-reference-sheets.py 7.png  out/postcards p --thresh 250
  cut-reference-sheets.py 4.png  out/notebooks n --thresh 252 --merge 10
  cut-reference-sheets.py 2.png  out/tape      t --thresh 250 --merge 10
--punch clears every enclosed white hole, which also eats highlights; use it only where holes are real.
"""
import argparse
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ap = argparse.ArgumentParser()
ap.add_argument('sheet'); ap.add_argument('out'); ap.add_argument('prefix')
ap.add_argument('--thresh', type=int, default=240, help='min channel value counted as paper')
ap.add_argument('--punch', action='store_true', help='make enclosed white holes transparent')
ap.add_argument('--merge', type=int, default=6, help='px gap that still joins pieces into one object')
ap.add_argument('--min', type=int, default=1500, help='smallest object area in px')
a = ap.parse_args()

rgb = np.asarray(Image.open(a.sheet).convert('RGB')).astype(np.int16)
white = (rgb.min(axis=2) >= a.thresh)
lab, _ = ndi.label(white)
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
bg = np.isin(lab, edge[edge > 0])
fg = ~bg
if a.punch:
    holes = white & ~bg
    hl, n = ndi.label(holes)
    sizes = ndi.sum(np.ones_like(hl), hl, range(1, n + 1))
    for i, s in enumerate(sizes, 1):
        if s > 400:
            fg[hl == i] = False
fg = ndi.binary_opening(fg, iterations=1)
joined = ndi.binary_dilation(fg, iterations=a.merge)
objs, n = ndi.label(joined)
boxes = ndi.find_objects(objs)
# soft 1px edge so cut lines don't alias
alpha_full = ndi.gaussian_filter(fg.astype(float), 0.7)
alpha_full = np.clip((alpha_full - 0.15) / 0.7, 0, 1)
k = 0
order = sorted(range(n), key=lambda i: (boxes[i][0].start // 150, boxes[i][1].start))
for i in order:
    sl = boxes[i]
    mask = (objs[sl] == i + 1)
    area = (fg[sl] & mask).sum()
    if area < a.min:
        continue
    pad = 4
    y0, y1 = max(sl[0].start - pad, 0), min(sl[0].stop + pad, rgb.shape[0])
    x0, x1 = max(sl[1].start - pad, 0), min(sl[1].stop + pad, rgb.shape[1])
    own = (objs[y0:y1, x0:x1] == i + 1)
    al = (alpha_full[y0:y1, x0:x1] * own * 255).astype(np.uint8)
    out = np.dstack([rgb[y0:y1, x0:x1].astype(np.uint8), al])
    k += 1
    path = f'{a.out}/{a.prefix}-{k:02d}.png'
    Image.fromarray(out, 'RGBA').save(path)
    print(path, x1 - x0, y1 - y0, f'at {x0},{y0}')
