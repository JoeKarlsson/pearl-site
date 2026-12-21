# Launch runbook

**Launched on pearlmonroe.fyi on 2026-12-19.** `<domain>` below is pearlmonroe.fyi. The steps stay as the record of how; this is where each stands.

Done 2026-12-19:

- The launch commit (section 3) and its deploy; the workers.dev address and preview URLs are off (`preview/wrangler.jsonc`).
- pearlmonroe.fyi: TLS 1.2 minimum, Always Use HTTPS, HSTS 12 months with No-Sniff (no subdomains, no preload), DNSSEC (Cloudflare Registrar adds the DS itself), a proxied `www` AAAA `100::` and a Redirect Rule `*://www.pearlmonroe.fyi/*` → `https://pearlmonroe.fyi/${2}` (301, query kept), DMARC reject, Email Routing's MX and SPF.
- ontheshelfstudio.com: the same TLS and HSTS settings, a Redirect Rule `*://*ontheshelfstudio.com/*` → `https://pearlmonroe.fyi/${3}` (301, query kept), `v=spf1 -all` and DMARC reject (it sends no mail).
- Stripe: all 7 Payment Links return buyers to `https://pearlmonroe.fyi/shop/<slug>/thanks[/digital]`; the business website already read pearlmonroe.fyi.
- Tina Cloud: `https://pearlmonroe.fyi` added to the project's Site URLs, so her editor signs in there.
- Plausible: the preview's site renamed to pearlmonroe.fyi (Site settings → Change domain), keeping its history, goals, Pearl's access and the email reports.
- Search Console: Domain property `sc-domain:pearlmonroe.fyi` (TXT record in Cloudflare; keep it) and the sitemap submitted.
- Bing Webmaster Tools: imported from Search Console (joekarlsson.io left out as a redirect-only host) and the sitemap submitted. Plausible's Search Console integration is linked to `sc-domain:pearlmonroe.fyi` (josephcarlson1).
- Email: Pearl verified hellopearlmonroe@gmail.com and the catch-all forwards anything@pearlmonroe.fyi to it.
- Uptime: Gatus checks `Pearl Monroe · public` (200 and cert) and `Pearl Monroe ontheshelfstudio.com · public` (301), in the homelab repo's `opentofu/services/gatus/config/endpoints-sites.yaml`.
- Section 5's curl checks: every http/https, bare/www variant reaches `https://pearlmonroe.fyi/` in one hop; no X-Robots-Tag; HSTS; TLS 1.1 refused; robots.txt, sitemap and security.txt name the domain; `https://ontheshelfstudio.com/store/p/gift-card` lands on `/shop/gift-card`.

Still open:

- ontheshelfstudio.com's transfer to Cloudflare Registrar was still pending on 2026-12-19 (Squarespace shows `pendingTransfer`); once it lands, turn on auto-renew and DNSSEC there.
- Bot settings: Cloudflare's AI bot blocking is off on the zone; robots.txt alone keeps training crawlers out, as DECISIONS.md 2026-12-10 asks.
- The section 5 checks that need a person: a real iPhone, an iPad sticker drag, desktop Safari's second spread, a test purchase, the Rich Results Test, and a few days later Search Console coverage and Plausible's 404s.

Checked 2026-12-21 (SEO audit):

- Google: the home page is indexed (crawled 2026-12-19); `/shop` and `/work/blackout-poems` read "Discovered - currently not indexed"; the page indexing report is still processing. Google and Bing both read the sitemap, 29 pages, no errors. No search impressions yet.
- Plausible's only 404 is our own test (`/analytics-check-404`, 2026-12-16), and its 3 Checkout Failed events are from 2026-12-16 too, before launch.
- Plausible's Asset Failed events since launch are Cloudflare Web Analytics: Cloudflare adds `static.cloudflareinsights.com/beacon.min.js` to every page and the CSP blocks it. Turned off 2026-12-21 in Pearl's account (Analytics → Web analytics → pearlmonroe.fyi → Manage site → Disable), so an Asset Failed event after that is a real one.
- Old ontheshelfstudio.com paths reach their new page in two 301s (domain, then path); only its home page takes one.

## 1. From Pearl, before launch

She can type most of these into the editor herself (TinaCMS, `npm run cms` in `preview/`).

| What | Where it goes | Until then |
|---|---|---|
| A bank account for payouts | Stripe → Settings → Linked accounts and payouts → Add a bank account (only she can) | sales collect in Stripe and never reach her bank |
| Her Minnesota sales tax registration | Stripe → Tax → Registrations → add Minnesota, once she has her Minnesota tax ID | Stripe Tax is on at every checkout but charges $0 tax |
| Check the poem transcriptions (My work → dirty kiss / blackout poems → "Words in the pictures"); one word in "a spell for building your power" is `[illegible]` | the CMS | the guess stays marked |
| Check the picture descriptions (My work → each series → "What the pictures show") and the sketchbook's hand-lettered spread under "Words in the pictures"; name the writers in the self/shelf portraits, and write out the vase blackout poem's kept words (self/shelf, 9 of 10: only "blossom" can be read from the photo) | the CMS | descriptions stay; portraits stay unnamed |

## 2. Domain and hosting (Cloudflare)

The Worker runs in Pearl's Cloudflare account since 2026-12-16 (Joe is an Administrator there), and pearlmonroe.fyi is already active in it; it isn't pointed at the site until Joe says so (DECISIONS.md, 2026-12-16).

Follow the launch checklist's "Domain, DNS and email" section (`~/.claude/knowledge/site-launch-checklist.md`). For this site:

