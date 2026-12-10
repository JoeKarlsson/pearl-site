# Pearl Monroe's website

Pearl Monroe is a poet, artist and photographer in Saint Paul, Minnesota. This repo is the new home for her site as she leaves Squarespace (ontheshelfstudio.com) and her Canva draft (pearlmonroe.my.canva.site), rebranding under her own name.

Right now it holds the planning: the knowledge base in `docs/`, her logo and favicons in `brand/`, and a script that pulls every image and font from both old sites. The site itself gets built once she picks a design direction; `preview/` holds the four directions she's choosing between.

## Layout

| Path | What |
|---|---|
| `docs/` | Knowledge base: brief, inventory of both sites, stack, store and membership, domain and hosting, brand |
| `brand/` | Oyster sticker, favicons, web manifest |
| `scripts/pull-assets.mjs` | Crawls both old sites and saves every image and font to `assets/` (gitignored, ~190 MB) with `assets/manifest.json` |
| `preview/` | The four clickable directions (A, B, C, F) Pearl picks from, live at https://pearl-preview.joekarlsson1.workers.dev |
| `.mockups/` | Earlier design rounds and the editor bake-off (gitignored, local only) |
| `DECISIONS.md` | Every verdict from Joe and Pearl, dated. Outranks everything else here |
| `pearl-fonts/`, `pastel-font/` | Separate repos for the hand-made fonts (gitignored here) |

## Pull the old sites' assets

```sh
npm install
npx playwright install chromium   # once
npm run pull-assets
```

## Update the preview

```sh
cd preview
npm install
npm run deploy   # builds, then uploads to Cloudflare Workers (needs `npx wrangler login` once)
```
