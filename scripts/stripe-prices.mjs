// Buy now prices come from Stripe, so the site can't show one price while checkout charges another
// (DECISIONS.md, 2026-12-16). Reads every Payment Link in Pearl's Stripe account and writes, keyed by its URL, what
// the site needs from it to preview/src/data/stripe-prices.json: the price as the shop shows it (src/data/site.ts),
// and for the cart (src/lib/cart.js) its price id, its amount, its shipping rates and how many questions it asks.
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

// every Stripe link the shop uses; a product still for sale (not sold out or hidden) needs its links active
export function shopLinks(shop) {
  return shop.products.flatMap((p) => [p.checkout, p.digital?.checkout].filter(Boolean).map((url) => ({ url, forSale: !p.soldOut && !p.hidden })));
}

// what stops the build: a link Stripe doesn't have, or a switched-off link on something still for sale
export function linkProblems(links, prices) {
  return links.flatMap(({ url, forSale }) =>
    !prices[url] ? [`not a Payment Link in Stripe: ${url}`]
    : prices[url].items.length !== 1 ? [`sells ${prices[url].items.length} items; the shop shows one price per link: ${url}`]
    : forSale && !prices[url].active ? [`switched off in Stripe but still for sale: ${url}`] : []);
}

// a fixed price has cents; a price the buyer picks (the gift card) has none and can't go in the cart
export function linkFacts({ items: [{ price }], fields, shipping }) {
  return { label: priceLabel(price), price: price.id, cents: price.custom_unit_amount ? null : price.unit_amount, fields, shipping };
}

async function linkPrices(key) {
  const prices = {};
  for (let after; ;) {
    const url = new URL('https://api.stripe.com/v1/payment_links');
    url.searchParams.set('limit', '100');
    url.searchParams.append('expand[]', 'data.line_items');
    if (after) url.searchParams.set('starting_after', after);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
    const body = await res.json();
    if (!res.ok) throw new Error(`Stripe: ${res.status} ${body.error?.message}`);
    for (const link of body.data) {
      prices[link.url] = { items: link.line_items.data, active: link.active, fields: link.custom_fields.length, shipping: link.shipping_options.map((o) => o.shipping_rate) };
    }
    if (!body.has_more) return prices;
    after = body.data.at(-1).id;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const key = process.env.STRIPE_READ_KEY;
  if (!key) throw new Error('STRIPE_READ_KEY is not set: a read-only Stripe key (docs/store-and-membership.md)');
  const shop = JSON.parse(readFileSync(new URL('../preview/src/content/shop/shop.json', import.meta.url), 'utf8'));
  const prices = await linkPrices(key);
  const links = shopLinks(shop);
  const problems = linkProblems(links, prices);
  if (problems.length) throw new Error(problems.join('\n'));
  const used = Object.fromEntries(links.map(({ url }) => [url, linkFacts(prices[url])]));
  writeFileSync(new URL('../preview/src/data/stripe-prices.json', import.meta.url), `${JSON.stringify(used, null, 2)}\n`);
  console.log(`${Object.keys(used).length} prices from Stripe`);
}
