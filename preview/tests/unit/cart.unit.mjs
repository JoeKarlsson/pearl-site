// The cart's rules (src/lib/cart.js): what it can hold, what the checkout route accepts from a browser, and the
// Stripe checkout it asks for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartItems, checkoutForm, openStripeCheckout, readCart, stripeFailureReason } from '../../src/lib/cart.js';

const links = {
  zine: { price: 'price_zine', cents: 500, fields: 0, shipping: ['shr_mail', 'shr_pickup'] },
  pdf: { price: 'price_pdf', cents: 500, fields: 0, shipping: [] },
  pet: { price: 'price_pet', cents: 2000, fields: 1, shipping: [] },
  gift: { price: 'price_gift', cents: null, fields: 1, shipping: [] },
  gone: { price: 'price_gone', cents: 500, fields: 0, shipping: [] },
};
const products = [
  { title: 'zine', action: 'buy', checkout: 'zine', thanks: 'posted soon', digital: { checkout: 'pdf', thanks: 'emailed soon' } },
  { title: 'pet', action: 'buy', checkout: 'pet' },
  { title: 'gift', action: 'buy', checkout: 'gift' },
  { title: 'gone', action: 'buy', checkout: 'gone', soldOut: true },
  { title: 'shoot', action: 'book' },
];
const items = cartItems(products, links);

test('the cart holds fixed-price links that ask nothing, while they are for sale', () => {
  assert.deepEqual(Object.keys(items), ['zine', 'pdf']);
  assert.equal(items.zine.format, 'printed');
  assert.equal(items.pdf.format, 'digital');
  assert.equal(items.pdf.thanks, 'emailed soon');
});

test('the checkout route refuses anything but links the cart holds, each once, 1 to 10 of them', () => {
  assert.deepEqual(readCart('[{"link":"zine","qty":2,"price":1}]', items), [{ link: 'zine', qty: 2 }]);
  for (const bad of ['nope', '[]', '{}', '[{"link":"pet","qty":1}]', '[{"link":"zine","qty":0}]', '[{"link":"zine","qty":11}]',
    '[{"link":"zine","qty":1.5}]', '[{"link":"zine","qty":1},{"link":"zine","qty":1}]', '[{"link":"__proto__","qty":1}]', '[null]']) {
    assert.throws(() => readCart(bad, items), undefined, bad);
  }
});

test('one checkout for the whole cart, shipping asked only when something printed is in it', () => {
  const both = checkoutForm([{ link: 'zine', qty: 2 }, { link: 'pdf', qty: 1 }], items, 'https://shop.test');
  assert.equal(both.get('line_items[0][price]'), 'price_zine');
  assert.equal(both.get('line_items[0][quantity]'), '2');
  assert.equal(both.get('line_items[1][price]'), 'price_pdf');
  assert.equal(both.get('automatic_tax[enabled]'), 'true');
  assert.equal(both.get('allow_promotion_codes'), 'true');
  assert.equal(both.get('success_url'), 'https://shop.test/cart/thanks?paid={CHECKOUT_SESSION_ID}');
  assert.equal(both.get('cancel_url'), 'https://shop.test/cart?returned');
  assert.equal(both.get('shipping_address_collection[allowed_countries][0]'), 'US');
  assert.deepEqual([both.get('shipping_options[0][shipping_rate]'), both.get('shipping_options[1][shipping_rate]')], ['shr_mail', 'shr_pickup']);
  const digital = checkoutForm([{ link: 'pdf', qty: 1 }], items, 'https://shop.test');
  assert.equal(digital.has('shipping_address_collection[allowed_countries][0]'), false);
  assert.equal(digital.has('shipping_options[0][shipping_rate]'), false);
});

test("a Stripe refusal is reported by its code or type, never its message", () => {
  assert.equal(stripeFailureReason(400, { type: 'invalid_request_error', code: 'resource_missing', message: 'No such price: price_x' }), 'resource_missing');
  assert.equal(stripeFailureReason(401, { type: 'invalid_request_error', message: 'Invalid API Key provided: rk_live_****' }), 'invalid_request_error');
  assert.equal(stripeFailureReason(502, undefined), 'http_502');
  assert.equal(stripeFailureReason(400, { code: 'Email jane@example.com is invalid' }), 'http_400');
});

test('a checkout Stripe can\'t open comes back as a reason, never a throw', async () => {
  const reply = (status, text) => async () => new Response(text, { status });
  assert.deepEqual(await openStripeCheckout(async () => { throw new TypeError('fetch failed'); }, 'rk', 'x'), { reason: 'stripe_unreachable' });
  assert.deepEqual(await openStripeCheckout(reply(502, '<html>Bad gateway</html>'), 'rk', 'x'), { reason: 'stripe_bad_reply' });
  assert.deepEqual(await openStripeCheckout(reply(400, '{"error":{"type":"invalid_request_error","code":"resource_missing"}}'), 'rk', 'x'), { reason: 'resource_missing' });
  assert.deepEqual(await openStripeCheckout(reply(200, '{"url":"https://checkout.stripe.com/c/pay/cs_1"}'), 'rk', 'x'), { url: 'https://checkout.stripe.com/c/pay/cs_1' });
});
