# Stack

Researched 2026-12-09. Prices change; re-check before signing up.

| Layer | Pick | Cost |
|---|---|---|
| Site | **Astro 7** (7.4.14 on 2026-12-09; MIT; Cloudflare acquired the Astro company in Jan 2026) | free |
| CMS | **Storyblok**, Starter plan: 1 space, 2 seats, visual editor | free |
| Hosting | **Cloudflare Workers static assets**; rebuilt by a Storyblok webhook when she publishes | free |
| Selling | **Stripe Payment Links**, one per product (see `store-and-membership.md`) | no monthly fee; card fees only |
| Domain | see `domain-and-hosting.md` | ~$10–11/yr at cost |

## Why Storyblok

Pearl wants to change the look herself without code or AI; Joe wants to own the styling. Storyblok is the only free option where she can add, reorder and fill sections on a live visual preview of the real site. Joe writes each section as an Astro component, and she uses them like Canva blocks.

Production stays a static site. A second, server-rendered copy runs only as her live preview.

### What Pearl controls

- **Blocks** she can add and reorder on any page: hero, poem (real text, line breaks kept), photo series, single artwork plate, collage spread, product, quote, bibliography entry, postcard prompt, text, full-bleed image.
- **Site settings** (one Storyblok entry → CSS variables): background color (her red by default), heading font (Lora italic, Pearl Typewriter, Pearl Stamp), which stickers decorate pages, the nav order.
- **Products**: title, price, photos, description, Stripe Payment Link.

What she can't do: break the layout grid, pick unreadable color pairs (the color setting offers only pairs that pass contrast), or upload a 20 MB photo into the page (Storyblok's image service resizes).

## Runner-up and ruled out

| Option | Why not first |
|---|---|
| TinaCMS (free, 2 users) | Content stays in git, which is nice, but block editing happens in a sidebar rather than on the page. The runner-up if Storyblok's free plan changes |
| CloudCannon | Strong git-based visual editor, but $49–55/mo |
| Sanity | Free tier is generous, but Astro visual editing needs server output and reloads on each edit |
| Keystatic, Decap | Free, but forms only; no page building |
| Payload, Directus | Need a server and a database |
| Builder.io | True drag-and-drop, but pricing is now built around its AI products and the Astro SDK is unverified |
| Squarespace, Canva | What she's leaving: monthly cost, and Canva sites can't sell |

## Sources

[Storyblok pricing](https://www.storyblok.com/pricing) · [Storyblok Astro live preview](https://www.storyblok.com/mp/announcing-stable-live-preview-for-storybloks-astro-sdk) · [Tina pricing](https://tina.io/pricing) · [Tina Astro](https://tina.io/docs/contextual-editing/astro) · [CloudCannon pricing](https://cloudcannon.com/pricing/) · [Sanity pricing](https://www.sanity.io/pricing) · [Keystatic](https://keystatic.com/) · [Decap blog](https://decapcms.org/blog/) · [Payload joins Figma](https://www.figma.com/blog/payload-joins-figma/) · [Directus pricing](https://directus.com/pricing) · [Cloudflare acquires Astro](https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/) · [Astro 6](https://astro.build/blog/astro-6)
