"""Clears the sheet's white paper left on a cut-out: inside enclosed loops (the bows, 2026-12-10:
"The bows have this like white space in them"), the light rim along the outline, and one pixel
off the edge. Ribbon highlights are tinted, not paper white, so they stay.
  pip install pillow numpy scipy
  clear-cutout-paper.py in.webp out.png   then save as WebP over the original
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGBA')).astype(np.int16)
rgb, a = im[..., :3], im[..., 3]
# paper left inside the loops: near-white, opaque, any blob over a few px
paper = (rgb.min(axis=2) >= 215) & (a > 0)
lab, n = ndi.label(paper)
sizes = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
clear = np.isin(lab, [i for i, s in enumerate(sizes, 1) if s >= 25])
# the anti-aliased rim between paper and ribbon: light pixels touching what we cleared
rim = ndi.binary_dilation(clear | (a == 0), iterations=2) & (rgb.min(axis=2) >= 170) & ~clear & (a > 0)
a = a.copy(); a[clear] = 0; a[rim] = (a[rim] * 0.35).astype(np.int16)
# then one pixel off the whole outline, where the sheet's white still tints the edge
edge = (a > 0) & ndi.binary_dilation(a == 0)
a[edge] = 0
im[..., 3] = a
Image.fromarray(im.astype(np.uint8), 'RGBA').save(out)
print(src.split('/')[-1], 'cleared', int(clear.sum()), 'rim', int(rim.sum()))
