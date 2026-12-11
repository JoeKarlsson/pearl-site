# DESIGN.md: Pearl Monroe's scrapbook site

How the site looks as built, for agents and anyone changing it. `DECISIONS.md` outranks this file. `docs/brand.md` is the source for the brand (colors, faces, the oyster, favicons); this file points to it and adds what it lacks. Every value below is read from the code in `preview/` and names its file.

## Overview

Pearl's spiral notebook lies open on her red table. Her work is taped down by its white border, her stickers, bows, gems and pearls are scattered down the margins, and everything is set in her own typewriter and rubber-stamp fonts. It should feel handmade, old school and human, with her work up front (DECISIONS.md, 2026-12-09).

It is not a clean grid of cards, a SaaS landing page or a dark theme. Series detail pages are the one deliberate exception to the collage: clean tiles, no cropping and nothing over the pieces (2026-12-10).

## Colors

The five brand colors (red, red ink, paper, ink, pearl), their hexes and the contrast rules on red are in `docs/brand.md`. In code they are CSS variables in `preview/src/styles/base.css`: `--red`, `--red-ink`, `--paper`, `--ink`, `--pearl`. The site is light only (`color-scheme: only light` in `base.css`, plus `<meta name="color-scheme" content="only light">` and `darkreader-lock` in `Layout.astro`).

Colors brand.md doesn't list:

| Name | Hex | Role | Source |
|---|---|---|---|
| Edge (`--edge`) | `#e6e1d6` | 1px outline round a white-bordered picture | `base.css` |
| Grid (`--grid`) | `#c9d6e6` | Graph-paper lines, 22px squares | `base.css`, `.graph` in `scrapbook.css` |
| Graph paper | `#fdfdfb` | Ground of a `.graph` page | `scrapbook.css` |
| White | `#fff` | Photo mats (`.taped`), index cards, the order sheet, label slips, nav and footer links on red, big headings on red | `scrapbook.css`, components |
| Clipboard | `#b39b7b` | The shop's clipboard board | `scrapbook.css` `.board` |
| Muted ink | `#6b6862` | "description needed" text (`.needed`) | `scrapbook.css` |
| Viewer backdrop | `#1c0606` | Behind a piece opened in the detail viewer | `pages/work/[slug].astro` |
| Theme color | `#ff0b0b` | Browser chrome | `Layout.astro` |

The red is the ground, not an accent. The accent on paper is red ink, rationed to link and button hover (`.good a:hover`, `.act:hover`, `.bo-bar button:hover`), contents group headings and hovered titles (`Contents.astro`), the 2px rule under index-card headings (`.card h1, .card h2`, in `--red`), and the circle round a kept word in the blackout poem. Buttons are ink and turn red ink on hover. `--pearl` is defined but no rule uses it.

## Typography

Faces and their roles are in `docs/brand.md`. Font stacks in `base.css`: `--type` (Pearl Typewriter, Courier Prime, monospace), `--stamp` (Pearl Stamp, then `--type`), `--serif` (Lora, Georgia, serif), `--mono` (Courier Prime, Courier New, monospace).

