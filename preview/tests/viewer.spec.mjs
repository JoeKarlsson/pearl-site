// The piece viewer on a series page (Viewer.astro), on a phone.
import { test, expect } from './fixtures.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'the phone layout'));

// fixed 2026-12-15 (b65038d): the series' shop button sat over previous and next, the series name showed twice, and the
// card kept a fixed height whatever its words, shrinking the picture above it
test('on a phone the viewer card fits its words, names the series once, and keeps the shop button clear', async ({ page }) => {
  const { series } = await import('../src/content/work/work.json', { with: { type: 'json' } }).then((m) => m.default);
  const s = series.find((x) => x.shop?.href && x.shop?.label);
  test.skip(!s, 'no series has a shop button');
  await page.goto(`/work/${s.slug}`, { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  const viewer = page.locator('dialog.viewer');
  await expect(viewer).toHaveJSProperty('open', true);
  const where = await viewer.locator('.where').innerText();
  expect(where.split(s.title).length - 1, `"${where}" names the series once`).toBe(1);
  const shop = viewer.locator('a.shop-link');
  await expect(shop).toHaveText(s.shop.label);
  const box = await shop.boundingBox();
  // in the card, under the piece's words, whatever the label's length or the phone's width
  const card = await viewer.locator('.info').boundingBox();
  expect(box.y >= card.y && box.y + box.height <= card.y + card.height + 1 && box.x >= card.x && box.x + box.width <= card.x + card.width + 1,
    'the shop button sits inside the card').toBe(true);
  for (const button of ['.prev', '.next']) {
    const b = await viewer.locator(button).boundingBox();
    const overlap = box.x < b.x + b.width && box.x + box.width > b.x && box.y < b.y + b.height && box.y + box.height > b.y;
    expect(overlap, `shop button over ${button}`).toBe(false);
  }
  // the card is as tall as its words, and the picture takes the room above it: 12px apart, no dead band between
  const gap = await viewer.evaluate((v) => v.querySelector('.info').getBoundingClientRect().top - v.querySelector('img').getBoundingClientRect().bottom);
  expect(Math.abs(gap - 12), `picture to card: ${gap}px`).toBeLessThanOrEqual(2);
});
