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
| Highlight (`--highlight`) | `#ffc6c6` | Highlighter band behind a pointed-at link in her writing (`.hl`); Joe's pick, DECISIONS.md 2026-12-13 | `base.css`, `scrapbook.css` |
| Paper grain (`--grain`) | fractal noise at 14% brown, 160px tile | A faint fibre texture on her writing surfaces (`.page` but not `.graph`, the notebook's `.half.left` and `.face`, `.blackout`, `.open-page`), set with the paper colour in each one's `background`; never over her work. Joe's pick, DECISIONS.md 2026-12-13 | `base.css` |
| Viewer backdrop | `#1c0606` | Behind a piece opened in the detail viewer | `pages/work/[slug].astro` |
| Theme color | `#ff0b0b` | Browser chrome | `Layout.astro` |

The red is the ground, not an accent. The accent on paper is red ink, rationed to link and button hover (`.good a:hover`, `.act:hover`, `.bo-bar button:hover`), contents group headings and hovered titles (`Contents.astro`), the 2px rule under index-card headings (`.card h1, .card h2`, in `--red`), the circle round a kept word in the blackout poem, and the sticker sheet's 2px focus outline (`StickerSheet.astro`). Buttons are ink and turn red ink on hover. `--pearl` is defined but no rule uses it.

## Typography

Faces and their roles are in `docs/brand.md`. Font stacks in `base.css`: `--type` (Pearl Typewriter, Courier Prime, a matched Courier New, monospace), `--stamp` (Pearl Stamp, a matched Arial, then `--type`), `--serif` (Lora, a matched Georgia: Bold Italic for the 700 italic, regular for the 400, then Georgia, serif), `--mono` (Courier Prime, Courier New, monospace).

| Role | Font | Size | Weight | Line height | Where |
|---|---|---|---|---|---|
| Body | Pearl Typewriter | 1.0625rem | 400 | 1.6 | `body`, `scrapbook.css` |
| Page title, section heading | Pearl Stamp | clamp(2.5rem, 5.6vw, 4.5rem) | 400 | 1 | `h1.page-title, h2`, `scrapbook.css` |
| Footer name | Pearl Stamp, white | clamp(3.75rem, 13vw, 11rem) | 400 | .9 | `.colophon .name`, `scrapbook.css` |
| Desk hello | Pearl Stamp | 9.5cqi of the typewriter's width; 2.5rem at 1180px and under | 400 | 1 | `.sheet-in h1`, `Desk.astro` |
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
| Price | Pearl Typewriter | 1.625rem; 1.125rem under a name on the shop page; clamp(2rem, 4vw, 3rem) on a product page | 400 | inherited | `.price`, `scrapbook.css` |
| Card title (covers, goods) | Pearl Typewriter | 1.1875rem | 400 | 1.35 | `.covers h3`, `.good h3`, `scrapbook.css` |
| Contents group | Lora italic, red ink | 1.1875rem | 700 | inherited | `Contents.astro` |
| Blackout poem controls | Lora italic, underlined | 1.125rem | 700 | inherited | `.bo-bar button`, `BlackoutPoem.astro` |
| Caption, kicker, small print | Pearl Typewriter | .9375rem (`.cap`, `.kicker`); .875rem (`.hint`, `.by`) | 400 | inherited | `scrapbook.css`, `book.css` |

Fonts are self-hosted WOFF2 in `preview/public/fonts/`, declared in `base.css` with `font-display: swap`. Each has a matched fallback face (`Pearl Typewriter fallback`, `Pearl Stamp fallback`, `Lora fallback`): a local system font with `size-adjust` and ascent/descent overrides measured against the real font, so text doesn't shift when the real font arrives; the typewriter and stamp fallbacks cover only the characters their fonts have (`unicode-range`). Re-measure them if a font file changes. Pearl Typewriter is preloaded in `Layout.astro`. Lora 700 italic, Lora 400 and Courier Prime are subset to Latin and Latin Extended-A from the full files in `preview/fonts-src/` (the command is in the `base.css` comment). Body text uses `text-wrap: pretty` and `h1, h2` use `text-wrap: balance` (`scrapbook.css`). Lowercase is the voice: nav labels, headings and buttons are written lowercase in `src/data/site.ts` and the pages, not transformed by CSS.

## Layout

- **Column:** `.wrap`, max 1240px, centred, side padding clamp(14px, 4vw, 56px) (`scrapbook.css`). The margin collage (`Scatter.astro`) spans the full screen width behind it.
- **Spacing:** two fixed distances hold every page together (Joe, 2026-12-14: "internal consistency"). Every page starts 30px under the header (`.site-head` margin; a breadcrumb rises by its link's 12px padding, `.crumb`, so its words start there too). Between sections and above the footer: `--gap-section`, clamp(40px, 6vw, 80px) (`base.css`), used by spreads, the shop board, gallery nav, postcard, home notebook (at least 60px, for its hanging ribbon), oracle, open page, shelf and the art/wish postcard; a test fails on a page that starts or ends off these (`site.spec.mjs`). Inside every paper sheet (notebook pages, the contents page, series tiles, a series statement, the blackout poem, the shop's sheet, the everything boards): `--pad-paper`, clamp(22px, 3.4vw, 48px), with `--pad-spine`, clamp(34px, 4vw, 60px), on a notebook page's spine side (`base.css`; Joe, 2026-12-15: "Margins and padding vary wildly across the site"); the blackout poem adds 20px on top for its tape; a title sits 22px above its sheet. Rows of loose stickers (`.field`) and the wide 404 desk are table, not sections.
- **The spread:** two `.page`s in a 1fr 1fr grid with the spiral (`/kit/ref/spiral-v.png`, 80px wide) down the middle. `.spread.single` is one page with no spiral on desktop (`scrapbook.css`).
- **Grids:** series covers `repeat(auto-fill, minmax(min(200px, 100%), 1fr))`, gap 40px 26px; shop goods minmax 240px, gap 48px 32px (`scrapbook.css`); home shop shelf minmax 220px, gap 50px 34px (`ShopShelf.astro`); series tiles 3 columns (`pages/work/[slug].astro`); product page 1.1fr / 1fr; footer 3 columns; contents list 1.4fr / 1fr beside its cover (`Contents.astro`).
- **The desk:** the one full-width section. Above 1180px it runs wall to wall on plain red, pulled up 212px under the header (its paper starts 196px down, 14px under the header), at least `max(100svh - 200px - gap, min(680px, 100svh - 120px - gap))` tall, so the about notebook shows above the fold (`container-type: inline-size`). Below it, clear red before the notebook: `--desk-gap`, `clamp(32px, min(5vw, 5svh), 80px)` (`pages/index.astro`), which the desk's height gives back; nothing of the desk ever runs into the notebook (a test checks every page's sections don't overlap). The pinned notebook sits at the top of its sticky stage, `clamp(16px, 50vh - 380px, 96px)` down, not centred, so on a tall window it still peeks up (a test checks 1366×768 to 2560×1440; under 768px tall the header and typewriter fill the window and the gap wins). The typewriter is centred at `clamp(240px, min(23cqi, 36svh, (100svh - 350px) × .6), 500px)`, so it gives way on a short window. Eight links (three tools, five prints, her apple self-portrait for "about me"; their labels, links and photos from Site details, `DeskPiecesBody.astro`) and the jewels are placed by percent, each width `min(Ncqi, N×20px, N×1.3svh)` so they stop growing past a 2000px window and shrink with a short one. Under 1380px every piece moves down (`top × .8 + 96px`) to clear the nav, the lowest barely, so they stay clear of the notebook. Everything below it stays in the 1240px column (`Desk.astro`).
- **The margin collage:** one piece a side every 195px (`ROW` in `Scatter.astro`, so 390px between pieces on one side), alternating near the page and out toward the screen edge (kept wholly on screen where the margin is narrow), 40 rows by default and 67 on the home page (`collageRows` in `pages/index.astro`). A piece that would be cut off at the page's end (counting its turn and its drift while on screen) is left out (`.past-end`, `scrapbook.js`). Each page gets its own mix, seeded from its path. Bows 15% (110-170px), gems 55% (50-90px, including the gold and chrome stars), pearls 30% (40-80px), listed once in `src/data/collage.ts` and shared with the everything board's jewels. The home page adds six fixed pieces above the fold (`aboveFold`, `.piece.fold`). Pearl sets each page's collage to usual, light (every other row a side) or none, and ticks which bows, gems and pearls the collage uses, in the editor (`docs/stack.md`, design settings).
- **The notebook's own jewels:** six pieces in a `.scatter.pinned` layer inside the notebook's sticky stage, shown only while it is pinned (`FlipBook.astro`, `book.css`). Each sets `--w`, which the margin placement needs, or it falls to the left edge. Visitors' stickers stuck on the table along the notebook pin with it too.
- **Tchotchke sizes:** one scale for every bow, gem, pearl, blob and tape (`src/data/scale.ts`; Joe, 2026-12-15: "The Tchotchki sizes vary wildly across the site"): pearl 40/56/72, jewel and star 48/64/88, bow 96/128/160, blob 48/100/160, tape 90/120/180px; phones show each at 0.7 (`.deco`, `.sticker`). Deco and Sticker snap a px width to the nearest step and refuse percent widths; the collage boards and margins pick steps; a jewel stuck from the sheet is its kind's middle step. Her bigger things (typewriter, camera, lips, postcards, the oyster) keep their own sizes. `site.spec.mjs` checks every page.
- **No twins:** the same tchotchke never sits within 300px of itself on a page (Joe, 2026-12-15: "I'm seeing repeats of things right next to each other, which sucks"). The margin collage picks down the page, skipping names used in the last 800px (`Scatter.astro`); the everything board's jewels skip names used within 600px and its things within 900px (`bagOf` in `placement.js`); a sticker band skips its page's corner stickers (`band()` in `collage.ts`); the home notebook's blob heaps share no blob with its page backings. `site.spec.mjs` checks every page.
- **The sticker sheets:** a small paper sheet of nine jewels in two places: on the home notebook's about page and on the first page of /about; none on the desk. It goes along as you read: in the open notebook it lies over the pages, above every leaf, and hops to the book's lower left or lower right corner as each page lands, whichever covers none of her words or pictures; on /about it flies to a free corner of the spread you're reading, except while someone moves through the page by keyboard (a hop ahead of the focus would put its buttons in the Tab order twice). A jewel dropped on a page sticks on that page (`.stuck-on`) and turns with it; dropped on the red table or clicked, it sticks behind the pages (`.stuck-layer`). Not on phones (760px and down); on a tablet a long press drags the jewel instead of opening the save-image menu (`StickerSheet.astro`, `scrapbook.js`)

## Responsive behavior

| Breakpoint | What changes | Source |
|---|---|---|
| max 1200px | The 404's stickers leave their places round the typewriter and stack two by two under it, capped at 560px | `pages/404.astro` |
| max 1379px | The full-width desk's pieces move down out from behind the nav | `Desk.astro` |
| 900-1180px | Tablet desk: the typewriter in the middle column of five, two links by two on each side (`--tc`, `--tr`), cutouts at 130% of their cell, labels on one line | `Desk.astro` |
| max 1180px | The desk goes back into the page's column: the typewriter (at most 400px) over two columns of links, capped at 500px wide, its jewels hidden | `Desk.astro` |
| max 1240px | Margin pieces move from the margins to just inside the screen edge, behind the pages, peeking out between them; any that would sit by the header's links stay out (`.piece.head`, `Scatter.astro`), so no jewel hides a link's letters | `Scatter.astro` |
| max 900px | The postcard's message moves onto a paper note stuck over the postcard's lower half, turned -2deg (postcard writing would drop under 15px); the gold star moves up to stay on the postcard | `WishCard.astro` |
| Too short for the notebook | Above 760px wide, the home notebook pins only if all of it fits on the screen (`pinOrLay`, `scrapbook.js`): up to 15% too tall it shrinks to fit (`--fit`), any taller (a phone on its side, 1024x600) it shows as the stacked spreads, as on a phone (2026-12-14, WCAG 1.4.10) | `scrapbook.js`, `book.css` |
| max 760px | Spreads become top-bound notepads: one column, the spiral across the top (`spiral-h.png`, 48px). The home notebook stops turning and shows as stacked spreads. Contents drops its side cover for a 52px thumbnail on each line. Series tiles go to 2 columns, the product page (`minmax(0, 1fr)`, so the picture strip scrolls instead of widening the page) and the footer to 1. No margin pieces (Joe, 2026-12-16: "kind of like distracting"). The sticker sheets and any stuck jewels hide: a phone has no margin to collage in. The viewer's previous and next buttons move to the bottom | `scrapbook.css`, `book.css`, `Desk.astro`, `Contents.astro`, `pages/work/[slug].astro`, `Scatter.astro` |
| min 761px | The home notebook pins (`position: sticky`, centred on the screen from its measured height, never so low the sticker sheet leaves it) and turns a page per series, with its own jewels on both sides, if motion is allowed | `book.css`, `scrapbook.js` |
| max 600px | Stickers and decorations scale to .7. The top gallery nav hides. The home shop shelf goes to 2 columns | `Deco.astro`, `Sticker.astro`, `scrapbook.css`, `ShopShelf.astro` |
| max 480px | Header tightens: 20px top padding, oyster 68px (from 88px), nav 1.25rem with 18px gaps | `scrapbook.css` |
| max 400px | On the contents page, each line's piece count moves under its title and the dotted leader goes | `Contents.astro` |

Measured headless at HEAD 7827bc4 (Chromium, built site served by `wrangler dev`) on 11 pages (home, about, my work, a series, shop, a product, postcards, bibliography, contact, blackout poems, 404):

- **No sideways scroll** at 320, 390, 1440 or 2560px on any of them.
- **320px:** the nav wraps to three centred rows (132px tall); the desk is the typewriter with the hello on its paper, the links in two columns below.
- **390px:** the nav takes two rows (88px).
- **1440 and 2560px:** the nav is one row; the column stops at 1240px. At 2560 the margins are 660px a side, held by the sparse bows, gems and pearls with red around them. Below 1540px it sits centred above the footer.
- **Big screens:** `--big` (`scrapbook.css`) is 1.2 from 1700×1050, 1.45 from 2100×1300 and 1.7 from 2600×1550. The home notebook and the oracle draw are `zoom`ed by it, so on a 2560×1440 screen the notebook is 1636px wide, centred out past the column, and the oracle no longer looks small beside it (2026-12-11).

Tap targets: nav links, gallery nav, viewer buttons, contents lines, blackout-poem controls and sticker-sheet buttons are at least 44px tall; most other links get 10-12px vertical padding. Every hover effect is behind `@media (hover: hover) and (prefers-reduced-motion: no-preference)`, so touch screens get no sticky hover. There are no `(pointer: coarse)` rules.

## Shapes and depth

- **Radii:** notebook pages 14px on the outer corners, 3px at the spine (`.page`, `.half`, `.face`); a lone page 14px all round; gallery nav and viewer buttons 10px; buttons and the series tile tray 4px; the order sheet and the blackout page 3px; the clipboard 26px (`scrapbook.css`, `book.css`, `pages/work/[slug].astro`, `BlackoutPoem.astro`). Photos, tape and stickers have no radius; blob photos are masked to the shape of one of her paper blobs (`Cut.astro`).
- **Tilt is the depth:** mats, cards and stickers sit turned a few degrees (`--tilt`, `--r`, `rotate`). Index cards -1deg, the blackout page -.5deg, the postcard ±1deg.
- **Borders:** 1px `--edge` outline round a matted picture; 2px red rule under an index card's heading; 2px dashed ink round a "photo needed" blank (`.missing`); 2px dotted ink leaders on the contents page; 3px dotted paper edge on the postcard stamp.
- **Shadows:** drop shadows only, never box shadows, except on the everything board's pictures: they're rectangles, and a drop-shadow filter repaints every frame of the lift. There a picture has a hairline `0 1px 1.5px` at rest and `0 10px 18px` lifted out. A hovered margin piece gets the desk's lifted shadow, `0 14px 10px` (`Scatter.astro`). The notebook and spreads: `drop-shadow(0 10px 14px rgb(0 0 0 / .28))` (`scrapbook.css`, `book.css`). Desk tools and typewriter: `drop-shadow(0 6px 6px rgb(0 0 0 / .3))`, lifted on hover to `0 14px 10px` (`Desk.astro`). The big postcard: `drop-shadow(0 8px 10px rgb(0 0 0 / .25))`, and the note on it on a phone `0 6px 8px` (`WishCard.astro`).

## Components

Focus everywhere unless noted: `outline: 3px solid var(--ink); outline-offset: 3px` (`:focus-visible`, `scrapbook.css`; the product picture strip sets it again, since its thumbnails' 1px edge outranks it). No component styles `:active`; only the picture strip's step buttons style `:disabled` (faded to .3).

In Windows' high contrast mode (`forced-colors: active`) fills are dropped, so every button drawn by its fill (skip link, buy now, `.act`, shop links, series previous/next, the viewer's buttons) gets a 1px `ButtonText` border there and nowhere else (`base.css`, `SeriesBody.astro`). `tests/a11y.spec.mjs` fails on a new filled button without one.

**Links**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Skip link (`.skip`, first in `body`) | Paper chip, ink, 1.125rem, off screen at top -100px | n/a | Not styled | Drops to 12px from the top; ink outline, 2px offset (`base.css`) | n/a |
| Text link (`a`) | Inherits color, underlined, 4px offset | Not styled | Not styled | Global ink outline | Not styled |
| Nav (`.topnav a`) | Lora 700 italic, white, no underline, 44px min | 2px underline, 6px offset | Not styled | Global | n/a |
| Nav, current page | Ink, underlined | Same | Not styled | Global | n/a |
| Footer nav (`.foot-nav a`) | Lora 700 italic 1.5rem, white | Not styled | Not styled | Global | n/a |
| Shop text action (`.good a`, `.act`) | Inherits, underlined, 12px vertical padding | Red ink | Not styled | Global | n/a |
| Contents line (`Contents.astro`) | Title, dotted leader, piece count; 44px min; beside the list, a collage of the hovered series (`MoodBoard.astro`, `small="series"`), fitted to the list's whole height by `placement.fitBoard` | Title red ink and underlined; once the pointer rests on a line for 100ms, that series' collage lands in its place like a laid-down sheet (22px and .9deg off, a 3px overshoot, rest; three poses on twos, .25s; from below going down the list, above going up), and the old one goes as it lands, so there is never an empty frame or two at once; one collage at a time, a quick skim swaps nothing (DECISIONS.md 2026-12-15) | Not styled | Same as hover, plus outline | n/a |
| Everything board (`EverythingBody.astro`, /work/everything) | Her mood board (DECISIONS.md 2026-12-15, A3): every piece square-on in loose columns (about one per 190px, gap 22px, 12px on a phone) on one sheet, laid out by `placement.moodBoard` (seeded, so the same every visit). It opens with two rows of her work; then one of her bigger things (`boardThings` in `collage.ts`: typewriter, camera, scissors, rose...) every 2-4 pieces (4-6 on a phone), smaller than the art, never two down one column. Seven in ten pictures get a margin jewel over a corner, at the margin's sizes (half on a phone), never on her words (dirty kiss, blackout poems, sketchbook) or the middle of a neighbour. Without JS, a plain grid. The last line of my work's contents links to it | Pointed at or Tab-focused, only the picture lifts off (the lift-off, no zoom), over its neighbours, with its series and number on a white label; its jewel stays put on the board, under it. Nothing moves on scroll (Pearl, 2026-12-15: the pop-outs were distracting); clicked or tapped, it opens in the viewer, previous and next through every piece |
| Everything preview (`WorkBody.astro`, top of /work, above the contents) | The everything board in miniature (Pearl: "small notebook contained preview of the everything page"; Joe: "it should look like the everything page ... like a collage"): the same `MoodBoard.astro`, the first three pieces of every series, laid out at about everything's width and shrunk (`transform: scale(.55)`, `.42` on a phone, so a phone gets four small columns; not CSS `zoom`, which Firefox measures wrongly), on one notebook page headed "everything", signed like everything, with "see all N pieces" on a taped white slip in its lower right corner | A click opens the piece in the viewer on /work itself; Back closes it and stays on /work. For the eye only: hidden from screen readers and out of the Tab order, the "see all" link is the way in |
| In the papers collage (`ClipCollage.astro`, about's clippings section) | Beside her clippings, the rest of the row: three of her pieces (from three series, never her words) taped down at their own tilts, a bow, two gems and a pearl over their corners; picked and nudged afresh each build; not on phones (760px and down). Hidden from screen readers | Joe, 2026-12-15: "LGTM" |
| Detail viewer (`Viewer.astro`, series pages and everything) | One piece at a time on the dark backdrop with an info card on paper beside it (Pearl, 2026-12-15: "Show details like category, poem text, descriptions"): its kind of work / series (a link on everything, plain on its own series page), her "About each piece" words, a poem's words, line breaks kept, and the series' shop button (it sat between previous and next and covered them on a phone). On a wide screen the picture and the card are centred together as one group (`placement.besideCard`, `--pic-left`, `--pic-w`, `--info-left`); opening it pushes a history entry, so Back closes it; under 760px the card goes below the picture, as tall as its words up to 34vh (`--info-h`, measured by `scrapbook.js`), and scrolls | A click anywhere dark closes it, the empty band of the picture's own box included (`placement.insideContained`); a click on the picture, the card or a button doesn't |
| Series statement (`SeriesBody.astro`) | Her optional artist statement under the title: rich text on paper, 62ch wide, 4px radius, one gap above the tiles | n/a |
| Piece menu (`PieceMenu.astro`, in `Viewer.astro`) | Her typed menu on paper, tilted -1.5deg, 44px rows: send it as a postcard (the share sheet, or an email with the link), see the whole series (not on its own series page), the way to the shop: the series' own link (book a shoot, order a custom pet portrait), else "commission one like it" to the custom commission product (the shop if it's hidden), never "buy" on a piece that isn't for sale (Joe, 2026-12-16), copy a link to it | Opens on a right-click on any piece, on the page or in the viewer (shift + right-click keeps the browser's menu), and from "more" in the viewer for phones and keyboards; a popover, so outside clicks and Esc close it and focus goes back. A copied link (/work/collages#3) opens that piece |
| Gallery nav (`.gallery-nav a`) | Paper chip, 10px radius, 44px min | Underline | Not styled | Global | n/a |

**Buttons**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Ink button (`.buy`, `.product .act`, `.shop-link`) | Ink ground, white text, 4px radius, no underline | Red-ink ground | Not styled | Global | Not styled |
| Shop shelf verb (`.shelf .verb`) | Ink chip, white text | Underline; the card lifts (below) | Not styled | Same as hover | n/a |
| Sold-out stamp (`.sold-stamp`, a product ticked Sold out) | Not a button: Pearl Stamp in red ink inside a 3px red-ink box, 4px radius, rotated -6deg, where buy now was; "see what's in the shop" link 16px under it. A sold-out or hidden product is left off the shop, the home shelf and other products' "more" row; its page stays (DECISIONS.md 2026-12-14) | n/a | n/a | n/a | n/a |
| Viewer button (`.viewer button`) | Paper, ink, 10px radius, 44px min | Not styled | Not styled | 3px white outline, 2px offset | n/a |
| Viewer shop link | Paper, ink | White, red-ink text | Not styled | Global | n/a |
| Blackout control (`.bo-bar button`) | Lora 700 italic, underlined, 44px min | Red ink | Not styled | Ink outline, 2px offset | n/a |
| Sticker-sheet jewel (`.sticker-sheet button`) | Her jewel cutout in a 3-column grid, `cursor: grab`, 44px min | Not styled | Drag it off and drop it, or click it: it sticks in the margin, on a spot no decoration covers | 2px red-ink outline, 1px offset | n/a |
| Blackout word (pressed state is `aria-pressed`) | Plain word, 2px transparent border | Not styled | Kept: red-ink blob circle | Ink outline, 2px offset | After "black out the rest": unkept words become ink bars, out of the tab order |

**Pictures and cards**

| Variant | Rest | Hover | Pressed | Focus | Disabled |
|---|---|---|---|---|---|
| Taped mat (`.taped`) | White mat, tape centred on its top edge, never over the work | n/a | n/a | n/a | n/a |
| Series cover, shop good (`.covers`, `.good`) | Mat tilted by `--tilt` | Straightens to 0deg | Not styled | Global | n/a |
| Home shop card (`ShopShelf.astro`) | Mat tilted -2 to 2deg | The lift-off (the mat only) | Not styled | Same as hover | n/a |
| Desk link (`Desk.astro`) | Die-cut sticker: a 3px white edge round the cutout (four hard white drop shadows) or round the print (`outline`), the desk's drop shadow, and a white label with a 2px ink border, underlined, ending in →. Labels at the window's right edge hang left | The lift-off | 3px ink outline, 6px offset | Same as hover | n/a |
| Notebook cover (`.cover-link`) | A white-bordered print (`Snapshot.astro`) or taped, tilted | Straightens, scale 1.03 | Not styled | Out of tab order (`tabindex="-1"`); "see all" is the keyboard link | n/a |
| My work section title (`.section-link`, `WorkBody.astro`) | The group's name in Pearl Stamp on the spread's left page; the link wraps the `h2` and its hit area is the whole left page. Opens the series its big cover opens (Joe, 2026-12-16) | Title red-ink, 3px underline | 3px ink outline, 4px offset | Same as hover | n/a |
| Notebook mini picture (`SeriesNotes.astro`) | Tilted ±5deg | Straightens, scale 1.05, comes to front | Not styled | Out of tab order | n/a |
| Notebook blob (`.mini .deco`) | Turned `--r` | Turns 40deg more, scale 1.15 | Not styled | n/a | n/a |
| Press clipping (`.clip-paper`, the "In the papers" section, `PageBody.astro`) | Newsprint `#ebe6da` with grain, a torn edge (`clip-path`), tape, tilted by `--tilt`; mono paper name and date over a rule, "featuring" in red typewriter with her name on the highlighter pink, Lora headline underlined as the link out, her quote in italics behind a 3px red rule, signed "— {her name}" from Site details. Date and quote hide when empty | Global link hover on the headline | Not styled | Global | n/a |
| Series tile (`pages/work/[slug].astro`) | Square cell, whole piece on the page's paper, no white box, `object-fit: contain` | Picture scale 1.03 | Not styled | Global | n/a |
| Poem words (`details.words`, under a series tile) | "read it as text" summary, underlined, 44px min; her words in `pre-line` below when open | Not styled | Opens and closes | Ink outline, 2px offset | n/a |
| Picture descriptions (`descriptions` on a series, `altFor` in `site.ts`) | Not seen; a screen reader hears what the piece shows, then the series and its number ("… (sketchbook, 3 of 11)"). A poem's tile says its words follow; the viewer, everything page and oracle read the poem whole | Not styled | Not styled | Not styled | 2026-12-14: every piece has its words or a description, and a test fails on a new picture with neither |
| Product photo description (`imageAlt` on a product) | Not seen; the main photo's alt. Example frames reuse their art's series description (`shows` in `site.ts`) | Not styled | Not styled | Not styled | 2026-12-14: the content test fails on a product photo without one |
| Sticker sheet's "peel them all off" (`[data-peel-all]`) | Hidden while nothing is stuck; out of sight until tabbed to, then hung under the sheet (so the sheet keeps its size and seats); placing and peeling are said in its `role=status` line | Not styled | Underlined type, white | Default ring | 2026-12-14, WCAG 2.1.1 and 4.1.3 |
| Index card (`.card`) | White, -1deg, pinned | n/a | n/a | n/a | n/a |
| Garden card (`.garden .cards li`, /about) | White, 1px `--edge`, tilted ±1.5deg by `--tilt`, tape on every third; her note, then an underlined link out | Link turns red ink | Not styled | Global | n/a |
| Order sheet (`.board`, `.sheet`) | Clipboard photo clip over a tan board, white sheet | n/a | n/a | n/a | n/a |
| Thank-you sheet (`pages/shop/[slug]/thanks.astro`) | The product page's order sheet after paying: "order sheet / paid", the product photo taped on the left; "thank you!", "your order: <name>", her "After they pay" note, a receipt line, "questions? write to me" and an ink "back to the shop" button on the right. No price; kept out of search | n/a | n/a | n/a | n/a |
| Picture strip (`.strip`, product page) | 64x80 white frames, whole picture (`contain`), 1px `--edge` outline, under the product photo, scrolling sideways when long, with ‹ › step buttons either side (36x80, greyed at the ends); the shown one has a 2px ink outline (`aria-current`); "1 of N" under it. The big frame keeps the tallest picture's shape (`--frame`), so the strip never moves | Step button: `--edge` fill | Click: the picture swaps into the big frame (the link opens the picture without JS); the arrows step to the previous or next and scroll it into view; a mouse drags the strip sideways | Global | n/a |
| Product page shelf row (`ProductBody.astro`) | Up to three products from the product's own shelf ("more shoots" or "more zines, downloads and commissions", the other shelf if it's alone), photos whole, then "everything in the shop" | As series covers | Not styled | Global | n/a |
| Product facts (`.facts`, `ProductBody.astro`) | Under "buy now", plain lines in her typewriter at .9375rem: "what you get:" (Products, What you get), "shipping:" (Shipping; on a zine always, since she posts it), "questions? write to me" to /contact; an unfilled one says "needed". Not on a sold-out or shoot page (Joe, 2026-12-16, "3a") | Link as any text link | Not styled | Global | n/a |
| "New in the shop" spread (`ShopNotes.astro`, `FlipBook.astro`) | The home notebook's last spread, after her series: on the left "new in the shop", her pick's name in Pearl Stamp, the first paragraph of its description, "take a look" and "everything in the shop", two more things from the shop pasted in below (links to their pages); on the right its photo, taped. Her pick is Site details, New in the shop; none, sold out or hidden leaves the spread out. A stacked spread on a phone (Joe, 2026-12-16, "1b") | As the series pages | Not styled | Global | n/a |
| Photo needed (`.missing`) | 4:5 white box, 2px dashed ink | n/a | n/a | n/a | n/a |
| Margin piece (`.scatter .deco`) | Behind the pages, `cursor: pointer` | The peel | Click: peels up and sticks back down at a new angle | Not focusable (`aria-hidden` layer) | n/a |
| Stuck jewel (`.stuck-layer img`) | 80px, turned up to ±20deg, behind the pages; kept per page in `localStorage` | The peel | Click: lifts, turns and fades off over 320ms (an exit, speeding up, on twos), then is removed; with reduced motion it goes at once | Not focusable (`aria-hidden` layer) | n/a |

