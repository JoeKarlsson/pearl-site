// Each test pins a verdict from DECISIONS.md, quoted where it helps. When a verdict changes, change its test.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const builtFiles = readdirSync(dist, { recursive: true }).filter((f) => /\.(html|css)$/.test(f));
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'reads files or checks layout once');

test('retired names and placeholders never reach the built site', () => {
  desktopOnly();
  for (const file of builtFiles) {
    const text = readFileSync(join(dist, file), 'utf8');
    // CLAUDE.md: Joe Pastel is Joe's handwriting, never on Pearl's site
    expect(text, file).not.toMatch(/joe pastel/i);
    if (!file.endsWith('.html')) continue;
    // Pearl is rebranding under her own name and dropping "On the Shelf"
    expect(text, file).not.toMatch(/on the shelf/i);
    // Stripe, not Ko-fi; no "link needed" placeholders on the shop
    expect(text, file).not.toMatch(/ko-?fi|link needed/i);
    // previews speak to her directly, never "her Canva site" (comments and styles aside)
    expect(text.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ''), file).not.toMatch(/canva/i);
  }
});

test('the shop: buy things check out through Stripe, shoots are booked through contact', async ({ page }) => {
  desktopOnly();
  await page.goto('/shop');
  const products = await page.locator('a.buy').evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
  expect(products.length).toBeGreaterThan(0);
  for (const path of products) {
    await page.goto(path);
    const buy = page.locator('a.act.buy');
    await expect(buy, path).toHaveText('buy now');
    await expect(page.getByText('secure checkout by Stripe'), path).toBeVisible();
    const href = await buy.getAttribute('href');
    if (href) expect(href, path).toMatch(/^https:\/\/buy\.stripe\.com\//);
  }
  await page.goto('/shop/dreamy-headshots');
  await expect(page.getByRole('link', { name: 'Book a shoot' })).toHaveAttribute('href', '/contact');
});

test('every buy button goes to its own Stripe Payment Link', async ({ page }) => {
  test.fixme(true, 'no Payment Links yet: github.com/JoeKarlsson/pearl-site/issues/1');
  desktopOnly();
  await page.goto('/shop');
  const products = await page.locator('a.buy').evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
  const links = [];
  for (const path of products) {
    await page.goto(path);
    links.push(await page.locator('a.act.buy').getAttribute('href'));
  }
  for (const href of links) expect(href).toMatch(/^https:\/\/buy\.stripe\.com\//);
  expect(new Set(links).size, 'each product its own link').toBe(links.length);
});

test('the bibliography links every book', async ({ page }) => {
  desktopOnly();
  await page.goto('/bibliography');
  const books = page.locator('.biblio li');
  expect(await books.count()).toBeGreaterThan(0);
  const unlinked = await books.evaluateAll((lis) => lis.filter((li) => !li.querySelector('a[href^="https://"]')).map((li) => li.textContent));
  expect(unlinked).toEqual([]);
});

test('the postcards page shows the how-to example, front and back', async ({ page }) => {
  await page.goto('/postcards');
  await expect(page.locator('.pc-example.front')).toBeVisible();
  await expect(page.locator('.pc-example.back')).toBeVisible();
});

test('series pages are clean tiles that show each piece whole, and link to where to buy', async ({ page }) => {
  desktopOnly();
  await page.goto('/work');
  const seriesPaths = await page.locator('a[href^="/work/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  expect(seriesPaths.length).toBeGreaterThan(0);
  for (const path of seriesPaths) {
    await page.goto(path);
    // Pearl: "I like clean tiles like on my original site for detail views of pieces", not the notebook
    await expect(page.locator('[data-book]'), path).toHaveCount(0);
    const cropped = await page.locator('.tiles img').evaluateAll((imgs) => imgs.filter((img) => getComputedStyle(img).objectFit !== 'contain').map((img) => img.src));
    expect(cropped, `${path}: pieces shown whole`).toEqual([]);
  }
  // "When you click on one, can you take it to the store page to buy?"
  await page.goto('/work/digital-illustrations');
  await expect(page.locator('p.shop-link a')).toHaveAttribute('href', '/shop/custom-pet-portrait');
  await page.goto('/work/portraits');
  await page.locator('p.shop-link a').click();
  await expect(page).toHaveURL(/\/shop#shoots$/);
  await expect(page.locator('#shoots')).toBeInViewport();
});

// "I love the notebook", "I like the scroll hijacking": scrolling turns its pages, and tabbing to a
// page that isn't open scrolls the notebook to where that page lies face up
test('the home notebook turns its pages with the scroll, and opens to a page tabbed into', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-book-live');
  const leaves = page.locator('[data-book] .leaf');
  const turn = (i) => leaves.nth(i).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m11);
  expect(await turn(0), 'first page lies flat before scrolling').toBeCloseTo(1);
  await page.locator('[data-book]').evaluate((book) => scrollTo(0, book.getBoundingClientRect().bottom + scrollY - innerHeight));
  const lastTurning = (await leaves.count()) - 2;
  await expect.poll(() => turn(lastTurning), 'every page but the last has turned').toBeCloseTo(-1);

  await page.evaluate(() => scrollTo(0, 0));
  const link = page.locator('[data-book] .leaf .back a').last();
  await link.focus();
  await expect.poll(() => link.evaluate((a) => {
    const r = a.getBoundingClientRect();
    return a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }), 'the tabbed-to link is face up on screen').toBe(true);
});

// "keep the typewriter and the collage on phones"; "the typewriter stays a sensible size on tablets"
test('the typewriter shows on phones and stays a sensible size on tablets', async ({ page }, info) => {
  const sizes = info.project.name === 'phone' ? [null] : [{ width: 740, height: 900 }, { width: 1024, height: 768 }];
  for (const size of sizes) {
    if (size) await page.setViewportSize(size);
    await page.goto('/');
    const box = await page.locator('.typewriter').boundingBox();
    expect(box, 'typewriter shows').not.toBeNull();
    expect(box.height / page.viewportSize().height, `typewriter share of the screen at ${page.viewportSize().width}px`).toBeLessThanOrEqual(0.6);
  }
});

test('with reduced motion the home page stands still and the notebook reads as stacked pages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).not.toHaveAttribute('data-book-live');
  await expect(page.locator('.stacked').first()).toBeVisible();
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise(requestAnimationFrame); }
  });
  const moving = await page.evaluate(() => [
    ...document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.constructor.name} on ${a.effect?.target?.className}`),
    ...[...document.querySelectorAll('[data-drift]')].filter((el) => el.style.translate).map((el) => `drifted: ${el.getAttribute('src')}`),
  ]);
  expect(moving).toEqual([]);
});
