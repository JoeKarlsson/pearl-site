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
