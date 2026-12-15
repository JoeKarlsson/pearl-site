// Round four (DECISIONS.md 2026-12-13, "o, p, t"): everything on one page (P), her piece menu (T), and her name's
// o's as pearls (O).
import { readFileSync } from 'node:fs';
import { test, expect, useVirtualTime } from './fixtures.mjs';

const { name: herName } = JSON.parse(readFileSync(new URL('../src/content/settings/site.json', import.meta.url)));

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// P, then the mood board (DECISIONS.md 2026-12-15, A3): every piece on one board with her things among them
test('everything shows every piece, lifts out the one pointed at, and opens it in the viewer', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tiles = page.locator('[data-board] a');
  const count = await tiles.count();
  await expect(page.locator('.lede')).toHaveText(`${count} pieces, every series on one page`);
  // her things lie among the pieces, and jewels sit on the pictures' corners but never on her words
  await page.until(async () => (await page.locator('[data-board] .thing').count()) > 0, 'her things on the board');
  expect(await page.locator('[data-board] .jewel').count()).toBeGreaterThan(count / 5);
  await expect(page.locator('[data-board] li.words .jewel')).toHaveCount(0);
  // on screen first: scrolling sets a pointed-at piece down
  await tiles.nth(20).scrollIntoViewIfNeeded();
  await page.advance(100);
  await tiles.nth(20).hover();
  await expect(page.locator('.lift-label.on')).toContainText(await tiles.nth(20).getAttribute('data-caption'));
  await expect(tiles.nth(20).locator('..')).toHaveClass(/lifted/);
  await tiles.nth(20).click();
  await expect(page.locator('dialog.viewer .count')).toHaveText(`21 of ${count}`);
});

// Pearl: the pop-outs were distracting; scrolling moves nothing, and pointing lifts only the picture, with the site's lift
test('scrolling leaves the board still, and a pointed-at piece lifts a little without its jewel', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  await page.mouse.wheel(0, 1400);
  await page.advance(500);
  const scaled = await page.locator('[data-board] > li').evaluateAll((lis) => lis.filter((li) => getComputedStyle(li).scale !== 'none' && getComputedStyle(li).scale !== '1').length);
  expect(scaled).toBe(0);
  const li = page.locator('[data-board] > li:not(.thing):has(.jewel)').nth(6);
  await li.scrollIntoViewIfNeeded();
  const jewel = li.locator('.jewel');
  const before = await jewel.boundingBox();
  await li.locator('a').hover();
  await expect(li).toHaveClass(/lifted/);
  // the site's one lift-off (DECISIONS.md 2026-12-15, A): the picture rises 8px over a shadow, no bigger
  const img = li.locator('a img');
  await page.until(async () => (await img.evaluate((el) => getComputedStyle(el).translate)) === '0px -8px', 'lifted 8px');
  expect(await img.evaluate((el) => getComputedStyle(el).filter)).toContain('drop-shadow');
  expect(await img.evaluate((el) => getComputedStyle(el).scale)).toBe('none');
  await expect(jewel).toBeVisible();
  expect(await jewel.boundingBox()).toEqual(before);
});

// T: "her own right-click menu"
test('right-clicking a piece opens her menu; its link opens that piece', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tile = page.locator('[data-board] a').nth(5);
  await tile.click({ button: 'right' });
  const menu = page.locator('[data-piece-menu]');
  await expect(menu.locator('[data-act]:visible')).toHaveText(['send it as a postcard', 'see the whole series', 'ask about buying it', 'copy a link to it']);
  await expect(menu.locator('[data-act="series"]')).toHaveAttribute('href', await tile.getAttribute('data-series'));
  await menu.locator('[data-act="copy"]').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(new URL(await tile.getAttribute('data-piece'), page.url()).href);
  await page.keyboard.press('Escape');
  await expect(tile).toBeFocused();
  await page.goto(link, { waitUntil: 'networkidle' });
  await expect(page.locator('dialog.viewer')).toHaveJSProperty('open', true);
  await expect(page.locator('dialog.viewer .count')).toHaveText(new RegExp(`^${link.split('#')[1]} of `));
});

