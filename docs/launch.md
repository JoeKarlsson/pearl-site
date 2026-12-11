# Launch runbook

The site passes the launch checklist on the preview (pearl-preview.joekarlsson1.workers.dev). It stays there, out of search, until Pearl has her domain (DECISIONS.md, 2026-12-10). This page is everything left, in order. `<domain>` is her domain once she picks it (pearlmonroe.com is registered to someone since 2016; check whether it's hers first, `docs/domain-and-hosting.md`).

## 1. From Pearl, before launch

She can type most of these into the editor herself (TinaCMS, `npm run cms` in `preview/`).

| What | Where it goes | Until then |
|---|---|---|
| A Stripe Payment Link for each "buy now" product (5) | Shop → each product → "Stripe Payment Link"; issue #1 | the buttons go nowhere; the `fixme` test in `tests/decisions.spec.mjs` turns on when they're in |
| Descriptions for 6 products | Shop → each product → description | the page shows "description needed" |
| Her PO box | Settings → "PO box" | postcards shows "PO BOX [needed]" |
| The text of her poems (dirty kiss, blackout poems) and a line about each piece | needs a text field per picture in `tina/schema.ts` (not built) | poems are pictures only: screen readers, Google and AI answers can't read them |
| Whether AI training crawlers may read the site | DECISIONS.md, then the zone's AI Crawl Control | all crawlers are allowed |
| The digital garden: keep or fold into about | `docs/inventory.md` | `/diggarden` gets the 404's closest-page guess |

## 2. Domain and hosting (Cloudflare)

Follow the launch checklist's "Domain, DNS and email" section (`~/.claude/knowledge/site-launch-checklist.md`). For this site:

1. Register `<domain>` at Cloudflare Registrar, or move its nameservers to Cloudflare. Turn on DNSSEC.
2. Serve the Worker on it: in `preview/wrangler.jsonc` add `"routes": [{ "pattern": "<domain>", "custom_domain": true }]`, plus a Redirect Rule `www.<domain>` → `https://<domain>` (301, path kept).
3. SSL/TLS: minimum TLS 1.2, Always Use HTTPS on, HSTS 12 months with No-Sniff.
4. Security → Bots: Bot Fight Mode off; AI Crawl Control set to what Pearl chose (Cloudflare blocks training crawlers on new zones by default); Cloudflare's managed robots.txt off, so the site's own robots.txt is served.
5. Email: Email Routing catch-all to hellopearlmonroe@gmail.com, SPF `v=spf1 include:_spf.mx.cloudflare.net ~all`, DMARC `v=DMARC1; p=reject; adkim=s; aspf=s` (she sends from Gmail, not from the domain).
6. ontheshelfstudio.com: move it to Cloudflare (`docs/domain-and-hosting.md`), then a Redirect Rule, all requests, 301, Dynamic `concat("https://<domain>", http.request.uri.path)`. `preview/public/_redirects` already sends every old Squarespace URL to its new page.

## 3. The launch commit

- `preview/astro.config.mjs`: `site: 'https://<domain>'`. Canonicals, share cards, the sitemap, robots.txt, security.txt, JSON-LD and the Plausible domain all follow it.
- `preview/public/_headers`: delete the `X-Robots-Tag: noindex, nofollow` line.
- Redraw the visual baselines only if a test fails on them (`npm run test:visual:update`, needs Docker).
- `npm run deploy` (it runs the tests first).

## 4. Search and analytics

1. Search Console: a Domain property for `<domain>` (TXT record added by hand in Cloudflare), then submit `https://<domain>/sitemap.xml`.
2. Bing Webmaster Tools: Import from Google Search Console.
3. Plausible: add the site `<domain>` with goals `404`, `JS Error` and `Outbound Link: Click`, and link Search Console. The tag is already on every page (`preview/public/analytics.js`, `Layout.astro`); events for a host with no Plausible site are dropped.
4. An uptime check on `https://<domain>/`.

## 5. Check it live

- `curl -sI` on `http://` and `https://`, bare and `www`: each ends on `https://<domain>/` in one hop.
- `curl -sI https://<domain>/ | grep -i -E 'x-robots|strict'`: no X-Robots-Tag, HSTS present. `curl --tls-max 1.1` fails.
- `/robots.txt`, `/sitemap.xml` and `/.well-known/security.txt` name `<domain>`.
- An old link (`https://ontheshelfstudio.com/store/p/gift-card`) lands on `/shop/gift-card`.
- Google's Rich Results Test on a product page; a real share on one network (opengraph.xyz first).
- A buy button opens Stripe; Plausible's realtime view shows the visit.
- Real iPhone Safari, in dark mode, on cellular, including dragging a jewel off the sticker sheet with a finger; desktop Safari on the home notebook's second spread (headless WebKit draws a turned page's back mirrored; check it isn't real).
- A few days later: Search Console coverage, and the 404 paths in Plausible (301 any real one hit more than once).

## Done on the preview (2026-12-10)

Metadata, share cards, icons and manifest on every page; sitemap, robots, security.txt (expires 2027-12-10, a test fails a month before); Person and Product JSON-LD; security headers with a strict CSP and Trusted Types; light locked so dark mode looks the same on every engine; old URLs 301 in one hop; Plausible tag with 404 and JS-error events and a privacy line; a skip link; axe clean on every page; tests on desktop Chrome, a Pixel, an iPhone and desktop Safari, plus text-cut-off, 2560px column, JavaScript-off and visual-baseline checks, all in CI's pinned Playwright image; zizmor and Dependabot (with a 7-day cooldown) on the repo.