1. Register `<domain>` at Cloudflare Registrar, or move its nameservers to Cloudflare. Turn on DNSSEC.
2. Serve the Worker on it: in `preview/wrangler.jsonc` add `"routes": [{ "pattern": "<domain>", "custom_domain": true }]`, plus a Redirect Rule `www.<domain>` → `https://<domain>` (301, path kept).
3. SSL/TLS: minimum TLS 1.2, Always Use HTTPS on, HSTS 12 months with No-Sniff.
4. Security → Bots: Bot Fight Mode off and Cloudflare's managed robots.txt off, so the site's own robots.txt is served; it keeps AI training crawlers out and lets search crawlers in (DECISIONS.md 2026-12-10). Both were already so on pearlmonroe.fyi; its AI bot blocking is off too, which robots.txt covers.
5. Email: Email Routing catch-all to hellopearlmonroe@gmail.com, SPF `v=spf1 include:_spf.mx.cloudflare.net ~all`, DMARC `v=DMARC1; p=reject; adkim=s; aspf=s` (she sends from Gmail, not from the domain).
6. ontheshelfstudio.com: move it to Cloudflare (`docs/domain-and-hosting.md`), then a Redirect Rule, all requests, 301, Dynamic `concat("https://<domain>", http.request.uri.path)`. `preview/public/_redirects` already sends every old Squarespace URL to its new page.

7. Stripe: every Payment Link's "after payment" redirect points at pearl-preview.pearlmonroe.workers.dev/shop/<slug>/thanks (and `/thanks/digital`). Switch each to `https://<domain>/...` (Stripe → Payment Links → each link → After payment), and the business website under Settings → Business details. The cart's checkout returns buyers to whatever domain they came from, so it needs no change; if the site moves to a new Worker, set its `STRIPE_CHECKOUT_KEY` secret there first (docs/store-and-membership.md, "The cart"), or "check out" fails.

## 3. The launch commit

- `preview/astro.config.mjs`: `site: 'https://<domain>'`. Canonicals, share cards, the sitemap, robots.txt, security.txt, JSON-LD and the Plausible domain all follow it.
- `preview/public/_headers`: delete the `X-Robots-Tag: noindex, nofollow` line.
- Redraw the visual baselines only if a test fails on them (`npm run test:visual:update`, needs Docker).
- `npm run deploy` (it runs the tests first).

## 4. Search and analytics

1. Search Console: a Domain property for `<domain>` (TXT record added by hand in Cloudflare), then submit `https://<domain>/sitemap.xml`.
2. Bing Webmaster Tools: Import from Google Search Console.
3. Plausible (Joe's server): add the site `<domain>`, give Pearl's guest invite there, turn on the weekly Monday report and traffic spike alerts (10 current visitors) for her and Joe under Email reports, and link Search Console. Copy the preview site's goals (`pearl-preview.pearlmonroe.workers.dev`, Settings → Goals): store `Product Click`, `Buy Click`, `Add to Cart`, `Remove from Cart`, `Checkout Click`, `Checkout Abandoned`, `Purchase`, `Book a Shoot`, `Commission Email`; postcards `Postcards Click` and a scroll-depth goal on `/postcards`; her work `Series Click`, `Piece View`, `Piece Action`, `Oracle Draw`, `Blackout Poem`, `Sticker Placed`; contact `Email Click`, `Copy Email`; breakage `404`, `JS Error`, `Asset Failed`, `CSP Violation`, `Checkout Failed`; and `Outbound Link: Click`. The events are already sent from every page (`preview/public/analytics.js`, `cart.js`, `scrapbook.js`, tested in `tests/analytics.spec.mjs`); events for a host with no Plausible site are dropped.
4. An uptime check on `https://<domain>/`.

## 5. Check it live

- `curl -sI` on `http://` and `https://`, bare and `www`: each ends on `https://<domain>/` in one hop.
- `curl -sI https://<domain>/ | grep -i -E 'x-robots|strict'`: no X-Robots-Tag, HSTS present. `curl --tls-max 1.1` fails.
- `/robots.txt`, `/sitemap.xml` and `/.well-known/security.txt` name `<domain>`.
- An old link (`https://ontheshelfstudio.com/store/p/gift-card`) lands on `/shop/gift-card`.
- Google's Rich Results Test on a product page; a real share on one network (opengraph.xyz first).
- A buy button opens Stripe; Plausible's realtime view shows the visit.
- Real iPhone Safari, in dark mode, on cellular, with no sticker sheet on the phone; on an iPad, drag a jewel off the sticker sheet with a finger (a long press drags it, no save-image menu); desktop Safari on the home notebook's second spread (headless WebKit draws a turned page's back mirrored; check it isn't real).
- A few days later: Search Console coverage, and the 404 paths in Plausible (301 any real one hit more than once).

## Done on the preview (2026-12-10)

Metadata, share cards, icons and manifest on every page; sitemap, robots, security.txt (expires 2027-12-10, a test fails a month before); Person and Product JSON-LD; security headers with a strict CSP and Trusted Types; light locked so dark mode looks the same on every engine; old URLs 301 in one hop; Plausible tag with 404 and JS-error events and a privacy line; a skip link; axe clean on every page; tests on desktop Chrome, a Pixel, an iPhone and desktop Safari, plus text-cut-off, 2560px column, JavaScript-off and visual-baseline checks, all in CI's pinned Playwright image; zizmor and Dependabot (with a 7-day cooldown) on the repo.