test('"more" in the viewer opens the same menu inside it, where it can be used', async ({ page }) => {
  await page.goto('/work/collages', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  await page.locator('dialog.viewer .more').click();
  await expect(page.locator('dialog.viewer [data-piece-menu] [data-act="send"]')).toBeFocused();
  // on its own series page there's no "see the whole series"
  await expect(page.locator('[data-piece-menu] [data-act="series"]')).toBeHidden();
});

test('arrow keys leave the piece alone while its menu is open', async ({ page }) => {
  await page.goto('/work/collages', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  await page.locator('dialog.viewer .more').click();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('dialog.viewer .count')).toHaveText(/^1 of /);
});

// O: the o's in her name are pearls
test('the footer name reads as her name, with its o\'s drawn as pearls', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const name = page.locator('.colophon .name');
  // what a screen reader says: the whole name, not "M o nr o e" broken up by the pearls
  await expect(name).toMatchAriaSnapshot(`- paragraph: ${herName}`);
  await expect(name.locator('.o-piece img')).toHaveCount(2);
  for (const img of await name.locator('.o-piece img').all()) {
    await expect(img).toHaveAttribute('src', /\/kit\/pearl\.webp$/);
    await expect.poll(() => img.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  }
  // and a copy of it pastes as her name ("i want to copy this as plain text", Joe, 2026-12-14)
  const copied = await name.evaluate((el) => { getSelection().selectAllChildren(el); return getSelection().toString().replace(/\s+/g, ' ').trim(); });
  expect(copied).toBe(herName);
});

// Pearl: "clicking in the dark space around the image takes you back", the band beside a fitted picture included
test('a click on the dark space beside the open picture closes the viewer, a click on the picture doesn\'t', async ({ page }) => {
  // where a click lands, not motion: with motion on, the page root takes clicks while the picture grows into the viewer
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/portraits', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  const img = page.locator('dialog.viewer img');
  await expect(img).toHaveJSProperty('complete', true);
  const shown = await img.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const scale = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight);
    const w = el.naturalWidth * scale;
    const left = r.left + (r.width - w) * (parseFloat(getComputedStyle(el).objectPosition) / 100);
    return { left, w, top: r.top, height: r.height, boxLeft: r.left };
  });
  await page.mouse.click(shown.left + shown.w / 2, shown.top + shown.height / 2);
  await expect(page.locator('dialog.viewer')).toHaveAttribute('open', '');
  // the empty band of the picture's box, between its edge and the picture (portraits are tall, so there is one)
  expect(shown.left - shown.boxLeft).toBeGreaterThan(40);
  await page.mouse.click((shown.boxLeft + shown.left) / 2, shown.top + shown.height - 30);
  await expect(page.locator('dialog.viewer')).not.toHaveAttribute('open', '');
});

// Joe: "I want to make sure we're consistent across the whole site on how that's working" (DECISIONS.md 2026-12-15)
test('every card on the site lifts off the same way, and loose collage peels up from a corner', async ({ page }) => {
  await useVirtualTime(page);
  const rest = async (part) => page.until(async () => (await part.evaluate((el) => el.getAnimations().length)) === 0, 'at rest');
  for (const [path, target, part] of [
    ['/work/collages', '.tiles a', 'img'],
    ['/work', '.cover-link.small', '.taped img:not(.t), img:not(.t)'],
    ['/shop', '.good', '.taped'],
    ['/', '.obj:has(.photo)', '.photo'],
  ]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
    const t = page.locator(target).first();
    await t.scrollIntoViewIfNeeded();
    await t.hover();
    const moved = t.locator(part).first();
    await page.until(async () => (await moved.evaluate((el) => getComputedStyle(el).translate)) === '0px -8px', `${path} ${target}: lifted 8px`);
    expect(await moved.evaluate((el) => getComputedStyle(el).filter), `${path}: shadow`).toContain('drop-shadow');
    await page.mouse.move(2, 2);
    await rest(moved);
  }
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
  const piece = page.locator('main .deco').first();
  await piece.scrollIntoViewIfNeeded();
  await piece.hover({ force: true });
  await page.until(async () => /matrix3d/.test(await piece.evaluate((el) => getComputedStyle(el).transform)), 'peeled up in 3D');
});
