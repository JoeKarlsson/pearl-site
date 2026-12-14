// Her sticker sheet ("peel one off"): a jewel dropped on a page keeps a sticker's size.
import { test, expect } from './fixtures.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// Joe 2026-12-14, "putting a sticker on an image makes it huge!": the photo page's fill-the-page rule caught it
test('a jewel stuck on her about photo stays sticker sized', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const on = await page.evaluate(() => [...document.querySelectorAll('[data-book] .face, [data-book] .half.left, .spread .page')].findIndex((el) => el.matches('.bleed')));
  expect(on).toBeGreaterThanOrEqual(0);
  await page.evaluate((on) => localStorage.setItem('stickers:/about', JSON.stringify([{ name: 'flower-crystal', on, x: 50, y: 50, r: 0 }])), on);
  await page.reload({ waitUntil: 'networkidle' });
  const jewel = page.locator('.page.bleed > .stuck-on');
  await expect(jewel).toHaveCount(1);
  expect(await jewel.evaluate((el) => el.getBoundingClientRect().width)).toBe(80);
});

// "over lap element with the header - BAD BAD BAD" (Joe, 2026-12-14): a page's corner sticker stays clear of the nav
test('corner stickers stay clear of the nav', async ({ page }) => {
  for (const width of [1512, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/about', '/contact', '/postcards']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const touching = await page.evaluate(() => {
        const links = [...document.querySelectorAll('header a')].map((a) => a.getBoundingClientRect()).filter((r) => r.width);
        return [...document.querySelectorAll('main .deco, main .sticker')].filter((el) => !el.closest('.scatter')).filter((el) => {
          const r = el.getBoundingClientRect();
          return links.some((n) => r.left < n.right && r.right > n.left && r.top < n.bottom + 4 && r.bottom > n.top);
        }).map((el) => el.outerHTML.slice(0, 80));
      });
      expect(touching, `${path} at ${width}px`).toEqual([]);
    }
  }
});
