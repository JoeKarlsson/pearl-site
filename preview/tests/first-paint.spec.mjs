import { test, expect, useVirtualTime } from './fixtures.mjs';
import { readFileSync } from 'node:fs';

// Most pages paint without waiting for scrapbook.js (Layout.astro holds first paint only where it changes the first
// screen), so on those pages the first frame must already be the settled page: nothing on screen moves, appears,
// hides or changes its words when the script arrives.
const dist = new URL('../dist/client/', import.meta.url).pathname;
const sitemap = [...readFileSync(`${dist}sitemap.xml`, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const collageScripts = /\/_astro\/(scrapbook|placement)\..*\.js$/;

// what a visitor sees of each element on screen: the part of it on screen, whether it shows, its own words
const onScreen = () => {
  const out = {};
  let i = 0;
  for (const el of document.querySelectorAll('body *')) {
    i++;
    // the margin pieces come in after the script (Scatter.astro), checked below
    if (el.closest('.scatter')) continue;
    const r = el.getBoundingClientRect();
    const [top, bottom] = [Math.max(r.top, 0), Math.min(r.bottom, innerHeight)];
    if (!(bottom > top && r.right > 0 && r.left < innerWidth)) continue;
    const words = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ');
    out[`${i} ${el.tagName.toLowerCase()}`] = `${[r.left, top, r.width, bottom - top].map(Math.round)} ${getComputedStyle(el).visibility} ${words}`;
  }
  return out;
};

test.describe('pages that paint before the collage script', () => {
  // reduced motion: the moving start (pieces pasting in) is checked below
  test.use({ reducedMotion: 'reduce' });

  for (const path of sitemap) {
    test(`${path}: its first frame is the settled page`, async ({ page }) => {
      await useVirtualTime(page);
      await page.route(collageScripts, (route) => route.abort());
      const response = await page.goto(path, { waitUntil: 'load' });
      test.skip((await response.text()).includes('blocking="render"'), 'this page holds its first paint for the script');
      const before = await page.evaluate(onScreen);
      await page.unroute(collageScripts);
      await page.goto(path, { waitUntil: 'load' });
      await page.advance(100); // scrapbook.js runs on the first frame after it loads
      expect(await page.evaluate(onScreen)).toEqual(before);
    });
  }
});

test('margin pieces stay out until the collage script places them', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the margin collage is desktop only');
  await useVirtualTime(page); // holds the pieces' 8 s fallback where it starts
  await page.route(collageScripts, (route) => route.abort());
  await page.goto('/shop', { waitUntil: 'load' });
  const shown = () => page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els.filter((el) => getComputedStyle(el).visibility !== 'hidden').length);
  expect(await page.locator('.scatter:not(.pinned) .piece').count()).toBeGreaterThan(0);
  expect(await shown()).toBe(0);
});
