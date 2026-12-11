# Developing Pearl Monroe's website

Pearl's own guide to the site is the README. This page is for building it; paths are from the repo root.

Pearl Monroe is a poet, artist and photographer in Saint Paul, Minnesota. This repo is the new home for her site as she leaves Squarespace (ontheshelfstudio.com) and her Canva draft (pearlmonroe.my.canva.site), rebranding under her own name.

Right now it holds the planning: the knowledge base in `docs/`, her logo and favicons in `brand/`, and a script that pulls every image and font from both old sites. She picked the scrapbook direction; `preview/` is that site, being fine-tuned before launch.

## Layout

| Path | What |
|---|---|
| `docs/` | Knowledge base: brief, inventory of both sites, stack, store and membership, domain and hosting, brand |
| `brand/` | Oyster sticker, favicons, web manifest |
| `scripts/pull-assets.mjs` | Crawls both old sites and saves every image and font to `assets/` (gitignored, ~190 MB) with `assets/manifest.json` |
| `preview/` | The scrapbook site (Astro), live for review at https://pearl-preview.joekarlsson1.workers.dev. Rebuild the share cards with `node scripts/og-cards.mjs` after adding a page |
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

Every push to `main` deploys on its own once CI's tests pass (`.github/workflows/test.yml`), including Pearl's saves from the editor. By hand:

```sh
cd preview
npm install
npm run deploy   # by hand: builds the editor and site, tests, uploads to Cloudflare Workers (needs `npx wrangler login` once, and `TINA_CLIENT_ID` and `TINA_TOKEN` in a gitignored `preview/.env.cloud`, which a new worktree doesn't have: push to main instead)
```

## Edit the content

Pearl's words, photos, products and lists are JSON files in `preview/src/content/`, edited in TinaCMS:

```sh
cd preview
npm run cms   # site at http://localhost:4321, editor at http://localhost:4321/admin/index.html (local mode: Save writes the files)
```

See `docs/stack.md` for the schema, the accounts and how they move to Pearl.

## Tests

```sh
cd preview
npm test   # builds, serves it with wrangler dev, and runs Playwright at desktop and phone sizes
```

`tests/site.spec.mjs` checks every page: metadata, axe, no sideways scroll, nothing decorative over text or Pearl's work, image weight. `tests/decisions.spec.mjs` pins the verdicts in `DECISIONS.md`; when a verdict changes, change its test. GitHub Actions runs both on every push and pull request, and keeps a trace of any failure as the `test-results` artifact.
