// A series, product or page Pearl adds in the editor gets a share card in the build, instead of the build stopping
// for want of one (fix commit 4241356), and the home card says her greeting from Site details (2ceb1d4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardList } from '../../../scripts/og-card-list.mjs';
import { site, series, products, bibliography, notFound } from '../../src/data/site.ts';

const content = { site, series, products, bibliography, notFound, notebook: [] };

test('a series, product or page she adds gets its own card', () => {
  const added = cardList({
    ...content,
    series: [...series, { slug: 'new-series', title: 'new series', cover: '/kit/new.webp' }],
    products: [...products, { slug: 'new-thing', title: 'new thing', image: '/kit/thing.webp' }],
    notebook: [{ slug: 'new-page', title: 'new page', sections: [{ picture: '/kit/page.webp' }] }],
  });
  const byName = new Map(added.map(([name, ...rest]) => [name, rest]));
  assert.deepEqual(byName.get('work-new-series')?.slice(0, 2), ['new series', '/kit/new.webp']);
  assert.deepEqual(byName.get('shop-new-thing')?.slice(0, 2), ['new thing', '/kit/thing.webp']);
  assert.deepEqual(byName.get('new-page')?.slice(0, 2), ['new page', '/kit/page.webp']);
  assert.equal(new Set(added.map(([name]) => name)).size, added.length, 'two cards share a file name');
});

test('the home card says her greeting from Site details', () => {
  const [, title] = cardList({ ...content, site: { ...site, greeting: 'hello from pearl' } }).find(([name]) => name === 'home');
  assert.equal(title, 'hello from pearl');
});

test('the build draws the cards that are missing before it builds the pages', () => {
  const { build } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts;
  assert.match(build, /node \.\.\/scripts\/og-cards\.mjs --missing && .*astro build/);
});
