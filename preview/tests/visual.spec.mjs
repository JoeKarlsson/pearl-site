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
    // Pearl edits the menu, her name, email and town in the CMS, and a push to main only deploys once these pass,
    // so they draw the header and footer with the words the baselines were drawn with: a style change still fails
    // here, and her saves still go live (moving "shop" to the end failed the phone header on 2026-12-11)
    await page.evaluate((nav) => {
      for (const list of document.querySelectorAll('.topnav, .foot-nav')) {
        const current = list.querySelector('[aria-current]')?.getAttribute('href');
        const template = list.querySelector('li');
        list.replaceChildren(...nav.map(([href, label]) => {
          const item = template.cloneNode(true);
          const link = item.querySelector('a');
          link.setAttribute('href', `/${href}`);
          link.textContent = label;
          link.removeAttribute('aria-current');
          if (current === `/${href}`) link.setAttribute('aria-current', 'page');
          return item;
        }));
      }
      const colophon = document.querySelector('.colophon');
      colophon.querySelector('.name').textContent = 'Pearl Monroe';
      colophon.querySelector('a[href^="mailto:"]').textContent = 'hellopearlmonroe@gmail.com';
      colophon.querySelector('.foot-cols > div > p').textContent = 'Saint Paul, Minnesota';
    }, [['about', 'about'], ['work', 'my work'], ['shop', 'shop'], ['postcards', 'postcards'], ['bibliography', 'bibliography'], ['contact', 'contact']]);
    await expect(page.locator(selector).first()).toHaveScreenshot(`${name}.png`, { animations: 'disabled', style: hide, maxDiffPixelRatio: 0.01 });
  });
}