| Role | Font | Size | Weight | Line height | Where |
|---|---|---|---|---|---|
| Body | Pearl Typewriter | 1.0625rem | 400 | 1.6 | `body`, `scrapbook.css` |
| Page title, section heading | Pearl Stamp | clamp(2.5rem, 5.6vw, 4.5rem) | 400 | 1 | `h1.page-title, h2`, `scrapbook.css` |
| Footer name | Pearl Stamp, white | clamp(3.75rem, 13vw, 11rem) | 400 | .9 | `.colophon .name`, `scrapbook.css` |
| Desk hello | Pearl Stamp | max(1.75rem, 3.6cqi); 2.5rem at 760px and under | 400 | 1 | `.sheet-in h1`, `Desk.astro` |
| Notebook series title | Pearl Stamp | clamp(2rem, 3.4vw, 3.125rem) | 400 | 1.05 | `.notes-title`, `SeriesNotes.astro` |
| Shop group heading | Pearl Stamp | 2.125rem; clamp(1.5rem, 7vw, 2.125rem) at 480px and under | 400 | inherited | `h3.group`, `h2.group`, `scrapbook.css` |
| Postcard prompt | Pearl Stamp | clamp(1.75rem, 3.4vw, 2.625rem) | 400 | 1.15 | `.prompt`, `scrapbook.css` |
| Contact links | Pearl Stamp | clamp(1.75rem, 3vw, 2.5rem) | 400 | inherited | `.contact-spread .reach a`, `pages/contact.astro` |
| Nav | Lora italic, white | 1.5rem; 1.25rem at 480px and under | 700 | inherited | `.topnav a`, `.foot-nav a`, `scrapbook.css` |
| Header name | Pearl Typewriter, underlined | .9375rem, letter-spacing .14em | 400 | inherited | `.bar .name`, `scrapbook.css` |
| Header slashes | Courier Prime | 1.25rem | 400 | inherited | `.bar .slashes`, `scrapbook.css` |
| Open-page line | Pearl Typewriter | clamp(2rem, 4.6vw, 3.8rem), max 18ch, centred | 400 | 1.25 | `OpenPage.astro` |
| Intro (`.hi`) | Pearl Typewriter | clamp(1.375rem, 2.6vw, 1.875rem) | 400 | 1.45 | `scrapbook.css` |
| Lede | Pearl Typewriter | clamp(1.25rem, 2.2vw, 1.625rem) | 400 | 1.45 | `scrapbook.css` |
| Product title | Pearl Typewriter | clamp(1.75rem, 3.4vw, 2.625rem) | 400 | 1.2 | `.product h1`, `scrapbook.css` |
| Price | Pearl Typewriter | 1.625rem; clamp(2rem, 4vw, 3rem) on a product page | 400 | inherited | `.price`, `scrapbook.css` |
| Card title (covers, goods) | Pearl Typewriter | 1.1875rem | 400 | 1.35 | `.covers h3`, `.good h3`, `scrapbook.css` |
| Contents group | Lora italic, red ink | 1.1875rem | 700 | inherited | `Contents.astro` |
| Blackout poem controls | Lora italic, underlined | 1.125rem | 700 | inherited | `.bo-bar button`, `BlackoutPoem.astro` |
| Caption, kicker, small print | Pearl Typewriter | .9375rem (`.cap`, `.kicker`); .875rem (`.hint`, `.by`) | 400 | inherited | `scrapbook.css`, `book.css` |

Fonts are self-hosted WOFF2 in `preview/public/fonts/`, declared in `base.css` with `font-display: swap`. Pearl Typewriter is preloaded in `Layout.astro`. Lora 700 italic, Lora 400 and Courier Prime are subset to Latin and Latin Extended-A from the full files in `preview/fonts-src/` (the command is in the `base.css` comment). Lowercase is the voice: nav labels, headings and buttons are written lowercase in `src/data/site.ts` and the pages, not transformed by CSS.

## Layout

- **Column:** `.wrap`, max 1240px, centred, side padding clamp(14px, 4vw, 56px) (`scrapbook.css`). The margin collage (`Scatter.astro`) spans the full screen width behind it.
- **Spacing:** no token scale. Recurring values in `scrapbook.css`: page padding clamp(22px, 3.4vw, 48px), with clamp(34px, 4vw, 60px) on the spine side; space under a spread clamp(40px, 6vw, 80px); under a desk, shelf or postcard clamp(50px, 8vw, 100px) (`Desk.astro`, `ShopShelf.astro`, `WishCard.astro`); under an index card clamp(48px, 7vw, 96px).
- **The spread:** two `.page`s in a 1fr 1fr grid with the spiral (`/kit/ref/spiral-v.png`, 80px wide) down the middle. `.spread.single` is one page with no spiral on desktop (`scrapbook.css`).
- **Grids:** series covers `repeat(auto-fill, minmax(min(200px, 100%), 1fr))`, gap 40px 26px; shop goods minmax 240px, gap 48px 32px (`scrapbook.css`); home shop shelf minmax 220px, gap 50px 34px (`ShopShelf.astro`); series tiles 3 columns (`pages/work/[slug].astro`); product page 1.1fr / 1fr; footer 3 columns; contents list 1.4fr / 1fr beside its cover (`Contents.astro`).
- **The desk:** a 16:10 container (`container-type: inline-size`) with the typewriter centred at 38% width and tools placed by percent (`Desk.astro`).
- **The margin collage:** one piece a side every 260px (`ROW` in `Scatter.astro`, so 520px between pieces on one side), alternating near the page and out toward the screen edge, 30 rows by default and 50 on the home page (`collageRows` in `pages/index.astro`). Each page gets its own mix, seeded from its path. Bows 40% (110-170px), gems 35% (50-90px), pearls 25% (40-80px).

