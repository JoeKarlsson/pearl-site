// Social share cards (1200x630) for every page of the scrapbook direction (B), built from Pearl's
// own work and the kit cut from her sheets. Writes preview/public/og/<page>.jpg; the B layout
// points og:image at the file named after the page's path (see ogName in components/Layout.astro).
// Run after adding a page, or to redraw every card: node scripts/og-cards.mjs. The build runs it with --missing,
// which draws only the cards not there yet, so a series or product Pearl adds in the editor gets its card.
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { site, series, products, bibliography, notFound } from '../preview/src/data/site.ts';

const pub = new URL('../preview/public/', import.meta.url);
// her notebook pages (src/data/pages.ts reads the same folder); one whose share picture she picked needs no card
const pagesDir = new URL('../preview/src/content/pages/', import.meta.url);
const notebook = readdirSync(pagesDir)
  .filter((f) => f.endsWith('.json') && !['bibliography.json', 'not-found.json'].includes(f))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(new URL(f, pagesDir), 'utf8')) }))
  .filter((p) => !p.seo?.image);
// the first picture on the page, for the card of a page she added
const firstPicture = (p) => p.sections?.find((s) => s.picture)?.picture ?? site.portrait;
// the pages Joe drew cards for: their own picture and shape
const drawn = {
  about: [site.selfPortrait, 'blob-07'],
  postcards: ['/kit/ref/postcard-back-1.webp', null],
  contact: [site.selfPortrait, 'blob-37'],
  privacy: ['/kit/ref/postcard-back-1.webp', null],
};
const out = new URL('og/', pub);
mkdirSync(out, { recursive: true });

// [file name, title on the slip, picture, blob shape]; the file name is the page path with / as -
const shapes = ['blob-35', 'blob-07', 'blob-28', 'blob-25', 'blob-16', 'blob-37'];
const cards = [
  ['home', site.greeting, site.portrait, 'blob-35'],
  // the first series, not one by name: she can delete any of them in the editor
  ['work', 'my work', series[0].cover, 'blob-28'],
  ...series.map((s, i) => [`work-${s.slug}`, s.title, s.cover, shapes[i % shapes.length]]),
  ['work-everything', 'everything', series.at(-1).cover, 'blob-16'],
  ['shop', 'shop', products[0].image, 'blob-25'],
  ...products.map((p, i) => [`shop-${p.slug}`, p.title, p.image ?? site.portrait, shapes[(i + 2) % shapes.length]]),
  ['bibliography', bibliography.title, site.selfPortrait, 'blob-16'],
  // the 404 is a note in her typewriter (Joe: a share card for it too, 2026-12-11)
  ['404', notFound.title, '/kit/ref/typewriter.webp', null],
  ...notebook.map((p, i) => [p.slug, p.title, ...(drawn[p.slug] ?? [firstPicture(p), shapes[(i + 4) % shapes.length]])]),
];

const page = (title, img, shape) => `<!doctype html><html><head><base href="${pub.href}"><style>
@font-face { font-family: Stamp; src: url(fonts/PearlStamp.woff2); }
@font-face { font-family: Type; src: url(fonts/PearlTypewriter.woff2); }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #ff0b0b; }
.k { position: absolute; }
.slip { left: 70px; top: 150px; width: 520px; background: #fbf8f2; padding: 44px 44px 40px; rotate: -2deg; }
.slip h1 { font: 400 ${title.length > 26 ? 54 : 74}px/1.02 Stamp, Type; margin: 0 0 22px; color: #141210; }
.slip p { font: 22px Type; margin: 0; color: #141210; letter-spacing: .04em; }
.tape { left: 250px; top: 120px; width: 200px; rotate: -5deg; z-index: 2; }
.art { left: 640px; top: 50px; width: 440px; height: 530px; object-fit: cover; rotate: 4deg;
  ${shape ? `-webkit-mask: url(kit/ref/${shape}.webp) center / 100% 100% no-repeat; mask: url(kit/ref/${shape}.webp) center / 100% 100% no-repeat;` : 'object-fit: contain;'} }
</style></head><body>
<img class="k" src="kit/ref/blob-10.webp" style="left:1010px;top:380px;width:200px;rotate:20deg">
<img class="k" src="kit/ref/blob-26.webp" style="left:560px;top:420px;width:150px;rotate:-14deg">
<img class="k art" src="${img.replace(/^\//, '')}">
<div class="k slip"><h1>${title}</h1><p>pearl monroe</p></div>
<img class="k tape" src="kit/ref/tape-pink.webp">
<img class="k" src="kit/ref/bow-velvet-red.webp" style="left:960px;top:-10px;width:220px;rotate:12deg">
<img class="k" src="kit/oyster-mark.svg" style="left:470px;top:440px;width:120px;rotate:-6deg">
<img class="k" src="kit/ref/star-gold-big.webp" style="left:20px;top:470px;width:120px;rotate:-12deg">
<img class="k" src="kit/ref/blob-13.webp" style="left:600px;top:40px;width:50px">
</body></html>`;

const cardFile = (name) => new URL(`${name}.jpg`, out).pathname;
const todo = process.argv.includes('--missing') ? cards.filter(([name]) => !existsSync(cardFile(name))) : cards;
if (!todo.length) process.exit(0);

// from preview's packages, as the build installs only those (CI has no root node_modules)
const { chromium } = createRequire(new URL('../preview/package.json', import.meta.url))('@playwright/test');
// each card is a local file whose <base> is public/, so fonts and pictures load straight from disk
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const html = join(tmpdir(), 'pearl-og-card.html');
for (const [name, title, img, shape] of todo) {
  writeFileSync(html, page(title, img, shape));
  await tab.goto(`file://${html}`, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: cardFile(name), type: 'jpeg', quality: 82 });
}
await browser.close();
rmSync(html);
console.log(`${todo.length} cards in ${out.pathname}`);
