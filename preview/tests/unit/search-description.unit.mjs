// What the site does with a long paragraph Pearl writes in the editor (fix commit 4b67d07: a product description
// longer than search shows failed the build). The emptied PO box and half-filled shop link are in content.spec.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchDescription } from '../../src/data/site.ts';

test('a description longer than search shows is cut at a word, never mid-word, and fits', () => {
  const short = 'my work focuses on magical thinking.';
  assert.equal(searchDescription(short), short);
  const long = 'a zine of collage and poems, hand bound and printed in saint paul, about the moon and the drinks she mixes under it, with a recipe on every page and a story for each one too';
  const cut = searchDescription(long);
  assert.ok(cut.length <= 160, `${cut.length} characters`);
  assert.ok(cut.endsWith('…'));
  const kept = cut.slice(0, -1);
  assert.ok(long.startsWith(kept) && long[kept.length] === ' ', `cut mid-word: "${kept.slice(-12)}"`);
});