## Responsive behavior

| Breakpoint | What changes | Source |
|---|---|---|
| max 1240px | Margin pieces move from the margins to just inside the screen edge, behind the pages, peeking out between them | `Scatter.astro` |
| max 900px | The postcard's message moves off the postcard onto a paper card under it (postcard writing would drop under 15px) | `WishCard.astro` |
| max 760px | Spreads become top-bound notepads: one column, the spiral across the top (`spiral-h.png`, 48px). The home notebook stops turning and shows as stacked spreads. The desk becomes the typewriter over two columns of tools, capped at 500px wide, its stickers hidden. Contents drops its side cover for a 52px thumbnail on each line. Series tiles go to 2 columns, the product page and the footer to 1. Margin pieces scale to .6. The viewer's previous and next buttons move to the bottom | `scrapbook.css`, `book.css`, `Desk.astro`, `Contents.astro`, `pages/work/[slug].astro`, `Scatter.astro` |
| min 761px | The home notebook pins (`position: sticky`, 100vh) and turns a page per series, if motion is allowed | `book.css` |
| max 600px | Stickers and decorations scale to .7. The top gallery nav hides. The home shop shelf goes to 2 columns | `Deco.astro`, `Sticker.astro`, `scrapbook.css`, `ShopShelf.astro` |
| max 480px | Header tightens: 20px top padding, oyster 68px (from 88px), nav 1.25rem with 18px gaps | `scrapbook.css` |

Measured headless (Chromium, built site served by `wrangler dev`) on 11 pages (home, about, my work, a series, shop, a product, postcards, bibliography, contact, blackout poems, 404):

- **No sideways scroll** at 320, 390, 1440 or 2560px on any of them.
- **320px:** the nav wraps to three centred rows (132px tall); the desk is the typewriter with the hello on its paper, the tools in two columns below.
- **390px:** the nav takes two rows (88px).
- **1440 and 2560px:** the nav is one row; the column stops at 1240px. At 2560 the margins are 660px a side, held by the sparse bows, gems and pearls with red around them.

Tap targets: nav links, gallery nav, viewer buttons, contents lines and blackout-poem controls are at least 44px tall; most other links get 10-12px vertical padding. Every hover effect is behind `@media (hover: hover) and (prefers-reduced-motion: no-preference)`, so touch screens get no sticky hover. There are no `(pointer: coarse)` rules.

## Shapes and depth

- **Radii:** notebook pages 14px on the outer corners, 3px at the spine (`.page`, `.half`, `.face`); a lone page 14px all round; gallery nav and viewer buttons 10px; buttons and the series tile tray 4px; the order sheet and the blackout page 3px; the clipboard 26px (`scrapbook.css`, `book.css`, `pages/work/[slug].astro`, `BlackoutPoem.astro`). Photos, tape and stickers have no radius; blob photos are masked to the shape of one of her paper blobs (`Cut.astro`).
- **Tilt is the depth:** mats, cards and stickers sit turned a few degrees (`--tilt`, `--r`, `rotate`). Index cards -1deg, the blackout page -.5deg, the postcard ±1deg.
- **Borders:** 1px `--edge` outline round a matted picture; 2px red rule under an index card's heading; 2px dashed ink round a "photo needed" blank (`.missing`); 2px dotted ink leaders on the contents page; 3px dotted paper edge on the postcard stamp.
- **Shadows:** drop shadows only, never box shadows. The notebook and spreads: `drop-shadow(0 10px 14px rgb(0 0 0 / .28))` (`scrapbook.css`, `book.css`). Desk tools and typewriter: `drop-shadow(0 6px 6px rgb(0 0 0 / .3))`, lifted on hover to `0 14px 10px` (`Desk.astro`). The big postcard: `drop-shadow(0 8px 10px rgb(0 0 0 / .25))` (`WishCard.astro`).

