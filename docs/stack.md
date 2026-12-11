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

The accounts start as Joe's and move to Pearl's later; nothing tied to an account is in the code (`TINA_CLIENT_ID`, `TINA_TOKEN` and the Cloudflare login are settings):

| Piece | Moving it to Pearl |
|---|---|
| GitHub repo | Settings → Transfer ownership; history and Actions come along, the old URL redirects |
| Tina Cloud | She makes a free account, connects the repo, and the two keys are swapped |
| Cloudflare | CI deploys with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (GitHub secrets); she makes a Workers token in her account and the two secrets are swapped. Her domain is bought in her account from the start, since moving a registered domain between accounts is the slow part |

## Editing it

`cd preview && npm run cms` starts the site with the editor at http://localhost:4321/admin/index.html, in local mode (no account; Save writes the files). The published site carries the hosted editor at `/admin/index.html`: she signs in with Tina Cloud and Save commits to `main`. `npm run admin` builds it, with the keys from GitHub secrets in CI or from `preview/.env.cloud` (git-ignored) on a Mac; it overwrites the local editor's `public/admin`, so restart `npm run cms` after it. `tina/schema.ts` is what she can edit; `src/data/site.ts` reads the files for the pages. `tests/content.spec.mjs` fails if a content file has a field the schema lacks, since Tina would drop it on her first save.

### What Pearl controls

Writing on the about, contact and postcards pages is one box per notebook page, not a field per paragraph (Joe, 2026-12-11), so a page can change shape without a code change: she writes it like a document, with headings, paragraphs, lists, quotes, links, bold and italic, and places the postcard pictures and her address from the box's Embed menu. The home page's greeting, about note and open-page line are boxes in Site details. Tina keeps each box in the JSON as Markdown (`parser: mdx`, since in JSON it defaults to plain Markdown, which reads the embeds as raw HTML); the site parses it with Tina's own parser (`src/lib/richText.ts`) and `src/components/RichText.astro` renders it. Lists that drive a layout (menu, series, products, books, garden cards) stay lists.

Now: every word, link, price, photo and list on the site (site details and menu, about, contact, postcards, bibliography, the page-not-found note and its sticker labels, each series and its pictures, each product and its Stripe link), and the order of the menu, series, products and books. In the editor she clicks text or a photo on the page to jump to its field, and the page changes as she types. That covers the menu and footer on every page and the home page's typewriter, notebook notes, open page, shelf and postcard too; their regions (Layout, Desk, FlipBook and the rest) claim no form, so each page still opens its own first.

How: each page's editable part is a body component (`src/components/bodies/`) inside `<Island>` (Tina's `<TinaIsland>`). The built site renders it from the JSON; in the editor, `/tina-island/[name]` (`src/lib/islands.ts`) re-renders it from Tina's copy of the data, which carries the field paths. That one route runs on request: on Cloudflare in the published site (`@astrojs/cloudflare`, every other page prerendered), on Node in `npm run cms` (`TINA_EDIT=1`, `astro.config.mjs`). Cloudflare has no disk, so photo sizes come from `src/data/kit-sizes.json`, written by `scripts/photo-variants.mjs`; a photo she has just uploaded shows from Tina's CDN, unsized, until the next deploy. Each page carries TinaIsland's one-line inline script, allowed by its hash in `public/_headers` (a test fails if that hash goes stale), and `public/editor-frame.js` lets Tina's bridge write HTML past the site's Trusted Types rule, only inside the site's own `/admin` frame.

Planned, per the editing model in `DECISIONS.md`:
- **Blocks** she can add and reorder on a page (hero, poem, photo series, collage spread, product, quote, text, full-bleed image), and a few **theme settings** (background color from pairs that pass contrast, heading font, which stickers decorate pages).

What she can't do: break the layout grid or pick unreadable color pairs. Uploaded photos get their sized copies at build time (`scripts/photo-variants.mjs`), and a series or product she adds gets its share card there too (`scripts/og-cards.mjs --missing`).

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
