// "copy" beside her email (CopyEmail.astro, scrapbook.js), pinned by DECISIONS.md 2026-12-13, round three.
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.mjs';

const { email } = JSON.parse(readFileSync(new URL('../src/content/settings/site.json', import.meta.url)));

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// "I like the postmark when you copy your email" (Joe, 2026-12-13)
test('copy puts her email on the clipboard, says so, and stamps the postmark', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/contact', { waitUntil: 'networkidle' });
  const wrap = page.locator('main .copy-mail').first();
  const postmark = wrap.locator('.postmark');
  await expect(postmark).toBeHidden();
  await wrap.getByRole('button', { name: 'copy' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
  await expect(wrap.locator('[aria-live]')).toHaveText('copied');
  await expect(postmark).toBeVisible();
});

// the postmark lands on the button and takes no space: stamped into the line, it pushed every line below it down
// (fixed 2026-12-13, 34d53fb)
test('copying her email moves nothing on the page', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/contact', { waitUntil: 'networkidle' });
  const wrap = page.locator('main .copy-mail').first();
  const tops = () => page.locator('main :is(p, h1, h2, h3, li, address, .reach)').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top + scrollY)));
  const before = await tops();
  await wrap.getByRole('button', { name: 'copy' }).click();
  await expect(wrap.locator('.postmark')).toBeVisible();
  expect(await tops()).toEqual(before);
});

test('when the browser refuses to copy, it says so and stamps nothing', async ({ page }) => {
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.goto('/contact', { waitUntil: 'networkidle' });
  const wrap = page.locator('main .copy-mail').first();
  await wrap.getByRole('button', { name: 'copy' }).click();
  await expect(wrap.locator('[aria-live]')).toHaveText('not copied: select the address to copy it');
  await expect(wrap.locator('.postmark')).toBeHidden();
});

// "move the copy button the right of the email" (Joe, 2026-12-14), and none in the footer ("remove the copy button from the footer")
test('on the contact page copy sits to the right of her address, and the footer has none', async ({ page }) => {
  for (const width of [1512, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/contact', { waitUntil: 'networkidle' });
    const addr = await page.locator('main .reach .addr').boundingBox();
    const copy = await page.locator('main .reach .copy').boundingBox();
    expect(copy.x, `${width}px`).toBeGreaterThan(addr.x + addr.width);
    expect(Math.abs((copy.y + copy.height / 2) - (addr.y + addr.height / 2)), `${width}px`).toBeLessThan(8);
    await expect(page.locator('.colophon .copy')).toHaveCount(0);
  }
});
