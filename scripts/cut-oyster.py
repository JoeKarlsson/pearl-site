"""Cut the oyster sticker off its white backdrop with a smooth outline: threshold, keep the largest piece,
close gaps, fill holes, then blur and re-threshold the mask so the paper edge is clean, with a 1px soft edge."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

src, out, thresh = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB')
rgb = np.asarray(im).astype(np.int16)
fg = rgb.min(axis=2) < thresh
fg = ndi.binary_opening(fg, iterations=2)          # drop speckles on the backdrop
lab, n = ndi.label(fg)
sizes = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
fg = lab == (int(np.argmax(sizes)) + 1)
fg = ndi.binary_closing(fg, iterations=12)
fg = ndi.binary_fill_holes(fg)
mask = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10))
m = np.asarray(mask).astype(np.float32)
alpha = np.clip((m - 110) * 255 / 40, 0, 255).astype(np.uint8)   # smooth outline, short soft ramp
a = np.asarray(Image.fromarray(alpha))
ys, xs = np.nonzero(a)
rgba = np.dstack([np.asarray(im), a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
Image.fromarray(rgba, 'RGBA').save(out)
print(out, rgba.shape)
