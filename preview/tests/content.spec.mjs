// Pearl's content files against the editor's schema (tina/schema.ts). Tina saves only the fields its schema
// names, so a key in a file that the schema lacks would be deleted the first time she clicks Save.
import { test, expect } from './fixtures.mjs';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { collections, pageSlug, untoldPictures, productNeeds } from '../tina/schema.ts';
import { kitPath } from '../src/data/imageSize.ts';
import { socials, shopLink, poBoxLines, withImages } from '../src/data/site.ts';
import { kinds, thinned } from '../src/data/collage.ts';
import { tchotchkeLabel } from '../src/data/tchotchkes.ts';

// A collection is one file, or (Pages) every file in its folder but the ones it leaves to other collections.
const filesOf = (c) =>
  c.match.include
    ? [`${c.path}/${c.match.include}.${c.format}`]
    : readdirSync(c.path)
        .filter((f) => f.endsWith(`.${c.format}`) && !c.match.exclude.replace(/[{}]/g, '').split(',').includes(f.replace(/\.\w+$/, '')))
        .map((f) => `${c.path}/${f}`);
// a list of sections names each item's layout in _template, and the layout has the item's fields
const fieldsFor = (field, item) => (field.templates ? (field.templates.find((t) => t.name === item?._template)?.fields ?? []) : field.fields);
// every key in a content file, as [where, the field the schema gives it (none if it has none), its value]
function* entries(value, fields, at) {
  if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) yield* entries(item, fields, `${at}[${i}]`);
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === '_template') continue;
    const field = fields.find((f) => f.name === key);
    yield [`${at}.${key}`, field, child];
    if (field?.type !== 'object') continue;
    if (Array.isArray(child)) for (const [i, item] of child.entries()) yield* entries(item, fieldsFor(field, item), `${at}.${key}[${i}]`);
    else yield* entries(child, fieldsFor(field, child), `${at}.${key}`);
  }
}
const keysMissingFromSchema = (value, fields, at) => [...entries(value, fields, at)].filter(([, field]) => !field).map(([where]) => where);
const contentFiles = () => collections.flatMap((c) => filesOf(c).map((file) => ({ c, file, data: JSON.parse(readFileSync(file, 'utf8')) })));

test('every field in her content files is one the editor keeps', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  for (const c of collections) expect(filesOf(c).filter((file) => existsSync(file)).length, c.name).toBeGreaterThan(0);
  for (const { c, file, data } of contentFiles()) expect(keysMissingFromSchema(data, c.fields, file)).toEqual([]);
});

test('every value in her content files passes the editor’s checks', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const failing = contentFiles().flatMap(({ c, file, data }) =>
    [...entries(data, c.fields, file)].map(([where, field, v]) => typeof v === 'string' && field?.ui?.validate?.(v) && `${where}: ${field.ui.validate(v)}`));
  expect(failing.filter(Boolean)).toEqual([]);
});

test('link fields refuse anything but a web address or, where allowed, a page on this site', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure check');
  const field = (collection, ...path) =>
    path.reduce((parent, name) => parent.fields.find((f) => f.name === name), collections.find((c) => c.name === collection));
  const check = (f, v) => f.ui.validate(v) ?? 'ok';
  const instagram = field('site', 'instagram');
  const buttonHref = field('work', 'series', 'shop', 'href');
  const checkout = field('shop', 'products', 'checkout');
  expect(check(instagram, 'https://www.instagram.com/x/')).toBe('ok');
  expect(check(instagram, '')).toBe('ok');
  expect(check(instagram, 'javascript:alert(1)')).not.toBe('ok');
  expect(check(instagram, 'instagram.com/x')).not.toBe('ok');
  expect(check(buttonHref, '/shop#shoots')).toBe('ok');
  expect(check(buttonHref, '//evil.example')).not.toBe('ok');
  expect(check(checkout, 'https://buy.stripe.com/abc')).toBe('ok');
  expect(check(checkout, 'https://stripe.evil.example/abc')).not.toBe('ok');
});

test('the editor never drops a field: an unknown key is reported', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure check');
  const fields = [{ name: 'books', type: 'object', fields: [{ name: 'title', type: 'string' }] }];
  expect(keysMissingFromSchema({ books: [{ title: 'x', year: 1 }], extra: 1 }, fields, 'f')).toEqual(['f.books[0].year', 'f.extra']);
});

