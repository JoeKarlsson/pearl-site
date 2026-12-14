// Round four (DECISIONS.md 2026-12-13, "o, p, t"): everything on one page (P), her piece menu (T), and her name's
// o's as pearls (O).
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.mjs';

const { name: herName } = JSON.parse(readFileSync(new URL('../src/content/settings/site.json', import.meta.url)));

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// P: "everything she's made, on one page"
test('everything shows every piece, previews the one pointed at, and opens it in the viewer', async ({ page }) => {
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tiles = page.locator('.wall a');
  const count = await tiles.count();
  await expect(page.locator('.lede')).toHaveText(`${count} pieces, every series on one page`);
  await tiles.nth(20).hover();
  await expect(page.locator('.peek figcaption')).toHaveText(await tiles.nth(20).getAttribute('data-caption'));
  await tiles.nth(20).click();
  await expect(page.locator('dialog.viewer .count')).toHaveText(`21 of ${count}`);
});

// T: "her own right-click menu"
test('right-clicking a piece opens her menu; its link opens that piece', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tile = page.locator('.wall a').nth(5);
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
