# Store and membership

Researched 2026-12-09. Pearl ships physical items herself, sells digital downloads and commissions, and books shoots. The budget is close to $0 a month.

**Decided 2026-12-10 (Joe): Stripe, with one Stripe Payment Link per product behind its "buy now" button.** The Ko-fi research below is kept for the record.

## How the Payment Links are set up (2026-12-16)

Each "buy now" product has its own product and Payment Link in Pearl's Stripe account (tagged `metadata.slug` with the shop slug), pasted into the CMS as the product's "Stripe Payment Link". A Stripe sandbox in her account holds the same five links for testing.

- **Zines:** quantity 1 to 10, a US address, and a choice of "US shipping" ($5 flat) or "Local pickup in Saint Paul" (free).
- **Sweater kit:** no file is sent; the confirmation says she'll email it within a day, and Stripe emails her about each sale.
- **Custom pet portrait:** asks for the pet's name; the confirmation asks the buyer to email her a photo, as her description says.
- **Gift card:** the buyer picks the amount, $25 or more, and can say who it's for; she emails the code. To make one: Product catalog → Coupons → New, "Fixed amount discount" of the amount paid, "Once"; then add a promotion code (e.g. `GIFT-ANNA25`) limited to 1 redemption. Every other link has "Add promotion code" at checkout (Stripe allows none on the gift card's own pay-what-you-want price). A code is spent in one order; any leftover is lost, so she can say so when she sends it.
- **Tax:** Stripe Tax is on for every link (prices are before tax, each product has a tax code). It collects nothing until she adds her Minnesota registration in Stripe.

**Account settings (dashboard only; Stripe's API can't change them on her own account):** public name "Pearl Monroe", support email hellopearlmonroe@gmail.com, support address her PO box, statement descriptor PEARL MONROE. Branding: the site's oyster icon (`preview/public/icon-512.png`), brand color red `#ff0b0b`, accent ink `#141210`. Receipt emails are on for payments and refunds.

After paying, the buyer gets an email receipt from Stripe and, once the redirects are switched on, lands on the product's thank-you page on her site (`/shop/<slug>/thanks`), which shows her "After they pay" note from the CMS.

**Prices come from Stripe (2026-12-16).** A "buy now" price isn't typed in the CMS: `scripts/stripe-prices.mjs` reads each Payment Link's price from Stripe into `preview/src/data/stripe-prices.json`, and the site shows that. CI reads them fresh on every push (GitHub secret `STRIPE_READ_KEY`, a restricted key with Payment Links: Read). A switched-off link is fine on a sold-out or hidden product; the committed copy is for builds on a Mac and pull requests. A link Stripe doesn't have, or one switched off on a product still for sale, stops the deploy. Stripe can't change an existing link's price, so a new price is a new link: she makes it in Stripe and pastes it into the CMS, and the next deploy shows its price. To refresh the file on a Mac, put `STRIPE_READ_KEY=...` in `preview/.env.cloud` and run `node --env-file=preview/.env.cloud scripts/stripe-prices.mjs`.

**Digital zines.** Each zine has a "Digital copy" in the CMS: its own Payment Link (same price as printed, no shipping, taxed as a digital book), a "what you get" line and its thank-you note at `/shop/<slug>/thanks/digital`. She emails the PDF.

**Shoots and the custom commission** are in Stripe's product catalog too (photo, description, price when it's a number), with no Payment Link: she picks them when she sends an invoice. Invoice defaults: a thank-you memo with her email, due in 7 days, a reminder 7 days after it's overdue. Payouts are automatic, daily.

A new product: she makes its Payment Link in the Stripe dashboard (Product catalog → Create payment link) and pastes it into the CMS.

