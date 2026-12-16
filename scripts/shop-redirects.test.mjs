import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goneProductRedirects } from './shop-redirects.mjs';

test('a deleted product forwards to the shop; current ones and ones already redirected are left alone', () => {
  const lines = goneProductRedirects({
    everSlugs: ['zine', 'old-print', 'renamed', 'zine'],
    currentSlugs: ['zine'],
    redirects: '# moved\n/shop/renamed /shop/new-name 301\n',
  });
  assert.deepEqual(lines, ['/shop/old-print /shop 301', '/shop/old-print/thanks /shop 301', '/shop/old-print/thanks/digital /shop 301']);
});

test('nothing deleted, nothing added', () => {
  assert.deepEqual(goneProductRedirects({ everSlugs: ['a'], currentSlugs: ['a'], redirects: '' }), []);
});
