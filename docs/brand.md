# Brand

## Color

| Name | Hex | Use |
|---|---|---|
| Red | `#ff0b0b` | The ground, sampled from her Canva site |
| Red ink | `#c8070a` | Red text or links on paper (5.7:1 on paper, 6.0:1 on white) |
| Paper | `#fbf8f2` | Pages, cards |
| Ink | `#141210` | Text on paper; small text on red |
| Pearl | `#eef0f3` | The pearl, highlights |

Contrast on the red: white on `#ff0b0b` is 4.0:1, so white text there must be large (24px+, or 19px bold). Black on the red is 4.7:1 (passes AA, just), so small text on red is black. Her Canva site already does this: big white headings, black body text.

## Type

| Face | Source | Role |
|---|---|---|
| Pearl Typewriter | Her own typewriter (`pearl-fonts/`) | Her name, intros, captions |
| Pearl Stamp | Her rubber stamps | Labels, short headings |
| Pearl Stamp Circle | Her stamps inked as discs | Numbers, postage, call numbers |
| Lora bold italic / regular | SIL OFL (Google Fonts) | Headings and nav on her Canva site |
| Courier Prime | SIL OFL (Google Fonts) | Body text on her Canva site |

Joe Pastel is Joe's handwriting and is not part of Pearl's brand.

## The oyster

- `brand/src/oyster-scan.jpg`: her oyster sticker, scanned at 5000px on white (Pearl, via Joe, 2026-12-10). The source for everything below.
- `brand/oyster-sticker.png`: that sticker cut out, transparent, 1200px (`scripts/cut-oyster.py brand/src/oyster-scan.jpg out.png 249`); `preview/public/kit/oyster.webp` (600) and `oyster-176.webp` (the header mark) are sized from it.
- `brand/src/oyster-2000.jpg`: the older Squarespace copy, 2000px, on white.

## Favicons (`brand/favicon/`)

| File | What |
|---|---|
| `favicon-oyster.svg`, `favicon-16.png`, `favicon-32.png` | The sticker's silhouette in white on red, with an enlarged pearl so it reads at 16px |
| `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png` | Her real sticker (the 2026-12-10 scan) on red, tilted 4° |
| `favicon-pearl.svg` | Alternative: just the pearl on red |
| `site.webmanifest` | Name, icons, red theme |

## Collage kit

Her Canva stickers and papers are listed in `inventory.md` and saved in `assets/canva/`.