## Components

Focus everywhere unless noted: `outline: 3px solid var(--ink); outline-offset: 3px` (`:focus-visible`, `scrapbook.css`). No component styles `:active` or `:disabled`.

**Links**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Text link (`a`) | Inherits color, underlined, 4px offset | Not styled | Not styled | Global ink outline | Not styled |
| Nav (`.topnav a`) | Lora 700 italic, white, no underline, 44px min | 2px underline, 6px offset | Not styled | Global | n/a |
| Nav, current page | Ink, underlined | Same | Not styled | Global | n/a |
| Footer nav (`.foot-nav a`) | Lora 700 italic 1.5rem, white | Not styled | Not styled | Global | n/a |
| Shop text action (`.good a`, `.act`) | Inherits, underlined, 12px vertical padding | Red ink | Not styled | Global | n/a |
| Contents line (`Contents.astro`) | Title, dotted leader, piece count; 44px min | Title red ink and underlined; the side cover changes to it | Not styled | Same as hover, plus outline | n/a |
| Gallery nav (`.gallery-nav a`) | Paper chip, 10px radius, 44px min | Underline | Not styled | Global | n/a |

**Buttons**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Ink button (`.buy`, `.product .act`, `.shop-link`) | Ink ground, white text, 4px radius, no underline | Red-ink ground | Not styled | Global | Not styled |
| Shop shelf verb (`.shelf .verb`) | Ink chip, white text | Underline; the card lifts (below) | Not styled | Same as hover | n/a |
| Viewer button (`.viewer button`) | Paper, ink, 10px radius, 44px min | Not styled | Not styled | 3px white outline, 2px offset | n/a |
| Viewer shop link | Paper, ink | White, red-ink text | Not styled | Global | n/a |
| Blackout control (`.bo-bar button`) | Lora 700 italic, underlined, 44px min | Red ink | Not styled | Ink outline, 2px offset | n/a |
| Blackout word (pressed state is `aria-pressed`) | Plain word, 2px transparent border | Not styled | Kept: red-ink blob circle | Ink outline, 2px offset | After "black out the rest": unkept words become ink bars, out of the tab order |

**Pictures and cards**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Taped mat (`.taped`) | White mat, tape centred on its top edge, never over the work | n/a | n/a | n/a | n/a |
| Series cover, shop good (`.covers`, `.good`) | Mat tilted by `--tilt` | Straightens to 0deg | Not styled | Global | n/a |
| Home shop card (`ShopShelf.astro`) | Mat tilted -2 to 2deg | Straightens, lifts 6px | Not styled | Same as hover | n/a |
| Desk tool (`Desk.astro`) | Cutout with drop shadow, white label slip | Lifts 6px, longer shadow | Not styled | Same as hover | n/a |
| Notebook cover (`.cover-link`) | Blob-cut or taped, tilted | Straightens, scale 1.03 | Not styled | Out of tab order (`tabindex="-1"`); "see all" is the keyboard link | n/a |
| Notebook mini picture (`SeriesNotes.astro`) | Tilted ±5deg | Straightens, scale 1.05, comes to front | Not styled | Out of tab order | n/a |
| Notebook blob (`.mini .deco`) | Turned `--r` | Turns 40deg more, scale 1.15 | Not styled | n/a | n/a |
| Series tile (`pages/work/[slug].astro`) | Square white tile, whole piece, `object-fit: contain` | Picture scale 1.03 | Not styled | Global | n/a |
| Index card (`.card`) | White, -1deg, pinned | n/a | n/a | n/a | n/a |
| Order sheet (`.board`, `.sheet`) | Clipboard photo clip over a tan board, white sheet | n/a | n/a | n/a | n/a |
| Photo needed (`.missing`) | 4:5 white box, 2px dashed ink | n/a | n/a | n/a | n/a |

