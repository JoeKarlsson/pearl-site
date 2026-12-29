# Stack

Researched 2026-12-09; CMS changed to TinaCMS on 2026-12-10 (see `DECISIONS.md`). Prices change; re-check before signing up.

| Layer | Pick | Cost |
|---|---|---|
| Site | **Astro 7** (MIT; Cloudflare acquired the Astro company in Jan 2026) | free |
| CMS | **TinaCMS** with **Tina Cloud**'s free plan ("$0 Forever", 2 users): her edits become commits to the repo | free |
| Hosting | **Cloudflare Workers static assets**, rebuilt when a commit lands on `main` | free |
| Selling | **Stripe Payment Links**, one per product (see `store-and-membership.md`) | no monthly fee; card fees only |
| Domain | see `domain-and-hosting.md` | ~$10–11/yr at cost |

## Why Tina

Her content stays in her own git repo as plain JSON (`preview/src/content/`), so nothing is locked in a vendor's database: if Tina's free plan ends, the site and every word of it are still hers. Tina Cloud only signs her in and turns Save into a commit. Nothing runs on Joe's server.

The accounts started as Joe's and move to Pearl's one at a time; nothing tied to an account is in the code (`TINA_CLIENT_ID`, `TINA_TOKEN` and the Cloudflare login are settings):

| Piece | Moving it to Pearl |
|---|---|
| GitHub repo | Settings → Transfer ownership; history and Actions come along, the old URL redirects |
| Tina Cloud | She makes a free account, connects the repo, and the two keys are swapped |
| Cloudflare | Done 2026-12-16: CI deploys to her account with `CLOUDFLARE_API_TOKEN` (an account-owned Workers token made in her account) and `CLOUDFLARE_ACCOUNT_ID` (GitHub secrets), served at her domain, pearlmonroe.fyi (in her account too, live since 2026-12-19; the workers.dev address is off) |

## Editing it

`cd preview && npm run cms` starts the site with the editor at http://localhost:4321/admin/index.html, in local mode (no account; Save writes the files). The published site carries the hosted editor at `/admin/index.html`: she signs in with Tina Cloud and Save commits to `main`. `npm run admin` builds it, with the keys from GitHub secrets in CI or from `preview/.env.cloud` (git-ignored) on a Mac; it overwrites the local editor's `public/admin`, so restart `npm run cms` after it. `tina/schema.ts` is what she can edit; `src/data/site.ts` reads the files for the pages. `tests/content.spec.mjs` fails if a content file has a field the schema lacks, since Tina would drop it on her first save.

### What Pearl controls

About, contact, postcards and any page she adds are **Pages** (`src/content/pages/*.json`, the file name its address): a list of sections she adds, deletes and drags into order, like Squarespace's sections (Joe, 2026-12-11). Each section is a notebook spread in one of six layouts Joe designed (`tina/schema.ts` `sections`, drawn by `src/components/bodies/PageBody.astro` and `src/components/sections/`): writing and a picture (the picture filling its page, taped on, or a print with a collage round it; on either side), two pages of writing, one page of writing, writing and the postcard envelope, index cards, and a row of stickers. She picks each page's corner sticker and paper, and whether the page has the sticker sheet; the page's title is stamped on its first spread. A new page from **Add File** gets its address from its title (`pageSlug`, never one the site already uses) and is served by `src/pages/[page].astro`; she adds it to the menu in Site details. A test fails if a menu item goes to a page that doesn't exist.

Each writing box is one rich-text field, not a field per paragraph (Joe, 2026-12-11): she writes it like a document, with headings, paragraphs, lists, quotes, links, bold and italic, and places the postcard pictures, her postcard address and her email and links from its Embed menu. The home page's greeting, about note and open-page line, and the postcard project's name and prompt, are in Site details. Tina keeps each box in the JSON as Markdown (`parser: mdx`, since in JSON it defaults to plain Markdown, which reads the embeds as raw HTML); the site parses it with Tina's own parser (`src/lib/richText.ts`) and `src/components/RichText.astro` renders it. Lists that drive a layout (menu, series, products, books, index cards) stay lists. Tina can't give one field name different types in two layouts, so the index cards' picture is `tapedPicture` and the sticker row's choice is `strip`.

