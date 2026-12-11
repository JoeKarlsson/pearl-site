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
    // the footer's "Pearl is probably" line is drawn at random each visit, and a long one wraps the footer a line
    // taller on a phone; hidden or not, it takes its space, so every run uses her shortest line
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-probably]'))
        el.textContent = JSON.parse(el.dataset.probably).reduce((a, b) => (b.length < a.length ? b : a));
    });
    await expect(page.locator(selector).first()).toHaveScreenshot(`${name}.png`, { animations: 'disabled', style: hide, maxDiffPixelRatio: 0.01 });
  });
}