**Distinctive pieces:** the desk (`Desk.astro`), the turning notebook (`FlipBook.astro`, `book.css`), the open page (`OpenPage.astro`, one line on full-bleed paper), the blackout poem (`BlackoutPoem.astro`), the contents page (`Contents.astro`), the art/wish postcard (`WishCard.astro`), the postcard how-to (`PostcardExample.astro`), the detail viewer (`<dialog class="viewer">`, `pages/work/[slug].astro`), the colophon footer (`Layout.astro`).

## Motion

Tokens in `base.css`: `--ease-paper: cubic-bezier(.22, 1, .36, 1)` (a quick ease-out, no bounce) and `--dur-hover: .22s`. No `@keyframes` anywhere; all motion is transitions or scroll-linked script (`src/scripts/scrapbook.js`).

| What | How | Source |
|---|---|---|
| Hover lifts and straightens | `rotate`, `translate`, `scale`, `filter` over .22s, `--ease-paper` | `scrapbook.css`, `book.css`, `Desk.astro`, `ShopShelf.astro`, `SeriesNotes.astro` |
| Settle | A sticker scrolling in starts 1.12x and 9deg off, presses down over .42s (`--ease-paper`). Pieces already on screen at load start settled | `Deco.astro`, `scrapbook.js` |
| Drift | About a third of margin pieces move against the scroll at ±.06 of their distance from mid-screen; only pieces near the screen update | `Scatter.astro`, `scrapbook.js` |
| Notebook turn | Scroll-linked `rotateY` from 0 to -180deg, each turn using the middle 60% of its stretch of scroll, ease-in-out, so the spread lies still between turns. Tabbing into a page scrolls to where it lies open | `scrapbook.js`, `book.css` |
| Margin beside the notebook | Pieces next to the pinned notebook are hidden so that screen holds still | `scrapbook.js` `clearBesideBooks` |
| Typed line | The open page types once at 60% in view: 45ms a character, 90ms after a space. The untyped rest is there in transparent text, so nothing reflows | `scrapbook.js` |
| Blackout | Unkept words fade to ink bars, background .35s, color .2s | `BlackoutPoem.astro` |

Nothing animates on first paint: `scrapbook.js` loads with `blocking="render"` (`Layout.astro`) so the collage and notebook are placed before the first frame. With `prefers-reduced-motion: reduce`, everything is settled, nothing drifts, the notebook shows as stacked spreads, the line is simply there and hover transitions are off. Without JS the page is the same page standing still.

## Do's and don'ts

From `DECISIONS.md`:

- Do keep it handmade, collage, old school, her red, her work prominent (2026-12-09).
- Do keep the oyster header, her name and oyster over the italic Lora links (round three, N1, 2026-12-10). Don't bring back B's top nav bar (2026-12-10).
- Do keep the spiral binding; it is not a ring binder (2026-12-10).
- Do keep the scroll-driven page turns on the home notebook (2026-12-10).
- Don't fill a notebook's left page with catalog numbers ("CL13, CL11. Those suck", 2026-12-10). Don't put blob collages on every notebook page ("I don't like it on everything", 2026-12-10).
- Don't let tape cover the work (2026-12-10). Don't let decorations cover text (2026-12-10).
- Do show series detail pages as clean tiles: no cropping, no collage over the pieces (Pearl, 2026-12-10).
- Do keep the typewriter and the collage on phones; no black background behind sections (2026-12-10). Keep the typewriter a sensible size on tablets (2026-12-10).
- Margins hold only bows, gems (sequins, jewels, diamonds) and pearls, sparse: one piece a side every 520px. 760px was "Massive overcorrect", 440px "too much going on" (2026-12-10).
- Bows' loops are cut clean, no white paper inside (2026-12-10).
- One collage system on the home page, the margin collage; no pinned clusters mixed with scrolling pieces (2026-12-10).
- Motion: margin pieces paste in as they load and move in small gestures at the edges, 2-4 at once at most; no dragging (2026-12-10). Jewels beside the pinned notebook must not move while the page holds still (2026-12-10).
- Prices show only on a product's own page, never on share cards, the home page or the shop index (2026-12-10). Say "shop" plainly; "stamps for sale" read as something else (2026-12-10).
- No placeholder links on the shop; each product gets its own Stripe "buy now" button (2026-12-10).
- Links to other sites open in a new tab (2026-12-10).
- Don't use Joe Pastel; it is Joe's handwriting (`CLAUDE.md`).
- Pearl edits blocks in the CMS, so a design must survive her content (`docs/stack.md`, "What Pearl controls"); her words go on verbatim.