// A replaced photo (same name, new picture) gets new size copies: scripts/photo-variants.mjs remakes them when the
// source's hash changes. A stale entry here means copies of an older picture are still being served.
test('every picture in kit has size copies made from its current file', { tag: '@gate' }, async () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const { createHash } = await import('node:crypto');
  const kit = new URL('../public/kit/', import.meta.url).pathname;
  const sources = JSON.parse(readFileSync(`${kit}w/sources.json`, 'utf8'));
  const files = [...readdirSync(kit), ...readdirSync(`${kit}ref`).map((f) => `ref/${f}`)].filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  for (const file of files) {
    expect(sources[file], `${file}: run node scripts/photo-variants.mjs`).toBe(createHash('sha256').update(readFileSync(kit + file)).digest('hex'));
  }
});

// An <Island name> (in a page or a component) with no entry in src/lib/islands.ts gets no fields in the editor.
test('every click-to-edit region a page uses is one the editor can render', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const registered = [...readFileSync('src/lib/islands.ts', 'utf8').matchAll(/^ {2}(\w+): island\(/gm)].map((m) => m[1]);
  const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.astro'));
  const used = files.flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/<Island name="(\w+)"/g)].map((m) => `${f}: ${m[1]}`));
  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((u) => !registered.includes(u.split(': ')[1]))).toEqual([]);
});

test('a photo on Tina\'s CDN maps back to the site\'s copy, and a new upload stays on the CDN', { tag: '@gate' }, () => {
  const cdn = 'https://assets.tina.io/fcde9966-99cf-4f37-a6d0-32f7f9d4d841/';
  expect(kitPath(`${cdn}ref/typewriter.webp`)).toBe('/kit/ref/typewriter.webp');
  expect(kitPath(`${cdn}just-uploaded.jpg`)).toBe(`${cdn}just-uploaded.jpg`);
  expect(kitPath('/kit/ref/typewriter.webp')).toBe('/kit/ref/typewriter.webp');
});

// A page she writes in one box is Markdown in the file; the site parses it with Tina's parser. Anything it can't
// read, an embed the site doesn't know, or a link to somewhere unsafe would stop the build after she saves.
test('every page box parses, and its links and inserts are ones the site shows', { tag: '@gate' }, async () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const { toTree, safeHref } = await import('../src/lib/richText.ts');
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children ?? [])]);
  let boxes = 0;
  for (const { c, file, data } of contentFiles()) {
    for (const [where, field, value] of entries(data, c.fields, file)) {
      if (field?.type !== 'rich-text') continue;
      boxes++;
      const nodes = walk(await toTree(value));
      expect(nodes.filter((n) => ['invalid_markdown', 'html', 'html_inline'].includes(n.type)).map((n) => `${where}: ${n.type}`)).toEqual([]);
      for (const a of nodes.filter((n) => n.type === 'a')) expect(() => safeHref(a.url), where).not.toThrow();
      for (const e of nodes.filter((n) => n.type.startsWith('mdxJsx'))) {
        expect(e.name, where).toBe('insert');
        expect(['front', 'back', 'address', 'reach'], where).toContain(e.props?.show);
      }
    }
  }
  expect(boxes).toBeGreaterThan(5);
  expect(() => safeHref('javascript:alert(1)')).toThrow();
  expect(() => safeHref('//evil.example')).toThrow();
  expect(safeHref('/shop')).toBe('/shop');
  expect(safeHref('instagram.com/x')).toBe('https://instagram.com/x');
  expect(safeHref('hello@example.com')).toBe('mailto:hello@example.com');
  // as Tina saves "hello {yes} <3 {": the < escaped, the braces not, which MDX alone can't read
  expect((await toTree('hello {yes} \\<3 {\n')).map((n) => n.type)).toEqual(['p']);
  expect((await toTree('<insert show="front" />\n'))[0].props).toEqual({ show: 'front' });
});

// A page she adds gets its address from its title; one named like a page the site already has would collide with it.
test('a new page’s address comes from its title and never takes an existing page’s', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure check');
  expect(pageSlug('Zine Club!')).toBe('zine-club');
  expect(pageSlug('Work')).toBe('work-page');
  expect(pageSlug('  ')).toBe('page');
});

