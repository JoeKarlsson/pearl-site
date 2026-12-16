import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceLabel, shopLinks } from './stripe-prices.mjs';

test('a price reads as the shop shows it', () => {
  assert.equal(priceLabel({ unit_amount: 500 }), '$5');
  assert.equal(priceLabel({ unit_amount: 1250 }), '$12.50');
  assert.equal(priceLabel({ custom_unit_amount: { minimum: 2500 }, unit_amount: null }), 'from $25');
  assert.throws(() => priceLabel({ id: 'price_x', unit_amount: null }));
});

test('the shop uses each product link and its digital link', () => {
  const shop = { products: [{ checkout: 'a' }, { checkout: 'b', digital: { checkout: 'c' } }, { action: 'book' }] };
  assert.deepEqual(shopLinks(shop), ['a', 'b', 'c']);
});
