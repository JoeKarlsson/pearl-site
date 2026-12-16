import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkFacts, linkProblems, priceLabel, shopLinks } from './stripe-prices.mjs';

test('a price reads as the shop shows it', () => {
  assert.equal(priceLabel({ unit_amount: 500 }), '$5');
  assert.equal(priceLabel({ unit_amount: 1250 }), '$12.50');
  assert.equal(priceLabel({ custom_unit_amount: { minimum: 2500 }, unit_amount: null }), 'from $25');
  assert.throws(() => priceLabel({ id: 'price_x', unit_amount: null }));
});

test('the shop uses each product link and its digital link', () => {
  const shop = { products: [{ checkout: 'a' }, { checkout: 'b', digital: { checkout: 'c' } }, { action: 'book' }] };
  assert.deepEqual(shopLinks(shop).map((l) => l.url), ['a', 'b', 'c']);
});

test('a switched-off link stops the build only while its product is for sale', () => {
  const shop = { products: [{ checkout: 'on' }, { checkout: 'off', soldOut: true }, { checkout: 'gone' }, { checkout: 'off2' }] };
  const one = [{ price: { unit_amount: 500 } }];
  const prices = { on: { items: one, active: true }, off: { items: one, active: false }, off2: { items: one, active: false } };
  assert.deepEqual(linkProblems(shopLinks(shop), prices), ['not a Payment Link in Stripe: gone', 'switched off in Stripe but still for sale: off2']);
  assert.match(linkProblems([{ url: 'two', forSale: true }], { two: { items: [...one, ...one], active: true } })[0], /sells 2 items/);
});

test('a link keeps what the cart needs: its price id and amount, its questions and its shipping rates', () => {
  assert.deepEqual(linkFacts({ items: [{ price: { id: 'price_z', unit_amount: 1000 } }], fields: 0, shipping: ['shr_a'] }),
    { label: '$10', price: 'price_z', cents: 1000, fields: 0, shipping: ['shr_a'] });
  assert.equal(linkFacts({ items: [{ price: { id: 'price_g', unit_amount: null, custom_unit_amount: { minimum: 2500 } } }], fields: 1, shipping: [] }).cents, null);
});