// Each menu item goes to a page the site builds (a notebook page she deleted would leave a link to nowhere).
test('every menu item goes to a page that exists', { tag: '@gate' }, async () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const { nav } = JSON.parse(readFileSync('src/content/settings/site.json', 'utf8'));
  const pages = filesOf(collections.find((c) => c.name === 'pages')).map((f) => f.replace(/^.*\/|\.json$/g, ''));
  expect(nav.map((n) => n.href).filter((href) => !['work', 'shop', 'bibliography', ...pages].includes(href))).toEqual([]);
  expect(pages, 'the footer links the privacy page').toContain('privacy');
});

// A social link she clears in Site details drops out of the footer, the contact links and the Person data.
test('a blank social link is left out', { tag: '@gate' }, () => {
  expect(socials({ instagram: 'https://i.example/', pinterest: '', bluesky: 'https://b.example/' })).toEqual([
    { key: 'instagram', href: 'https://i.example/' },
    { key: 'bluesky', href: 'https://b.example/' },
  ]);
});

// Every field of the 404 page is required in the editor, so emptying one can't break the page or drop the link to the
// page it guessed (fixed 2026-12-10, cd33264)
test('every field of the 404 page is required', { tag: '@gate' }, () => {
  const notFound = collections.find((c) => c.name === 'notFound');
  const optional = (fields, at = '') => fields.flatMap((f) => (f.type === 'object' ? optional(f.fields, `${at}${f.name}.`) : f.required ? [] : [`${at}${f.name}`]));
  expect(optional(notFound.fields)).toEqual([]);
});

// A series shop button she half fills (a link with no words, or words with no link) is no button at all, on the series
// page and in the piece menu, instead of an empty button or one going nowhere (fixed 2026-12-16, 6e3551b).
test('a half-filled series shop button counts as none', { tag: '@gate' }, () => {
  expect(shopLink({ href: '/shop/boudoir-portraits', label: 'book a shoot' })).toEqual({ href: '/shop/boudoir-portraits', label: 'book a shoot' });
  for (const half of [{ href: '/shop/x', label: '' }, { href: '', label: 'book a shoot' }, { href: null, label: null }, null, undefined]) {
    expect(shopLink(half), JSON.stringify(half)).toBeUndefined();
  }
});

// A PO box she clears in Site details leaves no blank line on the postcard or contact page (fixed 2026-12-10, f97b174).
test('a cleared PO box gives no address lines', { tag: '@gate' }, () => {
  expect(poBoxLines({ poBox: 'PO Box 1\n Saint Paul, MN 55101 ' })).toEqual(['PO Box 1', 'Saint Paul, MN 55101']);
  for (const cleared of [{ poBox: '' }, { poBox: ' \n ' }, { poBox: null }, {}]) expect(poBoxLines(cleared), JSON.stringify(cleared)).toEqual([]);
});

// Her name typed into the PO box field showed it twice over the address, since the pages print her name first (Joe asked to
// fix it, 2026-12-19).
test('her name typed as the first PO box line is not repeated under her name', { tag: '@gate' }, () => {
  expect(poBoxLines({ name: 'Pearl Monroe', poBox: 'pearl monroe \nPO box 8091\nSaint Paul, MN 55108' })).toEqual(['PO box 8091', 'Saint Paul, MN 55108']);
  expect(poBoxLines({ name: 'Pearl Monroe', poBox: 'PO box 8091\nSaint Paul, MN 55108' })).toEqual(['PO box 8091', 'Saint Paul, MN 55108']);
});

