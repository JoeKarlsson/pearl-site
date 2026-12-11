// Pearl's content files against the editor's schema (tina/schema.ts). Tina saves only the fields its schema
// names, so a key in a file that the schema lacks would be deleted the first time she clicks Save.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { collections } from '../tina/schema.ts';
import { kitPath } from '../src/data/imageSize.ts';

const keysMissingFromSchema = (value, fields, at) => {
  if (Array.isArray(value)) return value.flatMap((item, i) => keysMissingFromSchema(item, fields, `${at}[${i}]`));
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const field = fields.find((f) => f.name === key);
    if (!field) return [`${at}.${key}`];
    return field.type === 'object' ? keysMissingFromSchema(child, field.fields, `${at}.${key}`) : [];
  });
};

test('every field in her content files is one the editor keeps', () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  for (const c of collections) {
    const file = `${c.path}/${c.match.include}.${c.format}`;
    expect(existsSync(file), `${c.name}: ${file}`).toBe(true);
    expect(keysMissingFromSchema(JSON.parse(readFileSync(file, 'utf8')), c.fields, file)).toEqual([]);
  }
});

const fieldsFailingValidation = (value, fields, at) => {
  if (Array.isArray(value)) return value.flatMap((item, i) => fieldsFailingValidation(item, fields, `${at}[${i}]`));
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const field = fields.find((f) => f.name === key);
    if (field?.type === 'object') return fieldsFailingValidation(child, field.fields, `${at}.${key}`);
    const error = typeof child === 'string' && field?.ui?.validate?.(child);
    return error ? [`${at}.${key}: ${error}`] : [];
  });
};

test('every value in her content files passes the editor’s checks', () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  for (const c of collections) {
    const file = `${c.path}/${c.match.include}.${c.format}`;
    expect(fieldsFailingValidation(JSON.parse(readFileSync(file, 'utf8')), c.fields, file)).toEqual([]);
  }
});

test('link fields refuse anything but a web address or, where allowed, a page on this site', () => {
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

test('the editor never drops a field: an unknown key is reported', () => {
  test.skip(test.info().project.name !== 'desktop', 'pure check');
  const fields = [{ name: 'books', type: 'object', fields: [{ name: 'title', type: 'string' }] }];
  expect(keysMissingFromSchema({ books: [{ title: 'x', year: 1 }], extra: 1 }, fields, 'f')).toEqual(['f.books[0].year', 'f.extra']);
});

// A replaced photo (same name, new picture) gets new size copies: scripts/photo-variants.mjs remakes them when the
// source's hash changes. A stale entry here means copies of an older picture are still being served.
test('every picture in kit has size copies made from its current file', async () => {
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
test('every click-to-edit region a page uses is one the editor can render', () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const registered = [...readFileSync('src/lib/islands.ts', 'utf8').matchAll(/^ {2}(\w+): island\(/gm)].map((m) => m[1]);
  const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.astro'));
  const used = files.flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/<Island name="(\w+)"/g)].map((m) => `${f}: ${m[1]}`));
  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((u) => !registered.includes(u.split(': ')[1]))).toEqual([]);
});

test('a photo on Tina\'s CDN maps back to the site\'s copy, and a new upload stays on the CDN', () => {
  const cdn = 'https://assets.tina.io/fcde9966-99cf-4f37-a6d0-32f7f9d4d841/';
  expect(kitPath(`${cdn}ref/typewriter.webp`)).toBe('/kit/ref/typewriter.webp');
  expect(kitPath(`${cdn}just-uploaded.jpg`)).toBe(`${cdn}just-uploaded.jpg`);
  expect(kitPath('/kit/ref/typewriter.webp')).toBe('/kit/ref/typewriter.webp');
});

// A page she writes in one box is Markdown in the file; the site parses it with Tina's parser. Anything it can't
// read, an embed the site doesn't know, or a link to somewhere unsafe would stop the build after she saves.
test('every page box parses, and its links and postcard pieces are ones the site shows', async () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files once');
  const { toTree, safeHref } = await import('../src/lib/richText.ts');
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children ?? [])]);
  let boxes = 0;
  for (const c of collections) {
    const data = JSON.parse(readFileSync(`${c.path}/${c.match.include}.${c.format}`, 'utf8'));
    for (const f of c.fields.filter((x) => x.type === 'rich-text')) {
      boxes++;
      const nodes = walk(await toTree(data[f.name]));
      expect(nodes.filter((n) => ['invalid_markdown', 'html', 'html_inline'].includes(n.type)).map((n) => `${c.name}.${f.name}: ${n.type}`)).toEqual([]);
      for (const a of nodes.filter((n) => n.type === 'a')) expect(() => safeHref(a.url), `${c.name}.${f.name}`).not.toThrow();
      for (const e of nodes.filter((n) => n.type.startsWith('mdxJsx'))) expect(['front', 'back', 'address'], `${c.name}.${f.name}`).toContain(e.props?.show);
    }
  }
  expect(boxes).toBeGreaterThan(0);
  expect(() => safeHref('javascript:alert(1)')).toThrow();
  expect(() => safeHref('//evil.example')).toThrow();
  expect(safeHref('/shop')).toBe('/shop');
  expect(safeHref('instagram.com/x')).toBe('https://instagram.com/x');
  expect(safeHref('hello@example.com')).toBe('mailto:hello@example.com');
  // as Tina saves "hello {yes} <3 {": the < escaped, the braces not, which MDX alone can't read
  expect((await toTree('hello {yes} \\<3 {\n')).map((n) => n.type)).toEqual(['p']);
  expect((await toTree('<postcard show="front" />\n'))[0].props).toEqual({ show: 'front' });
});
