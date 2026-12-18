// POST /api/checkout: the cart page's "check out". Opens one Stripe checkout for everything in the cart and sends the
// buyer there; on a refused cart or a Stripe error, back to the cart, which says checkout didn't open.
// STRIPE_CHECKOUT_KEY is a Cloudflare secret: a restricted key that can only create Checkout Sessions
// (docs/store-and-membership.md).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { products, stripeLinks } from '../../data/site';
import { cartItems, checkoutForm, readCart, stripeFailureReason } from '../../lib/cart.js';

export const prerender = false;

const items = cartItems(products, stripeLinks);

export const POST: APIRoute = async ({ request }) => {
  // reason says which failure it was, for the cart page's "Checkout Failed" event
  const back = (why: string, reason: string) =>
    Response.redirect(new URL(`/cart?failed=${why}&reason=${encodeURIComponent(reason)}`, request.url), 303);
  let lines;
  try {
    lines = readCart(String((await request.formData()).get('cart') ?? ''), items);
  } catch (err) {
    console.warn('cart refused:', (err as Error).message);
    return back('cart', 'unreadable_cart');
  }
  if (!env.STRIPE_CHECKOUT_KEY) {
    console.error('STRIPE_CHECKOUT_KEY is not set');
    return back('stripe', 'no_key');
  }
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_CHECKOUT_KEY}` },
    body: checkoutForm(lines, items, new URL(request.url).origin),
  });
  const body = (await res.json()) as { url?: string; error?: { message?: string; code?: string; type?: string } };
  if (!res.ok || !body.url) {
    console.error('Stripe refused the checkout:', res.status, body.error?.message);
    return back('stripe', stripeFailureReason(res.status, body.error));
  }
  return Response.redirect(body.url, 303);
};
