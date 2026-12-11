// Screenshots of the parts every page shares, so a style change shows up as a failed test.
// Baselines are drawn in the Playwright Linux image that CI runs in (npm run test:visual:update), so other
// systems skip these: fonts render differently on a Mac.
import { test, expect } from './fixtures.mjs';

const hide = '.scatter, [data-probably], [data-clock], .deco { visibility: hidden !important; }';

test.beforeEach(({}, info) => {
  test.skip(process.platform !== 'linux', 'baselines are Linux Chromium');
  test.skip(info.project.name === 'iphone', 'Chromium baselines only');
});

for (const [name, path, selector] of [
  ['header', '/about', '.site-head'],
  ['footer', '/about', '.colophon'],
  ['product', '/shop/and-still-we-bloom-zine', '.product'],
  ['tiles', '/work/portraits', '.tiles'],
]) {
  test(`${name} looks the same`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(selector).first()).toHaveScreenshot(`${name}.png`, { animations: 'disabled', style: hide, maxDiffPixelRatio: 0.01 });
  });
}