Known Tina bug (3.15.2, checked 2026-12-11 in the hosted editor; reported as tinacms/tinacms#8160): pressing **Reset** while a section she just added has its own form open blanks the editor (`getFieldGroup` reads `_template` of the removed item). Reloading brings it back and nothing is lost; going back to the section list before Reset avoids it.

Every page also has an optional **Search & sharing** group (Site details for the home page; Pages, My work, Shop, each product, Bibliography): a title for the tab and search results (used as the whole title), a description, and a share picture. Left empty, `Layout.astro` uses the page's title, its first paragraph (or the tagline) and the share card `scripts/og-cards.mjs` drew for it. A product left empty, and every series, describe themselves from their own fields.

Now: every word, link, price, photo and list on the site (site details and menu, every page's sections, bibliography, the page-not-found note and its sticker labels, each series and its pictures (with an optional artist statement under its title and her optional words about each piece, beside it in the detail view), each product and its Stripe link), and the order of the menu, series, products and books. In the editor she clicks text or a photo on the page to jump to its field, and the page changes as she types. That covers the menu and footer on every page (the font credit too) and the home page's typewriter, desk links, notebook notes, open page, shelf and postcard too. On the desk (**Home desk** in Site details) she sets each of the eight pieces' label and link, and each photo's picture; where they lie, the tools and the tape stay Joe's design, so no edit can break the layout; their regions (Layout, Desk, FlipBook and the rest) claim no form, so each page still opens its own first.

How: each page's editable part is a body component (`src/components/bodies/`) inside `<Island>` (Tina's `<TinaIsland>`). The built site renders it from the JSON; in the editor, `/tina-island/[name]` (`src/lib/islands.ts`) re-renders it from Tina's copy of the data, which carries the field paths. That one route runs on request: on Cloudflare in the published site (`@astrojs/cloudflare`, every other page prerendered), on Node in `npm run cms` (`TINA_EDIT=1`, `astro.config.mjs`). The editor reaches it with a POST, which Cloudflare's static files answer 405, so `cloudflare.config.ts` sends `/tina-island/*` to the Worker first (`runWorkerFirst`); without that the editor shows no fields on any page (2026-12-16). `tests/site.spec.mjs` checks the route answers, and `scripts/editor-fields.mjs` checks the live site gives every region its fields, after each deploy and daily (`.github/workflows/editor.yml`). Pages reach the editor through `/admin/bridge.js`, which `editorBridge` in `astro.config.mjs` copies into the deployed build (tinacms/tinacms#8247); the same script checks it's there, and `tests/site.spec.mjs` opens every page in an editor frame. Cloudflare has no disk, so photo sizes come from `src/data/kit-sizes.json`, written by `scripts/photo-variants.mjs`; a photo she has just uploaded shows from Tina's CDN, unsized, until the next deploy. Each page carries TinaIsland's one-line inline script, allowed by its hash in `public/_headers` (a test fails if that hash goes stale), and `public/editor-frame.js` lets Tina's bridge write HTML past the site's Trusted Types rule, only inside the site's own `/admin` frame.

Design settings (Joe, 2026-12-16), each defaulting to the site as Joe designed it:
- **Margin collage** on every page (Pages, Site details for home, My work, Shop, Bibliography): usual, light (every other row down each side) or none (`Scatter.astro`, `thinned` in `src/data/collage.ts`).
- **Home notebook** in Site details: which series the home notebook turns through, in her order (`notebookSeries` in `src/data/site.ts`). A series she deletes drops out of it.
- **Bows, gems and pearls** in Site details: checkboxes over her kit (`src/data/tchotchkes.ts`). The margins, the notebook's pinned jewels, the everything board, the in-the-papers collage and the sticker sheet use only the ticked ones; a kind she unticks entirely gives its share to the others. Hand-placed pieces (the desk, the shelf, the postcard, the notebook's centre bow) stay Joe's design.
- **Oracle cards** in Site details: the lines on the home page's oracle draw, each with who said it and an optional book.
- The header spells her **Name** from Site details.

Planned, per the editing model in `DECISIONS.md`: a background color from pairs that pass contrast and a heading font, and sections for the home page, the shop and her work.

What she can't do: break the layout grid, pick unreadable color pairs, or untick every jewel or every notebook series (the editor refuses to save). Uploaded photos get their sized copies at build time (`scripts/photo-variants.mjs`), and a series, product or page she adds gets its share card there too (`scripts/og-cards.mjs --missing`), unless she picked a share picture for it. An existing card isn't redrawn when she renames what it shows; run `node scripts/og-cards.mjs` for that.

## Runner-up and ruled out

| Option | Why not first |
|---|---|
| Storyblok (free, 2 seats) | The best on-page visual editor, but her content would live in Storyblok's database rather than her repo |
| Self-hosted Tina backend | Needs its own database (MongoDB or Vercel KV) and login system, documented for Vercel or Netlify; more for her to own, nothing gained |
| CloudCannon | Strong git-based visual editor, but $49–55/mo |
| Sanity | Free tier is generous, but Astro visual editing needs server output and reloads on each edit |
| Keystatic, Decap | Free, but forms only; no page building |
| Payload, Directus | Need a server and a database |
| Builder.io | True drag-and-drop, but pricing is now built around its AI products and the Astro SDK is unverified |
| Squarespace, Canva | What she's leaving: monthly cost, and Canva sites can't sell |

## Sources

[Tina self-hosted](https://tina.io/docs/self-hosted/overview) · [Storyblok pricing](https://www.storyblok.com/pricing) · [Storyblok Astro live preview](https://www.storyblok.com/mp/announcing-stable-live-preview-for-storybloks-astro-sdk) · [Tina pricing](https://tina.io/pricing) · [Tina Astro](https://tina.io/docs/contextual-editing/astro) · [CloudCannon pricing](https://cloudcannon.com/pricing/) · [Sanity pricing](https://www.sanity.io/pricing) · [Keystatic](https://keystatic.com/) · [Decap blog](https://decapcms.org/blog/) · [Payload joins Figma](https://www.figma.com/blog/payload-joins-figma/) · [Directus pricing](https://directus.com/pricing) · [Cloudflare acquires Astro](https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/) · [Astro 6](https://astro.build/blog/astro-6)