Patterns the code avoids on purpose: box shadows and gradient fills (the one gradient is the graph-paper ruling, `scrapbook.css`); small white text on red (white there is 24px+ or 19px+ bold; smaller text on red is ink, `docs/brand.md` and the `.colophon` comment); dark mode; keyframe animation; hover effects on touch screens.

## Example prompts

1. "Add a new section to the about page as a notebook spread: `<section class="spread">` with two `.page`s, the left one `.graph`. Heading in Pearl Stamp via `h2` (clamp(2.5rem, 5.6vw, 4.5rem)), body in Pearl Typewriter 1.0625rem. Tape her picture down with `.taped` and a tape cutout centred on the mat's top edge, never over the picture. At 760px and under it must become a top-bound notepad without new CSS. Check 320px for sideways scroll."
2. "Add a product to the shop: a `.good` on the order sheet with its mat tilted by `--tilt`, the title in Pearl Typewriter 1.1875rem, no price on the index, and a `.buy` ink button (white text, 4px radius, red ink `#c8070a` on hover) to its Stripe Payment Link. On its own page show the price at clamp(2rem, 4vw, 3rem)."
3. "Add a sticker to a page with `<Deco name=... x y w r>` from `public/kit/ref`, positioned so it covers no text and no work. Let it settle (scale 1.12 to 1 over .42s, `--ease-paper`) only if it starts off screen; it must scale to .7 at 600px and under. Then update DESIGN.md."

## Known gaps

- **Pressed states:** no `:active` style anywhere.
- **Disabled states:** no `:disabled` style; the site has no disabled controls yet.
- **Plain text link hover:** not styled (it stays underlined, no color change); `.more` links included.
- **Footer links hover:** not styled.
- **Viewer buttons hover:** not styled.
- **`(pointer: coarse)`:** no rules; touch relies on `(hover: hover)` gating only.
- **Small tap targets** (measured): the 404 page's links are 22px tall; one-letter words in the blackout poem ("a", "I") are 20px wide (37px tall).
- **Motion decided but not built here:** margin pieces pasting in at first paint (slide in from the edge and snap) and moving at the edges (2-4 at once), and jewels beside the pinned notebook pinning with it and reacting to page turns (DECISIONS.md 2026-12-10). The code still hides pieces beside the notebook (`clearBesideBooks` in `scrapbook.js`) and only drifts a third of them with the scroll.
- **Ideas picked but not built:** her typewriter typing her hello, titles rubber-stamped in, and the visitor sticker sheet ("a,b,g", 2026-12-10).
- **Fonts:** Pearl Stamp Circle is in `docs/brand.md` but not shipped or loaded. Lora 400 is declared in `base.css` but no rule sets non-italic Lora.
- **`--pearl`** is defined in `base.css` but unused.
- **CMS theme settings** (background color, heading font choice, `docs/stack.md`) don't exist yet; today every value is hard-coded in the CSS.
- **Spacing** has no scale; values are per component, listed under Layout.
- **Stale comment:** `pages/index.astro` mentions "a few pieces hanging off the pinned notebook's corners" with no CSS under it.
