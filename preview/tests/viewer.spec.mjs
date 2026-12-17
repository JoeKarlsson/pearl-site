// The piece viewer (Viewer.astro): the plate and its facing page on her red table, with the series as a contact sheet
// under them (Joe's pick "6b", DECISIONS.md 2026-12-17).
import { test, expect } from './fixtures.mjs';

const { series } = await import('../src/content/work/work.json', { with: { type: 'json' } }).then((m) => m.default);

// the picture as drawn inside its contained box, and every bit of text that overlaps it
const pictureAndCover = (v) => {
  const img = v.querySelector('.plate img'), b = img.getBoundingClientRect();
  const k = Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  const pic = { left: b.left + (b.width - w) / 2, right: b.left + (b.width + w) / 2, top: b.top + (b.height - h) / 2, bottom: b.top + (b.height + h) / 2 };
  const over = [...v.querySelectorAll('p, a, button, h2')].filter((e) => e.offsetParent && e.textContent.trim()).map((e) => e.getBoundingClientRect())
    .filter((t) => t.left < pic.right - 1 && t.right > pic.left + 1 && t.top < pic.bottom - 1 && t.bottom > pic.top + 1).length;
  return { w, h, over };
};

// "no one really gives a fuck about that" (Joe, 2026-12-17): no "3 of 11", seen or heard
test('the viewer shows no count, the piece whole with nothing over it, and circles it on the contact sheet', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/collages', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').nth(2).click();
  const viewer = page.locator('dialog.viewer');
  await expect(viewer.locator('.plate img')).toHaveJSProperty('complete', true);
  expect(await viewer.innerText()).not.toMatch(/\b\d+ of \d+\b/);
  expect(await viewer.locator('.plate img').getAttribute('alt')).not.toMatch(/\b\d+ of \d+\b/);
  const { w, h, over } = await viewer.evaluate(pictureAndCover);
  expect(w * h, 'the piece is drawn').toBeGreaterThan(0);
  expect(over, 'text over the piece').toBe(0);
  const circled = viewer.locator('.frames a').nth(2);
  await expect(circled).toHaveAttribute('aria-current', 'true');
  await expect(circled.locator('.loop')).toHaveCount(1);
  // centred in the sheet's visible strip, whole (on a phone the sheet itself is further down the page)
  const [f, c] = [await viewer.locator('.frames').boundingBox(), await circled.boundingBox()];
  expect(c.x >= f.x && c.x + c.width <= f.x + f.width, 'the circled frame is within the sheet').toBe(true);
});

test('a poem reads in full beside its picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the wide layout, where the facing page sits beside the plate');
  const s = series.find((x) => x.words?.length);
  const poem = s.words.filter((w) => s.images.includes(w.image)).toSorted((a, b) => b.text.length - a.text.length)[0];
  await page.goto(`/work/${s.slug}`, { waitUntil: 'networkidle' });
  await page.locator(`[data-gallery] a[href="${poem.image}"]`).click();
  const facing = page.locator('dialog.viewer .info');
  await expect(facing.locator('.poem')).toContainText(poem.text.split('\n').find(Boolean).trim());
  expect(await facing.evaluate((el) => el.scrollHeight - el.clientHeight), 'the facing page scrolls inside itself').toBeLessThanOrEqual(1);
  // the last line can be scrolled to, and the actions after it
  await facing.locator('.acts [data-act="copy"]').scrollIntoViewIfNeeded();
  await expect(facing.locator('.acts [data-act="copy"]')).toBeInViewport();
});

test('a series too long for the contact sheet scrolls along it with arrows, which grey out at its ends', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // everything: every piece, so the sheet runs over
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  await page.locator('[data-board] a').first().click({ force: true });
  const viewer = page.locator('dialog.viewer');
  const [back, on] = [viewer.locator('.step[data-step="-1"]'), viewer.locator('.step[data-step="1"]')];
  await expect(on).toBeVisible();
  await expect(back).toHaveAttribute('aria-disabled', 'true');
  const left = () => viewer.locator('.frames').evaluate((f) => f.scrollLeft);
  await on.click();
  await expect(back).toHaveAttribute('aria-disabled', 'false');
  expect(await left()).toBeGreaterThan(0);
  // a series that fits has no arrows
  await page.goto('/work/large-works', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  await expect(page.locator('dialog.viewer .step:visible')).toHaveCount(0);
});

// fixed 2026-12-15 (b65038d): the series name showed twice and the shop button sat over previous and next
test('on a phone the piece comes first, then its page, then previous and next, all clear of each other', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout');
  const s = series.find((x) => x.shop?.href && x.shop?.label);
  test.skip(!s, 'no series has a shop button');
  await page.goto(`/work/${s.slug}`, { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  const viewer = page.locator('dialog.viewer');
  await expect(viewer.locator('.plate img')).toHaveJSProperty('complete', true);
  expect((await viewer.locator('.opening').innerText()).split(s.title).length - 1, 'names the series once').toBe(1);
  await expect(viewer.locator('.acts [data-act="shop"]')).toHaveText(s.shop.label);
  const box = async (sel) => viewer.locator(sel).boundingBox();
  const [plate, facing, prev, next, sheet] = await Promise.all(['.plate', '.info', '.prev', '.next', '.contact-sheet'].map(box));
  expect(facing.y).toBeGreaterThanOrEqual(plate.y + plate.height - 1);
  for (const b of [prev, next]) expect(b.y, 'previous and next below the page').toBeGreaterThanOrEqual(facing.y + facing.height - 1);
  expect(sheet.y).toBeGreaterThanOrEqual(prev.y + prev.height - 1);
  const { over } = await viewer.evaluate(pictureAndCover);
  expect(over, 'text over the piece').toBe(0);
});

// fixed 2026-12-17: in Firefox her menu opened on the right-click's press and closed again on its release
test('a right-click opens her piece menu, and it stays open once the button is let go', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'a mouse');
  await page.goto('/work/collages', { waitUntil: 'networkidle' });
  const tile = page.locator('[data-gallery] a').first();
  await tile.scrollIntoViewIfNeeded();
  const box = await tile.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  const menu = page.locator('[data-piece-menu]');
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-act]:visible')).toHaveText([await tile.getAttribute('data-shop-label'), 'copy a link to it']);
  await expect(menu.locator('[data-act="shop"]')).toBeFocused();
});