**Distinctive pieces:** the desk (`Desk.astro`), the turning notebook (`FlipBook.astro`, `book.css`), the open page (`OpenPage.astro`, one line on full-bleed paper), the blackout poem (`BlackoutPoem.astro`), the contents page (`Contents.astro`), the oracle draw (`Oracle.astro`: a random line from the ones she keeps under Site details, at first all from her syllabus, with a random one of her rectangular collages), the art/wish postcard (`WishCard.astro`), the postcard how-to (`PostcardExample.astro`), the detail viewer (`<dialog class="viewer">`, `pages/work/[slug].astro`), the sticker sheet (`StickerSheet.astro`), the colophon footer (`Layout.astro`). The 404 (`pages/404.astro`, its words in `content/pages/not-found.json`, which Pearl edits; `{address}`, `{page}`, `{probably}` and `{front page}` in them are filled in on the page) is a note in the typewriter: the typewriter types "wrong page", the address asked for and one of her "probably" lines, the guessed page appears in it in red-ink stamp once found (`[data-closest]`), and six die-cut stickers round it (white mats or a 3px white cut edge, a white slip with a 2px ink border under each) link to her work, the shop, about, postcards, pet portraits and contact.

## Motion

- **Variety:** every move picks its own amounts (Joe, 2026-12-15: "I need it to feel more random and different ... generally across the site"). A margin piece pastes in one of four ways (slid in at an angle, dropped and squashed, slapped down, tipped up and laid down), each with its own distance, turn, snap and length; a decoration presses on as it scrolls in, on twos, with its own lift, turn and snap (`pressOn`); the idle gestures at the edges (sway, lift, turn, press, snip, hop) pick new amounts every play. `motion.spec.mjs` checks that pieces don't paste in alike.

