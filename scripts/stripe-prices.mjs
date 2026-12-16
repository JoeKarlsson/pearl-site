// Buy now prices come from Stripe, so the site can't show one price while checkout charges another
// (DECISIONS.md, 2026-12-16). Reads every active Payment Link in Pearl's Stripe account and writes each one's price,
// keyed by its URL, to preview/src/data/stripe-prices.json, which src/data/site.ts puts on the products.
// CI runs it before every build; the committed file lets a Mac build without a key until a new link appears.
//   STRIPE_READ_KEY=rk_live_... node scripts/stripe-prices.mjs   (or put the key in preview/.env.cloud)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// "$5", "$12.50", or "from $25" for a price the buyer picks (the gift card)
export function priceLabel(price) {
  const dollars = (cents) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
  if (price.custom_unit_amount) return `from ${dollars(price.custom_unit_amount.minimum ?? 0)}`;
  if (price.unit_amount == null) throw new Error(`price ${price.id} has no amount`);
  return dollars(price.unit_amount);
}

// every Stripe link the shop uses, so a link missing from Stripe stops the build
export function shopLinks(shop) {
  return shop.products.flatMap((p) => [p.checkout, p.digital?.checkout]).filter(Boolean);
}

async function activeLinkPrices(key) {
  const prices = {};
  for (let after; ;) {
    const url = new URL('https://api.stripe.com/v1/payment_links');
    url.searchParams.set('limit', '100');
    url.searchParams.set('active', 'true');
    url.searchParams.append('expand[]', 'data.line_items');
    if (after) url.searchParams.set('starting_after', after);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    const body = await res.json();
    if (!res.ok) throw new Error(`Stripe: ${res.status} ${body.error?.message}`);
    for (const link of body.data) {
      const items = link.line_items.data;
      if (items.length !== 1) throw new Error(`Payment Link ${link.url} sells ${items.length} items; the shop shows one price per link`);
      prices[link.url] = priceLabel(items[0].price);
    }
    if (!body.has_more) return prices;
    after = body.data.at(-1).id;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const key = process.env.STRIPE_READ_KEY;
  if (!key) throw new Error('STRIPE_READ_KEY is not set: a read-only Stripe key (docs/store-and-membership.md)');
  const shop = JSON.parse(readFileSync(new URL('../preview/src/content/shop/shop.json', import.meta.url), 'utf8'));
  const prices = await activeLinkPrices(key);
  const missing = shopLinks(shop).filter((url) => !prices[url]);
  if (missing.length) throw new Error(`not an active Payment Link in Stripe: ${missing.join(', ')}`);
  const used = Object.fromEntries(shopLinks(shop).map((url) => [url, prices[url]]));
  writeFileSync(new URL('../preview/src/data/stripe-prices.json', import.meta.url), `${JSON.stringify(used, null, 2)}\n`);
  console.log(`${Object.keys(used).length} prices from Stripe`);
}
