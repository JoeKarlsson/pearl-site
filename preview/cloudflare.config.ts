import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'pearl-preview',
    compatibilityDate: '2026-12-01',
    assets: {
      // each site's own 404.html is the nearest one up the tree
      notFoundHandling: '404-page',
      // the static files answer any post 405, so every route that takes one goes to the Worker first: /api/checkout
      // (the cart's "check out") and /tina-island/ (where Pearl's editor gets each page's form fields; without it
      // the editor shows no fields: tests/site.spec.mjs and scripts/editor-fields.mjs check it)
      runWorkerFirst: ['/api/*', '/tina-island/*'],
    },
    // keeps the Worker's logs (the checkout route's errors, e.g. a missing key or a refusal from Stripe) to read in
    // the Cloudflare dashboard under Workers → pearl-preview → Logs
    observability: { enabled: true },
    // her domain (DECISIONS.md 2026-12-16); www.pearlmonroe.fyi 301s here through a Redirect Rule in her Cloudflare zone
    domains: ['pearlmonroe.fyi'],
    // the old pearl-preview.pearlmonroe.workers.dev address and per-version preview URLs are off, so the site has one
    // address and search engines never find a second copy of it
    workersDev: false,
    previewUrls: false,
  },
});