The header's oyster is her drawing retraced as an SVG (`kit/oyster-mark.svg`, Joe's pick B, 2026-12-15): bolder ink, a die-cut white edge and the desk light, 88px.

Tokens in `base.css`: `--ease-paper: cubic-bezier(.22, 1, .36, 1)` (a quick ease-out, no bounce) and `--dur-hover: .22s`. Hover and settle are CSS transitions. Everything else is `scrapbook.js`: scroll-linked styles, and Web Animations (`el.animate`) for the collage. There are no CSS `@keyframes`.

**The collage moves on twos.** The paste-up, edge gestures, pokes, stamps and stuck jewels play stepped poses at 12 a second (`FPS = 12`, `easing: 'steps(1, end)'`). The in-between poses get up to 1.5px and .4deg of jitter, and moves land with an easeOutBack snap (`back()`, c = 1.45). At most 3 pieces move at once (`MAX_MOVING`). Moves add onto a piece's own place and turn (`composite: 'add'`), and a turn is kept when the move ends (`commitTurn`). Her work and her words never move: the edge gestures skip anything inside `.taped`, `.tiles` or the notebook (`scrapbook.js`).

| What | How | Source |
|---|---|---|
| Lift-off (Joe's pick A, desk light, 2026-12-15) | One hover for every card on the site: series tiles, work covers, shop products and the home shelf, everything-board pieces, desk links. Pointed at (or Tab-focused), only the picture rises 8px over a soft shadow that grows under it (`drop-shadow(0 16px 12px rgb(0 0 0 / .32))` at rest height), in three poses on twos with a 12% overshoot (.55, 1.12, 1), and settles in two (.45, 0); added on top of the piece's own place and turn, so tilted mats stay tilted. Pointer devices only; not with reduced motion or "hold still" | `scrapbook.js` (the lift-off and peel) |
| Peel (Joe's pick B, 2026-12-15) | Loose collage (margin and page pieces, stickers, stuck jewels) pointed at tips up from its bottom-left corner: 18deg back in 3D, 6deg turned, 6px up, its shadow growing, four poses on twos in, two out. A click lets go of it first for its own poke or peel-off | `scrapbook.js` |
| Settle | A sticker scrolling in starts 1.12x and 9deg off, presses down over .42s (`--ease-paper`). Pieces already on screen at load start settled | `Deco.astro`, `scrapbook.js` |
| Paste-up | Margin pieces wait hidden (`.piece.wait`), then each slides in 120-180px from its own screen edge, turned 10-20deg, and snaps down. They come top to bottom, one at a time, 90-310ms apart, starting 250ms after load and then as you scroll to them | `scrapbook.js`, `Scatter.astro` |
| Life at the edges | Every 1.2-3.2s, one piece on screen (a decoration, a sticker or a desk tool) makes its own small move: bows sway, tape lifts, gems and stars turn 20-45deg and keep the turn, blobs and postcards press, scissors snip, anything else hops. Starts 2.5s after load; pauses in a hidden tab and skips hovered pieces | `scrapbook.js` `gestures` |
| Desk tips | Every 1-2.5s one desk link on screen (a tool or a taped print) tips 5-9deg and settles back with a small overshoot (.9s), on top of the edge moves; never a hovered one, never past 3 moves at once | `scrapbook.js` |
| Poke | Click any loose piece of collage (a margin piece, a page's cutout or sticker, a sticker band); one inside a link leaves the click to the link. It lifts 18px, scales 1.08, then sticks back down 12-32deg turned (.7s). Hovered, it lifts 1.05x with a softer shadow | `scrapbook.js`, `scrapbook.css` |
| Drift | About a third of margin pieces move against the scroll at ±.06 of their distance from mid-screen; only pieces near the screen update | `Scatter.astro`, `scrapbook.js` |
| Notebook turn | Scroll-linked `rotateY` from 0 to -180deg, each turn using the middle 60% of its stretch of scroll, ease-in-out, so the spread lies still between turns. Tabbing into a page scrolls to where it lies open | `scrapbook.js`, `book.css` |
| The notebook's jewels | The margin pieces beside the pinned notebook are hidden (`clearBesideBooks`). The notebook's own jewels pin with it and hold still; when a page turns, one or two of them make their gesture | `scrapbook.js`, `FlipBook.astro` |
| Typewriter hello | Her hello and tagline (or the 404's note: each run of text in turn, so its links stay links, with no pause where a link carries on the line) type key by key, once a visit (`sessionStorage`), 500ms after load, about 2.5s whatever the length (at most 70ms a key, four times longer after punctuation). The typewriter jolts 2px on each key (70ms). The untyped rest is there in transparent text (`.untyped`), so nothing reflows | `scrapbook.js`, `Desk.astro` |
| Stamped titles | Every `h1` and `h2` in `main` below the first screen (except the desk's) waits at `opacity: 0` (`.unstamped`) and is stamped in as it scrolls into view; a title already on screen at load is simply there, so it doesn't hold back the page's first full paint: from 1.18x and -6deg down to its place over 500ms on twos, with a fixed ink-grain mask (`.stamped`). Opacity rather than visibility keeps an unstamped title in the accessibility tree, find-in-page and print | `scrapbook.js`, `scrapbook.css` |
| Sticking a jewel | Pressed on the sheet, a jewel peels up off it from a corner and comes away under the pointer (4-5 poses on twos), its spot on the sheet left faint; dragged, it follows the pointer 1:1 under the one light; let go, it presses down there (a random 18-32% big and 8-25deg turned, the snap and a squash). A click without a drag picks it up until the next click puts it down (on the sheet, or Esc, puts it back). Enter or a screen reader puts it in the margin, mostly on the sheet's side, flying there along its own arc | `scrapbook.js` |
| Poof | A stuck jewel clicked off (or every one, with "peel them all off", in no order 40-120ms apart) squashes, lifts off its own way (20-40px, up to 60deg off straight up), turns 15-45deg and swells 25-50% as it fades over its last three poses, while 4-6 tiny copies burst out and spin away; seven poses on twos | `scrapbook.js` |
| Typed line | The open page types once at 60% in view: 45ms a character, 90ms after a space, the untyped rest in transparent text | `scrapbook.js` |
| Blackout | Unkept words fade to ink bars, background .35s, color .2s | `BlackoutPoem.astro` |
| Page change | Chromium and Safari 18.2+ (cross-document view transitions). The header holds still and the new page cuts in as an empty desk; each section on screen is then pasted onto it its own way (slid on from any angle, dropped and pressed flat, slapped down, or tipped up on a corner), on twos, top first at uneven gaps, with its titles and taped pictures after it; done in about .6-1s (`pasteUp`, Joe 2026-12-16: the whole page swaying in "on a string" was jarring). Forward and back are still told apart (an earlier history entry, up a level, or leftward along the nav). The open page's underline is its own bar (`.topnav .mark`) and slides to the new link (.25s ease-in-out). A header scrolled even partly away isn't paired; it's simply there. Option A, "a" (2026-12-13) | `transitions.css`, `scripts/transitions.js` |
| Picture grows into its page | A shop photo grows into its product page and back (`data-morph` on the list's links, `data-morph-target` on the product photo), whole (`object-fit: contain`) both ends, .34s `--ease-paper`; only from a picture on screen | `transitions.css`, `scripts/transitions.js` |
| Highlighter | A link in her writing (`.hl`, every link `RichText.astro` draws) has a red-ink underline; pointed at, a `--highlight` band 55% of the line high sweeps under it in three frames (.25s, `steps(3, end)`), each line of a wrapped link its own stroke. Pointer devices only | `scrapbook.css` |
| Name's o's | The o's in the footer's huge name are her pearl sticker (`.o-piece`, half the type size). They hold still. A real o stays under each pearl, unseen, so the name copies and reads as text | `ColophonBody.astro` |
| Postmark | "copy" beside her email (`CopyEmail.astro`, by the contact page's email and the postcard address; not in the footer) copies it; a round ink postmark with "copied", the day and her town (the first part of Site details' place) stamps over the button in three poses on twos (.33s) and stays. A screen reader hears "copied"; a refused copy says so and stamps nothing. Shown only where the browser can copy; the email link beside it still opens a mail app | `scrapbook.js`, `scrapbook.css` |
| Viewer | A series tile grows into the viewer (.34s) and shrinks back into the tile last shown (.27s, with the backdrop), when the tile is on screen; it opens on the copy the tile already loaded, then takes the full picture | `scrapbook.js`, `transitions.css` |

**Load.** `scrapbook.js` loads with `blocking="render"` (`Layout.astro`) and does its measuring on the first animation frame, so the collage and notebook are placed before first paint in every engine. What moves after that is deliberate: the margin paste-up (250ms in; "Fine, keep it", DECISIONS.md 2026-12-10), the typewriter (500ms in) and the stamped titles already on screen (200ms in). A page reached by a link fetches while the pointer rests on it (speculation rules, prefetch only so Plausible counts no visit nobody made, `Layout.astro`), and `transitions.js` is a blocking script in `<head>` so it can set up the page change before first paint.

**Hold still.** A button at the foot of every page (`ColophonBody.astro`, the slip of paper below "privacy") turns the site to its reduced-motion state in this browser: it keeps `pearl-still` in local storage and reloads where it is; `transitions.js` sets `html[data-still]` before first paint, which stops every CSS transition and animation and skips page changes, and `scrapbook.js` starts settled. Pressed, it's inked in (`aria-pressed`). Hidden where the operating system already asks for reduced motion, and where storage is blocked. The privacy page says it's kept.

**Reduced motion** (`prefers-reduced-motion: reduce`): everything is settled and in place. Nothing pastes in, drifts or gestures, the notebook shows as stacked spreads, the hello and the open-page line are simply there, titles aren't hidden, hover transitions are off, a poke just turns a piece and a stuck jewel just appears, and pages and the viewer change without a transition. Without JS the page is the same page standing still, and the sticker sheet's buttons do nothing.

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
- Every photo of hers is a rectangle, never masked into a blob: the blob spots are a print with a 5% white paper border (`Snapshot.astro`), the rest taped. Blobs stay as fabric collage pieces only (2026-12-11).
- The red and wine velvet bows carry the desk stickers' die-cut white edge wherever they sit (`scrapbook.css`), placed stickers included, so they show against the red table; option A of the bows mockup (2026-12-11).
- The oracle has a card dealt face up from the start, unmoving; tapping the deck draws a new one (2026-12-14).
- Every oracle card is the same size (500px tall, 300px wide): the picture fits whole (`object-fit: contain`) in what the quote leaves, so a new draw moves nothing on the page (2026-12-11).
- The open page's paper band is only as tall as its line plus clamp(56px, 10vh, 140px) above and below, not most of a screen (2026-12-11).
- One collage system on the home page, the margin collage; no pinned clusters mixed with scrolling pieces (2026-12-10).
- Motion: margin pieces paste in as they load (slide in from the edge and snap, one at a time) and keep moving in small gestures at the edges, 2-4 at once at most; not C, dragging the margin pieces (2026-12-10). The load-in at first paint stays ("Fine, keep it", 2026-12-10).
- Jewels beside the pinned notebook don't move while the page holds still ("looks fucking weird"); they pin with it and react only to page turns (2026-12-10).
- Keep her typewriter typing her hello, titles rubber-stamped in, and the sticker sheet visitors collage with ("a,b,g", 2026-12-10).
- The site works with the computer in dark or light mode by looking the same in both: light locked (2026-12-10).
- Prices show on a product's own page and on the shop page, never on share cards or the home page (2026-12-10; the shop page since 2026-12-16). Say "shop" plainly; "stamps for sale" read as something else (2026-12-10).
- No placeholder links on the shop; each product gets its own Stripe "buy now" button (2026-12-10).
- Links to other sites open in a new tab (2026-12-10).
- Don't use Joe Pastel; it is Joe's handwriting (`CLAUDE.md`).
- Pearl edits blocks in the CMS, so a design must survive her content (`docs/stack.md`, "What Pearl controls"); her words go on verbatim.
- Notebook pages are built from seven section layouts Pearl picks, adds and reorders (writing and a picture, two pages, one page, the back of a postcard, the postcard envelope, index cards, a row of stickers; 2026-12-11). The back of a postcard (`sections/Postcard.astro`, contact's last section) is drawn in CSS, not over the scanned card, so it grows with her message: "PostCard" in Lora small caps, a ruled line down the middle, her name, PO box (a line each; her town until it is set) and email from Site details on the address lines, and the picture she picks as the stamp, whole. On phones it stacks: message, then address. A new layout is a new template in `tina/schema.ts` and a branch in `PageBody.astro`; decoration inside a layout (the collage round a cut-out, the blobs by a taped picture, corner stickers from a short list) is fixed, so whatever she writes stays clear of it.

Patterns the code avoids on purpose: box shadows and gradient fills (the one gradient is the graph-paper ruling, `scrapbook.css`); small white text on red (white there is 24px+ or 19px+ bold; smaller text on red is ink, `docs/brand.md` and the `.colophon` comment); dark mode; CSS keyframe animation, except on the view-transition pseudo-elements, which need it (`transitions.css`); smooth tweened collage motion (it steps on twos); hover effects on touch screens.

## Example prompts

1. "Add a new section to the about page as a notebook spread: `<section class="spread">` with two `.page`s, the left one `.graph`. Heading in Pearl Stamp via `h2` (clamp(2.5rem, 5.6vw, 4.5rem)), body in Pearl Typewriter 1.0625rem. Tape her picture down with `.taped` and a tape cutout centred on the mat's top edge, never over the picture. At 760px and under it must become a top-bound notepad without new CSS. Check 320px for sideways scroll."
2. "Add a product to the shop: a `.good` on the order sheet with its mat tilted by `--tilt`, the title in Pearl Typewriter 1.1875rem, its price under it (1.125rem; Joe, 2026-12-16), and a `.buy` ink button, "take a look", to its own page (shoots too; white text, 4px radius, red ink `#c8070a` on hover). On its own page the "buy now" button goes to its Stripe Payment Link, and the price shows at clamp(2rem, 4vw, 3rem). An "ask" product (the custom commission) has "email me" instead, opening an email to her titled with the product's name, and "or write to" her address with the copy button under it; a price in words ("priced per piece") shows at 1.25rem; sits on the zines, downloads and commissions shelf, and an empty price or description says "price needed" / "description needed" in muted ink."
3. "Add a sticker to a page with `<Deco name=... x y w r>` from `public/kit/ref`, positioned so it covers no text and no work. Let it settle (scale 1.12 to 1 over .42s, `--ease-paper`) only if it starts off screen; it must scale to .7 at 600px and under. Then update DESIGN.md."

## Known gaps

- **Pressed states:** no `:active` style anywhere.
- **Disabled states:** no `:disabled` style; the site has no disabled controls yet.
- **Plain text link hover:** not styled (it stays underlined, no color change); `.more` links included.
- **Footer links hover:** not styled.
- **Viewer buttons hover:** not styled.
- **`(pointer: coarse)`:** no rules; touch relies on `(hover: hover)` gating only.
- **Small tap targets** (measured): one-letter words in the blackout poem ("a", "I") are 20px wide (37px tall).
- **Sticker-sheet buttons hover:** not styled.
- **Stuck jewels and the keyboard:** a stuck jewel peels off only by click; it sits in an `aria-hidden` layer with no keyboard or screen-reader way to remove it (`StickerSheet.astro`, `scrapbook.js`).
- **Fonts:** Pearl Stamp Circle is in `docs/brand.md` but not shipped or loaded. Lora 400 is declared in `base.css` but no rule sets non-italic Lora.
- **`--pearl`** is defined in `base.css` but unused.
- **CMS theme settings** (background color, heading font choice, `docs/stack.md`) don't exist yet; today every value is hard-coded in the CSS.
