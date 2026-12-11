# Crops the cut-out hand frames to one shared box (so they stay in register), halves them, saves WebP,
# and writes each frame's fingertip point (the hand reaches up and right, so the pinch is the pixel
# furthest right, leaning up) to frames.json.
# Then copy the WebPs to preview/public/kit/hand/ and frames.json's width, reach and tips into HAND in
# preview/src/scripts/scrapbook.js. usage: python3 scripts/hand-pack.py <cut-dir> <first> <last> <out-dir>
import json, sys
from pathlib import Path
from PIL import Image

cut, first, last, out = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
out.mkdir(parents=True, exist_ok=True)
frames = [Image.open(cut / f"f{i:02d}.png").convert("RGBA") for i in range(first, last + 1)]
# drop the paper tile she holds: skin is always warmer than grey, white or black paper
for f in frames:
    px = f.load()
    for y in range(f.height):
        for x in range(f.width):
            r, g, b, a = px[x, y]
            if a and r - b < 22:
                px[x, y] = (0, 0, 0, 0)
alpha = [f.getchannel("A").point(lambda a: 255 if a > 128 else 0) for f in frames]

boxes = [a.getbbox() for a in alpha if a.getbbox()]
assert boxes, "no hand in any frame"
left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
right, bottom = frames[0].width, frames[0].height  # keep the bottom and left cut edges where they are
left = 0
scale = 0.5

tips = []
for n, (frame, a) in enumerate(zip(frames, alpha)):
    a = a.crop((left, top, right, bottom))
    w, h = a.size
    px = a.load()
    best = None
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            if px[x, y] and (best is None or x - .3 * y > best[0] - .3 * best[1]):
                best = (x, y)
    tips.append([round(best[0] * scale), round(best[1] * scale)] if best else None)
    small = frame.crop((left, top, right, bottom)).resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    small.save(out / f"hand-{n:02d}.webp", "WEBP", quality=82, method=6)

w, h = round((right - left) * scale), round((bottom - top) * scale)
# how far back along the arm (down-left from the pinch) her wrist meets the frame's cut edges: the page
# keeps the hand at least this far in from the screen edge's far side, so the cut never shows
reach = 0
for a, t in zip(alpha, tips):
    if not t: continue
    a = a.crop((left, top, right, bottom)).resize((w, h))
    px = a.load()
    edge = [(x, h - 1) for x in range(w) if px[x, h - 1]] + [(0, y) for y in range(h) if px[0, y]]
    reach = max([reach] + [((t[0] - x) + (y - t[1])) / 2 ** .5 for x, y in edge])
json.dump({"width": w, "height": h, "reach": round(reach), "tips": tips}, open(out / "frames.json", "w"))
print(w, h, len(tips), "frames", sum(p.stat().st_size for p in out.glob("*.webp")) // 1024, "KB")