// "make sure all art has image descriptions ... and all the poems are transcribed for screen readers" (Joe, 2026-12-14)
test('every piece of art and product photo has its words or a description, and a screen reader hears it', async ({ page }) => {
  const { series } = JSON.parse(readFileSync('src/content/work/work.json', 'utf8'));
  expect(series.flatMap((s) => untoldPictures(s).map((file) => `${s.slug}: ${file}`))).toEqual([]);
  const { products } = JSON.parse(readFileSync('src/content/shop/shop.json', 'utf8'));
  expect(products.flatMap((p) => productNeeds(p).map((what) => `${p.slug}: ${what}`))).toEqual([]);
  const s = series.find((x) => x.words?.length && x.descriptions?.length) ?? series.find((x) => x.words?.length);
  await page.goto(`/work/${s.slug}`);
  // words stay behind when she takes their picture out of the series
  const poem = s.words.find((w) => s.images.includes(w.image));
  const first = poem.text.split('\n').find(Boolean).trim();
  await page.locator(`[data-gallery] a[href="${poem.image}"]`).click();
  // the open poem's words are printed beside it (Pearl: "Show details like ... poem text"), so its picture says they follow
  await expect(page.locator('dialog.viewer .plate img')).toHaveAttribute('alt', /a poem; its words follow$/);
  await expect(page.locator('dialog.viewer .info .poem')).toContainText(first);
  await page.goto('/work/everything');
  const shown = series.find((x) => x.descriptions?.length).descriptions[0];
  await expect(page.locator(`a[href="${shown.image}"] img`).first()).toHaveAttribute('alt', new RegExp(`^${shown.text.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

// The editor won't save a picture with neither its words nor a description, or a product missing what its page and
// thank-you page show (Joe, DECISIONS.md 2026-12-17). Tina runs each field's check with the whole form and the field's
// name in it, like here.
test('the editor holds Save until each picture is told and each product has its notes', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure check');
  const field = (collection, ...path) =>
    path.reduce((parent, name) => parent.fields.find((f) => f.name === name), collections.find((c) => c.name === collection));
  const series = { images: ['/kit/a.jpg', '/kit/b.jpg', '/kit/c.jpg'], words: [{ image: '/kit/a.jpg' }], descriptions: [{ image: '/kit/b.jpg' }] };
  const images = field('work', 'series', 'images');
  expect(images.ui.validate(series.images, { series: [{}, series] }, { name: 'series.1.images' })).toMatch(/: c\.jpg$/);
  expect(images.ui.validate(series.images, { series: [{}, { ...series, images: series.images.slice(0, 2) }] }, { name: 'series.1.images' })).toBeUndefined();
  // a hidden series saves half done, or empty; it needs its pictures told once it's shown (Joe, 2026-12-29)
  const save = (s) => images.ui.validate(s.images, { series: [s] }, { name: 'series.0.images' });
  expect(save({ ...series, hidden: true })).toBeUndefined();
  expect(save({ hidden: true })).toBeUndefined();
  expect(save({ hidden: false })).toMatch(/Add a picture/);
  expect(withImages([{ slug: 'boudoir', hidden: true }])[0].images, 'its last picture taken out').toEqual([]);

  const ready = { image: '/kit/p.jpg', imageAlt: 'a zine', action: 'buy', thanks: 'I post it Monday.', digital: { checkout: 'https://buy.stripe.com/x', thanks: 'Check your email.' } };
  expect(productNeeds(ready)).toEqual([]);
  expect(productNeeds({ ...ready, action: 'contact', thanks: '' })).toEqual([]);
  expect(productNeeds({ ...ready, imageAlt: ' ', thanks: '', digital: { checkout: 'https://buy.stripe.com/x' } })).toEqual([
    'what the photo shows', 'the “After they pay” note', 'the digital copy’s “After they pay” note',
  ]);
  const thanks = field('shop', 'products', 'thanks');
  expect(thanks.ui.validate('', { products: [{ ...ready, thanks: '' }] }, { name: 'products.0.thanks' })).toBe('Needed: the “After they pay” note');
  expect(thanks.ui.validate('', { products: [{ ...ready, imageAlt: '' }] }, { name: 'products.0.thanks' })).toBeUndefined();
  expect(field('shop', 'products', 'description').required).toBe(true);
});

// Pearl's design settings (Site details and each page's "Margin collage"), 2026-12-16
test('a light margin collage keeps every other row down each side, and none keeps none', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure logic, once');
  const pieces = ['l', 'r'].flatMap((side) => [0, 1, 2, 3].map((row) => ({ side, row })));
  expect(thinned(pieces, 'usual')).toEqual(pieces);
  expect(thinned(pieces, null)).toEqual(pieces);
  expect(thinned(pieces, 'light').map(({ side, row }) => side + row)).toEqual(['l0', 'l2', 'r0', 'r2']);
  expect(thinned(pieces, 'none')).toEqual([]);
});

test('the collage uses only the bows, gems and pearls she ticked, and every kind she kept', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'pure logic, once');
  const picked = new Set(JSON.parse(readFileSync('src/content/settings/site.json', 'utf8')).tchotchkes);
  const used = kinds.flatMap(([names]) => names);
  expect(used.filter((name) => !picked.has(name))).toEqual([]);
  expect(new Set(used)).toEqual(new Set([...picked].filter((name) => tchotchkeLabel[name])));
  expect(kinds.reduce((sum, [, share]) => sum + share, 0)).toBeCloseTo(1);
});