**The cart (2026-12-16).** A link with a fixed price that asks the buyer nothing (the zines, printed and digital, and the sweater kit) gets an "add to cart" button instead of "buy now"; the pet portrait (asks the pet's name) and the gift card (buyer picks the amount) keep their own buy now. Nothing to set in the CMS: `scripts/stripe-prices.mjs` records each link's price id, amount, shipping rates and questions, and `preview/src/lib/cart.js` decides from those. The cart is kept in the buyer's browser; the menu shows "cart (n)" only once something is in it. `/cart` lists it, and "check out" posts it to `/api/checkout` (`preview/src/pages/api/checkout.ts`), which checks every line against what the cart can hold and opens one Stripe Checkout Session: the same prices, tax and discount codes as her links, and when anything printed is in it a US address and the zines' shipping rates, charged once. Stripe sends the buyer to `/cart/thanks`, which lists the order with each product's "After they pay" note and empties the cart. Orders show in Stripe under Payments like any other.

The route needs the Cloudflare secret `STRIPE_CHECKOUT_KEY`, a restricted key with Checkout Sessions: Write and nothing else, set once with `pbpaste | npx cf workers secrets update STRIPE_CHECKOUT_KEY --worker pearl-preview --type secret_text` (it stays across deploys; set it again on her own Worker at launch). Without it, "check out" brings the buyer back to the cart saying checkout didn't open, and the Worker logs `STRIPE_CHECKOUT_KEY is not set`. The add buttons are still the Payment Links underneath, so with JavaScript off a click buys that one thing.

**Recovering abandoned carts (2026-12-16, waiting on Pearl).** Joe said yes to Stripe's recovery emails. Stripe doesn't send them: the cart's checkout asks for promotional consent (`consent_collection[promotions]=auto`) and turns on `after_expiration[recovery][enabled]`, then a webhook for `checkout.session.expired` emails the session's recovery link to buyers who opted in. Pearl must first accept the promotional-email terms at dashboard.stripe.com/settings/checkout: without that, Stripe refuses every checkout with those settings (400, "To set `consent_collection.promotions`, please visit ... to agree to the Terms of Service"), which broke the cart on the preview for about 20 minutes and was reverted. Re-apply commit 89d4e2e after she accepts, open a checkout on the preview to confirm, then build the webhook with a sender in her own name. Payment Links aren't covered; consent is US-only.

## Earlier recommendation: Ko-fi as the one money hub

One account covers everything she sells:

- **Shop:** physical items (she sets shipping), plus digital downloads delivered automatically.
- **Commissions:** pet portraits, illustrations, clothing; also shoot deposits.
- **Memberships:** a Patreon-style monthly tier, if she wants one.
- **Tips.**

The site's product blocks link each "Buy" to the Ko-fi item. Fee: 5% on the free plan (0% on one-time tips once Standard mode is off), 0% on Gold ($12/mo). Gold pays for itself past about $240/mo in sales.

## How Ko-fi plugs into the site

Confirmed on Ko-fi's help center in a browser, 2026-12-09:

- **Fees:** Ko-fi Free charges 0% on one-time tips and a flat 5% on shop, commissions, memberships and monthly tips. **New creators start in "Standard" mode ("Get all of Ko-fi"), which also takes 5% of one-time tips**; switch it off under Settings > Payment. PayPal or Stripe fees come on top ("usually around 3% + $0.30"), and money goes straight to her own PayPal or Stripe account.
- **Gold:** $12/month for new users, monthly only. If "Get all of Ko-fi" is on when she subscribes, she has to opt out separately to remove the service fee. Memberships taken through Stripe before Gold keep the 5% fee.
- **Shop items:** digital or physical. Each item gets up to 20 preview images, up to 15 variants with their own prices, optional pay-what-you-want, a quantity limit (shows "sold out" at zero), a buyer message, a sales-tax exemption toggle and scheduled publishing. Digital buyers get instant access to the files.
- **Shipping:** two prices per physical item, one for a solo purchase and one for when it ships with other items. A basket's shipping is the highest solo price plus the "with others" price of each other item. She sets destinations by country or continent, or worldwide.
- **On her site:** each product's Buy button links to the item on Ko-fi, and checkout happens there. Her shop also lives at ko-fi.com/<page>/shop. Ko-fi documents a tip widget (floating button or tip panel) and buttons, but no embeddable shop checkout.
- **Webhook:** Ko-fi sends an HTTP POST to a URL she sets for every payment, shop orders included, with test payments available. Zapier is an alternative.

## What she keeps per sale

Card processing is assumed at 2.9% + 30¢ (US Stripe). Shipping is not included.

| Sale | Ko-fi free | Ko-fi Gold | Patreon (as a $ membership) | Etsy |
|---|---|---|---|---|
| $5 zine | $4.30 | $4.55 | $4.05 | $4.07 |
| $25 print | $22.73 | $23.98 | $21.48 | $22.18 |
| $200 shoot | $183.90 | $193.90 | $173.90 | $180.55 |

Etsy is shown with the 20¢ listing, 6.5% transaction and 3% + 25¢ processing fees, and without Offsite Ads (15%, opt-out under $10k/yr).

## Patreon: alongside, not instead

- New creators (since Aug 4, 2025) pay a **10% platform fee** plus processing.
- **Apple takes 30%** on iOS in-app memberships. Patreon can raise the iOS price so she nets the same, but fans pay more.
- **Physical merch rewards are being phased out** (from Feb 2026), so it can't sell her zines.
- Fits ongoing patrons, not one-off buyers. Ko-fi memberships do the same job at 5% or 0%.
- Worth adding only if her audience already lives on Patreon.

## Paying on the site itself (checked 2026-12-10)

Instead of Ko-fi, Buy can go straight to a checkout. What she pays per sale, card fee included:

| Option | Monthly | $5 zine | $25 print | $200 shoot | Notes |
|---|---|---|---|---|---|
| Ko-fi free (for comparison) | $0 | $0.70 | $2.28 | $16.10 | Delivers downloads, has memberships |
| **Stripe Payment Links** | $0 | $0.45 | $1.03 | $6.10 | Collects address, shipping rates, quantity, sell-out limit; optional Stripe Tax +0.5%. No file delivery |
| Stripe cart via a small Cloudflare Worker | $0 | $0.45 | $1.03 | $6.10 | Multi-item orders; 1-2 days of work |
| Square Free | $0 | $0.47 | $1.13 | $6.90 | Own storefront, not her pages; digital sent by hand; Square Appointments Free takes deposits |
| Venmo business | $0 | $0.20 | $0.58 | $3.90 | App to app, everything manual |
| Payhip Free | $0 | $0.70 | $2.28 | $16.10 | Delivers downloads |
| Ecwid Starter | $5 | $0.45+ | $1.03+ | n/a | 10 products, no digital on Starter |

- **Stripe Payment Links**: she makes each product's link in the Stripe dashboard or app and pastes it into the CMS. For the PDF, the link redirects to `/download?session={CHECKOUT_SESSION_ID}`, where a small Worker checks the payment and serves the file from R2. No gift-card feature; a pay-what-you-want link plus a code she sends by hand works.
- **Shoot deposits**: Cal.com Free collects a Stripe payment at booking, on the same Stripe account. Calendly needs a $10/seat/mo plan for payments.
- **PayPal**: about 3.49% + a fixed fee (not verified, PayPal blocked fetches). Buyer protection excludes services and intangibles, a weak spot for shoots and the PDF.
- Not verified: whether Cal.com takes a cut of paid bookings; Square gift card costs.

Sources: stripe.com/pricing, docs.stripe.com/payment-links/customize, docs.stripe.com/payment-links/post-payment, stripe.com/tax/pricing, developers.cloudflare.com/workers/platform/pricing, squareup.com/us/en/online-store/plans, venmo.com/resources/our-fees, payhip.com/pricing, ecwid.com/pricing, bigcartel.com/pricing, cal.com/pricing, cal.com/help/bookings/paid-bookings, calendly.com/pricing.

## Other options

| Option | Cost | Use for |
|---|---|---|
| Stripe Payment Links | 2.9% + 30¢, $0/mo | See above: the cheapest checkout on her own site |
| Fourthwall | Free, 0% on physical | Print-on-demand photo prints, if she ever stops shipping herself |
| Payhip | Free, 5% | Digital-only alternative |
| Venmo or PayPal link | Free between friends; goods and services fees apply to sales | Quick deposits; no record of what was bought |
| Shopify | Starter ($5) closed to new stores; Basic ~$29/mo | Only if she needs fine-art print-on-demand (Prodigi, WhiteWall) |

Ruled out:

- Lemon Squeezy: closing March 31, 2027, with no new sign-ups.
- Snipcart: $20/mo minimum.
- Gumroad: 10% + 50¢, with a $100 minimum payout.
- Big Cartel: free plan is 5 products and no digital; Platinum $15/mo.

## Shoots and booking

A "book a shoot" block: what each shoot is, its price, and a contact form or email link. The deposit goes through a Ko-fi commission or a payment link. No scheduler until she asks for one.

## Sales tax

Small sellers usually owe sales tax only in their home state (Minnesota) until they pass another state's threshold. This is general knowledge, not tax advice; check with Minnesota Revenue.

## Sources

[Ko-fi shipping help](https://help.ko-fi.com/hc/en-us/articles/6900606165777-How-do-I-calculate-shipping) · [CartMango: Ko-fi fees 2026](https://cartmango.com/ko-fi-fees/) · [Gemlist: Ko-fi fees](https://www.gemlist.io/blog/how-much-does-kofi-take) · [Ko-fi webhook](https://help.ko-fi.com/hc/en-us/articles/360004162298-Does-Ko-fi-have-an-API-or-webhook) · 
[Ko-fi fees](https://help.ko-fi.com/hc/en-us/articles/360002506494-Does-Ko-fi-take-a-fee) · [Ko-fi Gold](https://help.ko-fi.com/hc/en-us/articles/360005506873) · [Ko-fi Shop](https://help.ko-fi.com/hc/en-us/articles/360009712917) · [Patreon fee change](https://support.patreon.com/hc/en-us/articles/36426991446797) · [Patreon iOS](https://support.patreon.com/hc/en-us/articles/27991664769677) · [Patreon Refresh 2026](https://www.patreon.com/posts/patreon-refresh-148231226) · [TechCrunch on Apple and Patreon](https://techcrunch.com/2026/01/28/apple-tells-patreon-to-move-creators-to-in-app-purchase-for-subscriptions-by-november/) · [Stripe Payment Links](https://docs.stripe.com/payments/no-code/collect-addresses) · [Fourthwall fees](https://help.fourthwall.com/frequently-asked-questions/payments-and-pricing/transaction-fees) · [Etsy fees](https://printful.com/blog/how-much-does-etsy-take-per-sale) · [Shopify Starter](https://help.shopify.com/en/manual/intro-to-shopify/pricing-plans/plans-features/shopify-starter-plan) · [Lemon Squeezy update](https://www.lemonsqueezy.com/blog/2026-update) · [Big Cartel pricing](https://www.bigcartel.com/product/pricing)
