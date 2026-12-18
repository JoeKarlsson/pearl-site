// The cart (Joe, 2026-12-16, DECISIONS.md): the zines and the sweater kit check out together in one Stripe checkout.
// Shared by the pages (what the cart can hold) and the checkout route (src/pages/api/checkout.ts), which trusts
// nothing the buyer's browser sends but a link from this list and a quantity.

const MAX_LINES = 20;
// the cart page's + stops here too (src/scripts/cart.js)
const MAX_QTY = 10;

// a link the cart can hold has a fixed price and asks the buyer nothing: the pet portrait asks the pet's name, and
// the gift card who it's for and how much, so they keep their own buy now
export const cartable = (link) => !!link && link.cents != null && !link.fields;

// what the cart can hold, keyed by Stripe link: each product's link and a zine's digital link while it isn't sold
// out (a hidden product's page still sells it), with what the cart page shows (title, printed or digital, price,
// photo) and her thank-you note for after paying
export function cartItems(products, links) {
  const items = {};
  for (const p of products) {
    if (p.action !== 'buy' || p.soldOut) continue;
    const both = !!p.digital?.checkout;
    for (const [url, format, thanks] of [[p.checkout, both ? 'printed' : '', p.thanks], [p.digital?.checkout, 'digital', p.digital?.thanks]]) {
      if (!url || !cartable(links[url])) continue;
      const { price, cents, shipping } = links[url];
      items[url] = { title: p.title, format, cents, image: p.image ?? null, thanks: thanks ?? null, price, shipping };
    }
  }
  return items;
}

// the cart a buyer sends, as JSON: [{ link, qty }], each link once and one the cart can hold; anything else is refused
export function readCart(json, items) {
  let lines;
  try { lines = JSON.parse(json); } catch { throw new Error('the cart is not JSON'); }
  if (!Array.isArray(lines) || !lines.length || lines.length > MAX_LINES) throw new Error(`a cart holds 1 to ${MAX_LINES} things`);
  const seen = new Set();
  for (const line of lines) {
    if (!line || typeof line.link !== 'string' || !Object.hasOwn(items, line.link)) throw new Error(`not something the cart holds: ${line?.link}`);
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > MAX_QTY) throw new Error(`1 to ${MAX_QTY} of a thing: ${line.qty}`);
    if (seen.has(line.link)) throw new Error(`twice in the cart: ${line.link}`);
    seen.add(line.link);
  }
  return lines.map(({ link, qty }) => ({ link, qty }));
}

// Stripe's form for one checkout of the whole cart, set up like her Payment Links: tax, discount codes, and when
// anything printed is in it a US address and her shipping rates, once for the order
export function checkoutForm(lines, items, origin) {
  const form = new URLSearchParams({
    mode: 'payment',
    'automatic_tax[enabled]': 'true',
    allow_promotion_codes: 'true',
    success_url: `${origin}/cart/thanks?paid={CHECKOUT_SESSION_ID}`,
    // ?returned: back from Stripe without paying, counted as an abandoned checkout (cart.js)
    cancel_url: `${origin}/cart?returned`,
  });
  lines.forEach(({ link, qty }, i) => {
    form.set(`line_items[${i}][price]`, items[link].price);
    form.set(`line_items[${i}][quantity]`, String(qty));
  });
  const rates = [...new Set(lines.flatMap(({ link }) => items[link].shipping))];
  if (rates.length) {
    form.set('shipping_address_collection[allowed_countries][0]', 'US');
    rates.forEach((rate, i) => form.set(`shipping_options[${i}][shipping_rate]`, rate));
  }
  return form;
}

// What went wrong for the "Checkout Failed" event: Stripe's error code (e.g. "resource_missing"), else its error type,
// else the HTTP status. Only Stripe's fixed identifiers, never its message, which can quote the buyer's input.
export function stripeFailureReason(status, error) {
  const id = error?.code ?? error?.type;
  return typeof id === 'string' && /^[a-z0-9_]{1,64}$/.test(id) ? id : `http_${status}`;
}

// Asks Stripe for one checkout session. Returns { url } to send the buyer to, or { reason } it didn't open, for the
// cart's "Checkout Failed" event: a network failure and a reply that isn't JSON come back as reasons too, not throws.
/** @returns {Promise<{ url: string } | { reason: string }>} */
export async function openStripeCheckout(fetchStripe, key, form) {
  let res;
  try {
    res = await fetchStripe('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
  } catch (err) {
    console.error('Stripe unreachable:', err?.message);
    return { reason: 'stripe_unreachable' };
  }
  let body;
  try {
    body = await res.json();
  } catch {
    console.error('Stripe sent a reply that is not JSON:', res.status);
    return { reason: 'stripe_bad_reply' };
  }
  if (!res.ok || !body?.url) {
    console.error('Stripe refused the checkout:', res.status, body?.error?.message);
    return { reason: stripeFailureReason(res.status, body?.error) };
  }
  return { url: body.url };
}
