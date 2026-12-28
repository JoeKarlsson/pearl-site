// The home notebook's page layouts and the shop row, whatever Pearl picks in the editor (Joe, DECISIONS.md 2026-12-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { besidePictures, notebookExtras, notebookLayout, notebookProduct, products, series, shelfProducts } from '../../src/data/site.ts';

const bySlug = (slug) => series.find((s) => s.slug === slug);

test('a series with no layout, or an unknown one, gets prints', () => {
  assert.equal(notebookLayout({ ...bySlug('collages'), notebook: undefined }), 'prints');
  assert.equal(notebookLayout({ ...bySlug('collages'), notebook: { layout: 'gone' } }), 'prints');
});

test('open sketchbooks needs two scans of an open book: ordinary wide photos would run off the page', () => {
  const open = { notebook: { layout: 'spreads' } };
  assert.equal(notebookLayout({ ...bySlug('sketchbook'), ...open }), 'spreads');
  assert.equal(notebookLayout({ ...bySlug('film-photos'), ...open }), 'prints');
});

test('the left-hand page shows her picks, else the first two that are not the cover', () => {
  const s = bySlug('collages');
  assert.deepEqual(besidePictures({ ...s, notebook: { beside: ['/kit/collages-5.jpg', null] } }), ['/kit/collages-5.jpg']);
  const usual = besidePictures({ ...s, notebook: { beside: [] } });
  assert.equal(usual.length, 2);
  assert.ok(!usual.includes(s.cover));
});

test('the shop row leads with a shoot and never repeats the notebook’s shop page, or shows what is hidden or sold out', () => {
  const row = shelfProducts(products);
  if (products.some((p) => p.action === 'book' && !p.hidden && !p.soldOut && p.image)) assert.equal(row[0].action, 'book');
  const page = [notebookProduct(), ...notebookExtras()].map((p) => p?.slug);
  assert.deepEqual(row.filter((p) => page.includes(p.slug)), []);
  // nothing in the shop but what the notebook shows: the row repeats it instead of standing empty
  assert.ok(shelfProducts(products.filter((p) => page.includes(p.slug))).length > 0);
  assert.deepEqual(shelfProducts(products.map((p) => ({ ...p, hidden: true }))), []);
});
